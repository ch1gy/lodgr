import { createContext, useContext } from 'react';

interface PaletteContextShape {
  open: () => void;
  close: () => void;
}

export const PaletteContext = createContext<PaletteContextShape>({ open: () => {}, close: () => {} });

export function useCommandPalette(): PaletteContextShape {
  return useContext(PaletteContext);
}
