'use client';
import { useState } from 'react';
import { type Card, importDeck, practiceOrder, validateCards } from './deck';
import { download } from './files';
import { useTask } from './ui';
import s from './studio.module.css';
const blank = { question: '', answer: '' };
const sample = [
  { question: 'What does HTML stand for?', answer: 'HyperText Markup Language' },
  { question: 'Which CSS property sets the space between grid items?', answer: 'gap' },
  {
    question: 'What is the purpose of alt text?',
    answer: 'It provides a text alternative for an image.'
  }
];
export default function Study() {
  const [cards, setCards] = useState<Card[]>([]),
    [draft, setDraft] = useState(blank),
    [index, edit] = useState(-1);
  const [shuffle, mix] = useState(true),
    [reverse, swap] = useState(false);
  const [round, start] = useState<Card[]>([]),
    [results, mark] = useState<boolean[]>([]),
    [shown, reveal] = useState(false);
  const { run, busy, clear, status } = useTask();
  const dirty = !!(draft.question || draft.answer || index !== -1);
  function reset() {
    edit(-1);
    setDraft(blank);
    clear();
  }
  function practice(list: Card[]) {
    start(practiceOrder(list, shuffle));
    mark([]);
    reveal(false);
    clear();
  }
  async function load(file: File) {
    if (file.size > 2000000) throw Error('Choose a file under 2 MB.');
    const next = importDeck(await file.text(), file.name.toLowerCase().endsWith('.json'));
    if ((cards.length || dirty) && !confirm('Replace the current deck and any unsaved edits?'))
      return;
    setCards(next);
    reset();
  }
  const current = round[results.length],
    missed = round.filter((_, i) => results[i] === false);
  if (round.length)
    return (
      <div className={s.panel}>
        <div className={s.row}>
          <h2>
            {current ? 'Card ' + (results.length + 1) + ' of ' + round.length : 'Round complete'}
          </h2>
          <button
            onClick={() => {
              if (!current || confirm('End this round and return to your cards?')) practice([]);
            }}
          >
            Back to deck
          </button>
        </div>
        <progress
          className={s.roundProgress}
          max={round.length}
          value={results.length}
          aria-label='Round progress'
        />
        <div className={s.row}>
          <span>{results.length - missed.length} correct</span>
          <span>{missed.length} to review</span>
        </div>
        {current ? (
          <>
            <div className={s.flash} aria-live='polite'>
              <small>{shown ? 'Answer' : 'Question'}</small>
              <strong>{reverse ? current.answer : current.question}</strong>
              {shown && <div>{reverse ? current.question : current.answer}</div>}
            </div>
            {!shown ? (
              <button className={s.primary} onClick={() => reveal(true)}>
                Reveal answer
              </button>
            ) : (
              <div className={s.actions}>
                {[false, true].map((ok) => (
                  <button
                    key={String(ok)}
                    className={ok ? s.primary : undefined}
                    onClick={() => {
                      mark([...results, ok]);
                      reveal(false);
                    }}
                  >
                    {ok ? 'Got it' : 'Review again'}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className={s.flash}>
              <strong>
                {Math.round((100 * (round.length - missed.length)) / round.length)}% correct
              </strong>
              {missed.length
                ? 'Practice the missed cards while they are fresh.'
                : 'You got every card in this round.'}
            </div>
            <div className={s.actions}>
              {!!missed.length && (
                <button className={s.primary} onClick={() => practice(missed)}>
                  Retry missed cards
                </button>
              )}
              <button onClick={() => practice(cards)}>Practice full deck</button>
            </div>
            {missed.map((c) => (
              <details key={c.question}>
                <summary>{c.question}</summary>
                <p>{c.answer}</p>
              </details>
            ))}
          </>
        )}
        {!!results.length && (
          <button
            onClick={() => {
              mark(results.slice(0, -1));
              reveal(true);
            }}
          >
            Undo last rating
          </button>
        )}
      </div>
    );
  return (
    <fieldset className={s.grid} disabled={busy}>
      <div className={s.stack}>
        <form
          className={s.panel}
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              setCards(validateCards(index < 0 ? [...cards, draft] : cards.with(index, draft)));
              reset();
            });
          }}
        >
          <h2>{index < 0 ? 'Create a flashcard' : 'Edit card'}</h2>
          <label>
            Question
            <textarea
              rows={3}
              required
              maxLength={400}
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
            />
          </label>
          <label>
            Answer
            <textarea
              rows={5}
              required
              maxLength={1200}
              value={draft.answer}
              onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
            />
          </label>
          <div className={s.actions}>
            <button className={s.primary}>{index < 0 ? 'Add card' : 'Save card'}</button>
            {dirty && (
              <button type='button' onClick={reset}>
                Cancel
              </button>
            )}
            {!cards.length && !dirty && (
              <button type='button' onClick={() => setCards(sample)}>
                Try example
              </button>
            )}
          </div>
          {status}
        </form>
        <div className={s.panel}>
          <h2>Import and backup</h2>
          <label>
            Open a deck
            <input
              type='file'
              accept='.csv,.tsv,.json'
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void run(() => load(f));
              }}
            />
          </label>
          <small>
            Use a JSON backup or a CSV or TSV with question and answer headers. Up to 200 cards.
            Download your deck before leaving this tab.
          </small>
          <button
            disabled={!cards.length || dirty}
            onClick={() =>
              download(
                'study-deck.json',
                new Blob([JSON.stringify(cards)], { type: 'application/json' })
              )
            }
          >
            Download deck
          </button>
        </div>
      </div>
      <div className={s.stack}>
        <div className={s.panel}>
          <h2>
            Practice · {cards.length} {cards.length === 1 ? 'card' : 'cards'}
          </h2>
          <label className={s.check}>
            <input type='checkbox' checked={shuffle} onChange={(e) => mix(e.target.checked)} />
            Shuffle cards
          </label>
          <label className={s.check}>
            <input type='checkbox' checked={reverse} onChange={(e) => swap(e.target.checked)} />
            Show answers first
          </label>
          <button
            disabled={!cards.length || dirty}
            className={s.primary}
            onClick={() => practice(cards)}
          >
            Start practice
          </button>
          {dirty && <small>Save or cancel your edits before starting.</small>}
        </div>
        {cards.length > 0 && (
          <div className={s.panel}>
            <h2>Cards</h2>
            {cards.map((c, i) => (
              <div className={s.stack} key={c.question}>
                <details>
                  <summary>
                    {i + 1}. {c.question}
                  </summary>
                  <p>{c.answer}</p>
                </details>
                <div className={s.actions}>
                  <button
                    disabled={dirty}
                    onClick={() => {
                      clear();
                      edit(i);
                      setDraft(c);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    disabled={dirty}
                    onClick={() => {
                      if (confirm('Remove this card?')) {
                        setCards(cards.toSpliced(i, 1));
                        clear();
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </fieldset>
  );
}
