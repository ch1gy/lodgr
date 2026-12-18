import { createContext, useContext } from 'react';

export interface PaletteContext {
  open: () => void;
  close: () => void;
}

export const Palette = createContext<PaletteContext>({ open: () => {}, close: () => {} });

export function useCommandPalette(): PaletteContext {
  return useContext(Palette);
}
