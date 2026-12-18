import { createContext, useContext } from 'react';

export interface PaletteApi {
  open: () => void;
  close: () => void;
}

export const PaletteContext = createContext<PaletteApi>({ open: () => {}, close: () => {} });

export function useCommandPalette(): PaletteApi {
  return useContext(PaletteContext);
}
