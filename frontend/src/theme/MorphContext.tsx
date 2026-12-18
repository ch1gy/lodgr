import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type MorphPhase = 'source' | 'target';

export interface MorphState {
  morphId: string | null;
  phase: MorphPhase | null;
  setMorph: (next: { id: string; phase: MorphPhase } | null) => void;
}

const MorphCtx = createContext<MorphState>({ morphId: null, phase: null, setMorph: () => {} });

export function MorphProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ id: string; phase: MorphPhase } | null>(null);
  const value = useMemo<MorphState>(
    () => ({ morphId: state?.id ?? null, phase: state?.phase ?? null, setMorph: setState }),
    [state],
  );
  return <MorphCtx.Provider value={value}>{children}</MorphCtx.Provider>;
}

export function useMorph(): MorphState {
  return useContext(MorphCtx);
}

export type DocumentWithVT = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};
