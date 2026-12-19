import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { CSPProvider } from '@base-ui/react/csp-provider';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import { expect } from 'vitest';

export function renderUi(ui: ReactElement, initialEntries: string[] = ['/']) {
  return render(
    <CSPProvider disableStyleElements>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </CSPProvider>,
  );
}

export async function expectNoA11yViolations(container: HTMLElement) {
  const results = await axe(container, { rules: { region: { enabled: false } } });
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
