import { fetchResponse, readJson } from '@/lib/http';
import { isTopic, sensitiveQuestion } from '#shared/support';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useContactForm } from '@/features/portfolio/contact';
import {
  guide,
  initialTopic,
  matchQuestion,
  shortcutsFor,
  suggestions,
  type Topic
} from './answers';
import s from './support.module.css';

type Turn = { id: number; question: string; topic: Topic; aiAnswer?: string; notice?: string };
const shortcuts = { qr: Icons.qrCode, links: Icons.link, account: Icons.user, api: Icons.code };

function Reply({ turn, close, path }: { turn: Turn; close: () => void; path: string }) {
  const { answer, label, href } = guide(turn.topic);
  return (
    <div className={s.reply}>
      {turn.aiAnswer && (
        <span className={s.aiLabel}>
          <Icons.sparkles size={15} aria-hidden /> AI reply · Check important details
        </span>
      )}
      {turn.notice && <span className={s.aiLabel}>{turn.notice}</span>}
      <p dir='auto'>{turn.aiAnswer ?? answer}</p>
      {href && href.split('?')[0] !== path && (
        <Link href={href} prefetch={false} onClick={close}>
          {label} <Icons.arrowRight size={16} aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default function Panel({
  path,
  ai,
  open,
  close
}: {
  path: string;
  ai: boolean;
  open: boolean;
  close: () => void;
}) {
  const [history, setHistory] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [contact, setContact] = useState(false);
  const { form, pending } = useContactForm('support');
  const latest = history.at(-1);
  const context =
    history.findLast(({ topic }) => topic !== 'unknown' && topic !== 'hello')?.topic ??
    initialTopic(path);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const sequence = useRef(0);
  const active = useRef<AbortController | null>(null);
  const [waiting, setWaiting] = useState(false);
  const options = latest && !waiting ? suggestions(latest.topic) : [];
  const privateText = ai && sensitiveQuestion(draft);
  useEffect(() => {
    if (!ai || !open) active.current?.abort();
    return () => active.current?.abort();
  }, [ai, open]);

  // Shortcuts and Enter always use the local guide. AI is opt-in per question.
  function ask(question: string, topic: Topic) {
    if (!question.trim() || active.current) return;
    const turn = { id: ++sequence.current, question: question.trim(), topic };
    setHistory((previous) => [...previous.slice(-19), turn]);
    setDraft('');
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus();
  }
  async function askAI() {
    const question = draft.trim();
    if (!ai || !question || active.current || privateText) return;
    ask(question, matchQuestion(question, context));
    const id = sequence.current;
    const request = new AbortController();
    active.current = request;
    setWaiting(true);
    function update(data: Partial<Turn>) {
      setHistory((turns) => turns.map((turn) => (turn.id === id ? { ...turn, ...data } : turn)));
    }
    try {
      const response = await fetchResponse(
        '/api/support',
        {
          method: 'POST',
          credentials: 'omit',
          signal: request.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question, context })
        },
        15000
      );
      if (!response.ok) {
        update({
          notice:
            response.status === 429
              ? 'AI limit reached · Local answer'
              : 'AI unavailable · Local answer'
        });
        return;
      }
      const result = await readJson<{ topic: Topic; answer: string }>(response);
      if (!isTopic(result?.topic) || typeof result.answer !== 'string' || !result.answer.trim())
        throw Error();
      if (!request.signal.aborted) update({ topic: result.topic, aiAnswer: result.answer });
    } catch {
      if (!request.signal.aborted) update({ notice: 'AI unavailable · Local answer' });
    } finally {
      if (active.current === request) {
        active.current = null;
        setWaiting(false);
      }
    }
  }
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      if (contact) back.current?.focus();
      else if (log.current) {
        const last = log.current.lastElementChild;
        log.current.scrollTop = latest && last instanceof HTMLElement ? last.offsetTop : 0;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, contact, latest]);
  return (
    <DialogContent
      data-sentry-block
      className={s.panel}
      showCloseButton={false}
      initialFocus={(event) => (event === 'touch' ? false : contact ? back.current : input.current)}
    >
      <div className={s.bar}>
        {contact ? (
          <Button
            ref={back}
            size='icon-lg'
            variant='ghost'
            aria-label='Back to chat'
            onClick={() => setContact(false)}
          >
            <Icons.chevronLeft />
          </Button>
        ) : (
          <span className={s.badge}>
            <Icons.support size={24} aria-hidden />
          </span>
        )}
        <div className='min-w-0 flex-1'>
          <DialogTitle className='text-base font-semibold'>
            {contact ? 'Message support' : 'Support'}
          </DialogTitle>
          <DialogDescription className='text-xs'>
            {contact ? 'Get a reply by email' : 'Automated assistant'}
          </DialogDescription>
        </div>
        {!contact && latest && (
          <Button
            size='icon-lg'
            variant='ghost'
            title='Clear conversation'
            aria-label='Clear conversation'
            onClick={() => {
              active.current?.abort();
              active.current = null;
              setWaiting(false);
              setHistory([]);
              setDraft('');
              input.current?.focus();
            }}
          >
            <Icons.refresh />
          </Button>
        )}
        <DialogClose
          render={<Button size='icon-lg' variant='ghost' aria-label='Close support chat' />}
        >
          <Icons.close />
        </DialogClose>
      </div>
      {contact ? (
        <div className={s.contact}>
          <p>
            Only this form goes to the inbox. Your chat is not attached. Leave out passwords, keys
            and private links. Messages are kept for up to 180 days.
          </p>
          {form}
        </div>
      ) : (
        <>
          <div
            className={s.scroll}
            ref={log}
            role='log'
            aria-label='Support conversation'
            aria-live='polite'
            aria-relevant='additions'
          >
            <div className={s.welcome}>
              <h3>How can I help?</h3>
              <p>Pick a topic or ask a question about this site.</p>
              {!latest && (
                <div className={s.topics}>
                  {shortcutsFor(path).map((topic) => {
                    const Icon = shortcuts[topic];
                    const { title } = guide(topic);
                    return (
                      <button key={topic} type='button' onClick={() => ask(title, topic)}>
                        <Icon size={19} aria-hidden />
                        <span>{title}</span>
                        <Icons.chevronRight size={16} aria-hidden />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {history.map((turn) => (
              <div className={s.turn} key={turn.id}>
                <p className={s.question} dir='auto'>
                  {turn.question}
                </p>
                {latest === turn && waiting ? (
                  <div className={s.reply} role='status'>
                    Preparing an AI reply…
                  </div>
                ) : (
                  <Reply turn={turn} close={close} path={path} />
                )}
                {latest === turn && options.length > 0 && (
                  <div className={s.follow}>
                    {options.map((topic) => (
                      <button
                        key={topic}
                        type='button'
                        onClick={() => ask(guide(topic).title, topic)}
                      >
                        {guide(topic).title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className={s.bottom}>
            <div className='flex flex-wrap items-center justify-between gap-1'>
              <Button
                variant='ghost'
                size='sm'
                className='self-start'
                onClick={() => setContact(true)}
              >
                <Icons.mail /> {pending ? 'Sending message…' : 'Message support'}{' '}
                <Icons.arrowRight />
              </Button>
              {waiting ? (
                <Button size='sm' variant='outline' onClick={() => active.current?.abort()}>
                  Stop
                </Button>
              ) : (
                ai && (
                  <Button
                    size='sm'
                    variant='outline'
                    aria-describedby='ai-disclosure'
                    disabled={!draft.trim() || privateText}
                    onClick={askAI}
                  >
                    <Icons.sparkles />
                    Ask AI
                  </Button>
                )
              )}
            </div>
            <form
              className={s.composer}
              onSubmit={(event) => {
                event.preventDefault();
                ask(draft, matchQuestion(draft, context));
              }}
            >
              <Input
                ref={input}
                placeholder='Ask a question…'
                aria-label='Your question'
                autoComplete='off'
                maxLength={500}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <Button
                type='submit'
                aria-label='Send question'
                disabled={waiting || !draft.trim()}
                size='icon-lg'
              >
                <Icons.send />
              </Button>
            </form>
            {ai ? (
              <p id='ai-disclosure' aria-live='polite'>
                {privateText
                  ? 'Remove links, addresses and private details to use AI.'
                  : 'Enter for local help. Ask AI sends this question and topic to the model server. Leave out private details.'}
              </p>
            ) : (
              <p>Chat stays in this tab. Don’t share passwords or keys.</p>
            )}
          </div>
        </>
      )}
    </DialogContent>
  );
}
