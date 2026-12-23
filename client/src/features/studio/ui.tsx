'use client';
import { useRef, useState, type ComponentProps } from 'react';
import s from './studio.module.css';

export function Field({
  label,
  value,
  onValue,
  ...props
}: { label: string; value: string; onValue: (v: string) => void } & ComponentProps<'input'>) {
  return (
    <label>
      {label}
      <input {...props} value={value} onChange={(e) => onValue(e.target.value)} />
    </label>
  );
}
export function useTask() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<string | void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setMessage((await action()) || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to process this file.');
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const status = busy ? (
    <p role='status'>Working…</p>
  ) : error ? (
    <p className={s.error} role='alert'>
      {error}
    </p>
  ) : message ? (
    <p role='status'>{message}</p>
  ) : null;
  function clear() {
    setError('');
    setMessage('');
  }
  return { run, busy, status, clear };
}
