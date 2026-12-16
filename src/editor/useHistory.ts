import { useCallback, useRef, useState } from "react";

/**
 * Histórico simples com suporte a mudanças "contínuas" (arrastar/redimensionar):
 * begin() guarda o estado inicial, update() altera sem empilhar, end() empilha uma vez.
 */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const pending = useRef<T | null>(null);
  const current = useRef(state);
  current.current = state;
  const [, force] = useState(0);

  const set = useCallback((next: T) => {
    current.current = next;
    setState(next);
  }, []);

  const begin = useCallback(() => {
    if (pending.current === null) pending.current = current.current;
  }, []);

  const update = useCallback((fn: (s: T) => T) => set(fn(current.current)), [set]);

  const end = useCallback(() => {
    const start = pending.current;
    pending.current = null;
    if (start !== null && start !== current.current) {
      past.current.push(start);
      if (past.current.length > 200) past.current.shift();
      future.current = [];
      force((n) => n + 1);
    }
  }, []);

  /** Desfaz as mudanças desde begin() sem empilhar nada. */
  const cancel = useCallback(() => {
    const start = pending.current;
    pending.current = null;
    if (start !== null) set(start);
  }, [set]);

  const commit = useCallback(
    (fn: (s: T) => T) => {
      begin();
      update(fn);
      end();
    },
    [begin, update, end],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (prev === undefined) return;
    future.current.push(current.current);
    set(prev);
    force((n) => n + 1);
  }, [set]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (next === undefined) return;
    past.current.push(current.current);
    set(next);
    force((n) => n + 1);
  }, [set]);

  const reset = useCallback(
    (s: T) => {
      past.current = [];
      future.current = [];
      pending.current = null;
      set(s);
    },
    [set],
  );

  return {
    state,
    get: () => current.current,
    begin,
    update,
    end,
    cancel,
    commit,
    undo,
    redo,
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}

export type History<T> = ReturnType<typeof useHistory<T>>;
