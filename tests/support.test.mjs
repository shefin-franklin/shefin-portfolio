import { discovery } from '#shared/discovery';
import { initial } from '#shared/portfolio-defaults';
import { intent, portfolioQuery, portfolioAnswer } from '../src/features/support/portfolio.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  guide,
  initialTopic,
  matchQuestion,
  shortcutsFor,
  suggestions
} from '../src/features/support/answers.ts';

test('the current page prioritises one shortcut without changing other sessions', () => {
  const defaults = ['qr', 'links', 'account', 'api'];
  for (const [path, topic] of [
    ['/url-shortener', 'links'],
    ['/auth/sign-in', 'account'],
    ['/qr/api', 'api'],
    ['/qr', 'qr']
  ]) {
    assert.equal(initialTopic(path), topic);
    assert.equal(shortcutsFor(path)[0], topic);
    assert.deepEqual(shortcutsFor('/'), defaults);
  }
  assert.deepEqual(suggestions('unknown'), defaults);
});

test('help questions select specific guides before general keywords', () => {
  const questions = {
    'My QR code won’t scan!': 'scan',
    'How do I add a QR logo?': 'logo',
    'How do I make a multi-link QR?': 'text',
    'How to password protect my QR?': 'protect',
    'How long do short links last?': 'duration',
    'How can I preview a short link?': 'redirect',
    'How do I choose my own slug?': 'slug',
    'I forgot my password': 'password',
    'How can I delete my account?': 'deletion',
    'How do I set up two-factor authentication?': 'factor',
    'Sign in with Google': 'social',
    'No verification email': 'signup',
    'How do I unsubscribe?': 'profile',
    'QR API error INVALID_TEXT': 'invalid',
    'My QR API key returns 401': 'authorization',
    'HTTP 429 on QR API': 'quota',
    'Can I speak to a human?': 'contact',
    'What is your privacy policy?': 'privacy',
    'Can I read your blog?': 'blog',
    'Show me your projects': 'projects'
  };
  for (const [question, expected] of Object.entries(questions)) {
    assert.equal(matchQuestion(question), expected, question);
  }
});

test('follow-ups inherit the topic until the visitor specifies a different one', () => {
  assert.equal(matchQuestion('Can I pause it?', 'links'), 'manage');
  assert.equal(matchQuestion('Can I pause it?', 'qr'), 'codes');
  assert.equal(matchQuestion('can it expire?', 'codes'), 'limits');
  assert.equal(matchQuestion('can it expire?', 'manage'), 'duration');
  assert.equal(matchQuestion('What are the limits?', 'api'), 'quota');
  assert.equal(matchQuestion('Where do I get a key?', 'invalid'), 'keys');
  assert.equal(matchQuestion('reset my password', 'qr'), 'password');
  assert.equal(matchQuestion('How to shorten a URL?', 'qr'), 'links');
  assert.equal(matchQuestion('How to generate a QR code?', 'links'), 'qr');
});

test('unrecognised input offers help and never becomes an action or a link', () => {
  const input = '<script>alert("xyz")</script>';
  const topic = matchQuestion(input);
  assert.equal(topic, 'unknown');
  assert.equal(guide(topic).href, undefined);
  assert.ok(!guide(topic).answer.includes(input));
  assert.deepEqual(suggestions('contact'), []);
  const topics = new Set([
    ...shortcutsFor('/'),
    'projects',
    'privacy',
    'contact',
    'unknown',
    'hello'
  ]);
  for (const key of topics) {
    const { href, label, answer } = guide(key);
    assert.ok(answer.length > 0);
    if (href) {
      assert.match(href, /^\/[a-z]/);
      assert.ok(label);
    }
    for (const next of suggestions(key)) {
      assert.notEqual(key, next);
      topics.add(next);
    }
  }
});

