export const breakpoints = {
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1440,
} as const;

export const breakpointValues: readonly number[] = Object.values(breakpoints);

export const mobileQuery = `(max-width: ${breakpoints.md - 1}px)`;

export const desktopPickerQuery = `(pointer: fine) and (min-width: ${breakpoints.md}px)`;
