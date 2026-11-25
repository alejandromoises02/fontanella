import { useEffect, useState } from 'react';

const MINUTE_MS = 60 * 1000;

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Keeps the current-time indicator in sync with the system clock.
    const timer = window.setInterval(() => setNow(new Date()), MINUTE_MS);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