test('AI requests filter common secrets and accept only defined topics', async () => {
  const { isTopic, sensitiveQuestion } = await import('#shared/support');
  for (const value of [
    'https://example.org',
    'person@example.org',
    'OTP: 123456',
    'password = private',
    'Bearer abc',
    '/qr/open/private',
    'qr_' + 'a'.repeat(48)
  ])
    assert.equal(sensitiveQuestion(value), true, value);
  assert.equal(sensitiveQuestion('How do I create an API key?'), false);
  assert.equal(isTopic('constructor'), false);
  assert.equal(isTopic('qr'), true);
});

test('local classifier understands portfolio questions and defers account and tool support', () => {
  const examples = {
    'Who is Shefin Franklin?': 'about',
    'What did he build?': 'projects',
    'Where did he study?': 'education',
    'What technologies does he use?': 'skills',
    'How can I follow him?': 'profiles',
    'What does he write about?': 'blog',
    'Can I get in touch?': 'contact',
    zzzzzz: 'unknown'
  };
  for (const [phrase, expected] of Object.entries(examples))
    assert.equal(intent(phrase), expected, phrase);
  for (const q of [
    'How do I change my password?',
    'How do I sign in with GitHub?',
    'How do I use the QR generator?',
    'Can I make a short link?',
    'Edit my profile',
    'Get an API key'
  ]) {
    assert.equal(portfolioQuery(q, matchQuestion(q)), undefined, q);
  }
});

test('the assistant only uses published information, including current education and social links', () => {
  const data = discovery({
    ...initial,
    bio: 'Updated public bio',
    college: 'Updated college',
    linkedin: 'https://www.linkedin.com/in/example/',
    projects: [
      { ...initial.projects[0], published: false },
      { ...initial.projects[1], publishAt: '2999-01-01T00:00:00.000Z' }
    ]
  });
  assert.equal(portfolioAnswer(data, { subject: 'about' }).text, data.profile.bio);
  assert.match(portfolioAnswer(data, { subject: 'education' }).text, /Updated college/);
  const profiles = portfolioQuery('Shefin Franklin LinkedIn', 'projects');
  assert.ok(
    portfolioAnswer(data, profiles).resources.some(
      (item) => item.path === 'https://www.linkedin.com/in/example/'
    )
  );
  assert.equal(portfolioAnswer(data, { subject: 'projects' }).resources.length, 0);
  assert.doesNotMatch(portfolioAnswer(data, { subject: 'skills' }).text, /TypeScript/);
});

test('portfolio results link to the correct entry and keep the topic across pages', () => {
  const data = discovery(initial);
  const ask = (q, previous) => portfolioQuery(q, matchQuestion(q), previous, data);
  const qr = portfolioAnswer(data, ask('Show me QR projects'));
  assert.equal(qr.resources[0].path, '/projects/qr-code-generator');
  const posts = ask('blog posts about design');
  assert.equal(portfolioAnswer(data, posts).resources[0].path, '/blog/one-palette-across-pages');
  const react = ask('What about React?', posts);
  assert.equal(react.subject, 'blog');
  assert.equal(portfolioAnswer(data, react).resources[0].path, '/blog/bookmarkable-search');
  const query = ask('Show me projects');
  const first = portfolioAnswer(data, query);
  assert.equal(first.resources.length, 3);
  assert.deepEqual(ask('Show more', query), first.more);
  assert.ok(
    portfolioAnswer(data, first.more).resources.every(
      (item) => !first.resources.some((other) => other.path === item.path)
    )
  );
  assert.match(portfolioAnswer(data, ask('Rust projects')).text, /couldn’t find/);
});

test('search never produces links from arbitrary question text or invalid index paths', () => {
  const data = discovery(initial);
  const invalid = [
    'javascript:alert(1)',
    '//example.com',
    '/blog/../hidden',
    '/admin/secret',
    '/projects/private'
  ];
  data.posts = invalid.map((path) => ({ ...data.posts[0], path }));
  data.profile.links.push({ label: 'Invalid', url: 'javascript:alert(1)' });
  for (const subject of ['blog', 'profiles']) {
    assert.ok(
      !portfolioAnswer(data, { subject }).resources.some((item) => invalid.includes(item.path))
    );
  }
});
