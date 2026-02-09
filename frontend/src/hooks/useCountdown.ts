import { useCallback, useEffect, useRef, useState } from 'react';

interface CountdownState {
  remaining: number;
  total: number;
  label: string | null;
  isRunning: boolean;
}

export function useCountdown() {
  const [state, setState] = useState<CountdownState>({
    remaining: 0,
    total: 0,
    label: null,
    isRunning: false,
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clear = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const start = useCallback((durationSeconds: number, label: string) => {
    clear();
    setState({ remaining: durationSeconds, total: durationSeconds, label, isRunning: true });
    intervalRef.current = setInterval(() => {
      setState((prev) => {
        if (prev.remaining <= 1) {
          clear();
          return { ...prev, remaining: 0, isRunning: false };
        }
        return { ...prev, remaining: prev.remaining - 1 };
      });
    }, 1000);
  }, []);

  const stop = useCallback(() => {
    clear();
    setState((prev) => ({ ...prev, remaining: 0, total: 0, label: null, isRunning: false }));
  }, []);

  useEffect(() => () => clear(), []);

  return {
    ...state,
    progress: state.total === 0 ? 0 : 1 - state.remaining / state.total,
    start,
    stop,
  };
}
