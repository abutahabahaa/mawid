'use client';
import { createContext, useCallback, useContext, useState } from 'react';

type Kind = 'success' | 'error' | 'info';
interface Item { id: number; kind: Kind; text: string; details?: string[] }
interface ToastApi { success: (t: string) => void; error: (t: string, details?: string[]) => void; info: (t: string) => void }

const Ctx = createContext<ToastApi | null>(null);
let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const push = useCallback((kind: Kind, text: string, details?: string[]) => {
    const id = nextId++;
    setItems((list) => [...list, { id, kind, text, details }]);
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), kind === 'error' ? 6500 : 3500);
  }, []);
  const api: ToastApi = {
    success: (t) => push('success', t),
    error: (t, d) => push('error', t, d),
    info: (t) => push('info', t),
  };
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`toast toast-${i.kind}`} onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}>
            <div>
              <div>{i.text}</div>
              {i.details?.length ? <ul>{i.details.slice(0, 4).map((d) => <li key={d}>{d}</li>)}</ul> : null}
            </div>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
