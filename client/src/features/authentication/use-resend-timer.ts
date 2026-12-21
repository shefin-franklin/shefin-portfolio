import { useEffect, useState } from 'react';

export function useResendTimer() {
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!resendAt) return;
    // Timers may be throttled in a background tab while a user checks email.
    function tick() {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [resendAt]);

  function start() {
    setSeconds(60);
    setResendAt(Date.now() + 60000);
  }
  return { seconds, start };
}
