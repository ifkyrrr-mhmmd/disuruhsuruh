import { useEffect, useRef } from 'react';

export function usePolling(callback, intervalMs = 7000, { enabled = true, immediate = true } = {}) {
  const savedCallback = useRef(callback);
  const inFlightRef = useRef(false);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return undefined;

    let cancelled = false;

    const run = async () => {
      if (cancelled || inFlightRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

      inFlightRef.current = true;
      try {
        await savedCallback.current();
      } finally {
        inFlightRef.current = false;
      }
    };

    if (immediate) {
      run();
    }

    const timerId = window.setInterval(run, intervalMs);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        run();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, immediate, intervalMs]);
}

export default usePolling;
