// The deployed site needs only the learned word weights, never the training library.
// These examples describe visitor intents. Portfolio facts come from the public index.
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import { writeFile } from 'node:fs/promises';
import { words } from '../../src/features/support/words.ts';

const examples = {
  about: [
    'about Shefin Franklin',
    'who is Shefin',
    'tell me about the author',
    'who built this site',
    'introduce the developer',
    'his background',
    'biography',
    'bio',
    'more about him',
    'who made this portfolio',
    'who made this',
    'meet the creator',
    'who runs this website'
  ],
  education: [
    'where does he study',
    'which college',
    'university',
    'engineering student',
    'education',
    'what is Shefin studying',
    'academic background',
    'degree',
    'what course',
    'school',
    'where is he enrolled',
    'qualification',
    'what year is he in'
  ],
  skills: [
    'what technologies does he use',
    'skills',
    'skill set',
    'programming languages',
    'tech stack',
    'what frameworks',
    'what tools does Shefin use',
    'coding experience',
    'technical expertise',
    'programming skills',
    'developer toolkit',
    'what technology',
    'his specialties'
  ],
  projects: [
    'show projects',
    'examples of his work',
    'his work',
    'show his work',
    'what has he built',
    'what did he build',
    'what has Shefin built',
    'what did Shefin make',
    'what has he shipped',
    'apps',
    'applications',
    'side project',
    'previous work',
    'latest builds',
    'what did he develop',
    'project demos',
    'websites he made',
    'showcase'
  ],
  blog: [
    'what has he written',
    'blog',
    'articles',
    'posts',
    'blog post',
    'tutorials',
    'guides',
    'development notes',
    'what does Shefin write about',
    'reading',
    'article',
    'writing',
    'essays'
  ],
  profiles: [
    'LinkedIn',
    'GitHub profile',
    'social networks',
    'socials',
    'social profiles',
    'where can I follow him',
    'social media',
    'his profiles',
    'GitHub',
    'connect on LinkedIn',
    'Shefin Franklin on LinkedIn',
    'Shefin Franklin social links',
    'Shefin Franklin GitHub',
    'other platforms'
  ],
  contact: [
    'get in touch',
    'reach Shefin',
    'hire',
    'work together',
    'collaboration',
    'freelance',
    'business enquiry',
    'send him a message',
    'contact',
    'email him',
    'mail Shefin',
    'send mail',
    'availability for work',
    'reach out',
    'request a quote'
  ],
  unknown: [
    'the weather',
    'order status',
    'check my subscription',
    'refund',
    'my account',
    'my order',
    'who are you',
    'my password is incorrect',
    'edit my profile',
    'can you help me',
    'what is this',
    'what time is it',
    'support',
    'which one'
  ]
};

await tf.setBackend('cpu');
const labels = Object.keys(examples);
const phrases = Object.values(examples).flat().map(words);
const vocabulary = [...new Set(phrases.flat())].toSorted();
const x = tf.tensor2d(
  phrases.map((tokens) => vocabulary.map((word) => Number(tokens.includes(word))))
);
const y = tf.tensor2d(
  labels.flatMap((intent) =>
    examples[intent].map(() => labels.map((label) => Number(label === intent)))
  )
);

// Full-batch softmax regression with a fixed starting point gives reproducible weights.
const weights = tf.variable(tf.zeros([vocabulary.length, labels.length]));
const optimizer = tf.train.adam(0.075);
for (let step = 0; step < 140; step++) {
  // The gradient of mean cross-entropy is Xᵀ(softmax(XW) − Y) / samples.
  tf.tidy(() => {
    const delta = tf.sub(tf.softmax(tf.matMul(x, weights)), y);
    const gradient = tf.div(tf.matMul(x, delta, true), phrases.length);
    optimizer.applyGradients({ [weights.name]: gradient });
  });
}
const matrix = weights.arraySync();
const rows = Object.fromEntries(
  vocabulary.map((word, i) => [word, matrix[i].map((w) => Math.round(w * 100))])
);
await writeFile(
  new URL('../../src/features/support/intent.json', import.meta.url),
  JSON.stringify({ labels, rows }) + '\n'
);
console.log('Trained', labels.length, 'intents from', phrases.length, 'examples');
