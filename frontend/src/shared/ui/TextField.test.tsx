import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { TextField } from './TextField';
import { TextArea } from './TextArea';

describe('TextField', () => {
  it('always renders its label and exposes it as the accessible name', async () => {
    const { container } = renderUi(<TextField label="Email" type="email" hint="Work address" />);
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeTruthy();
    expect(screen.getByText('Work address')).toBeTruthy();
    await expectNoA11yViolations(container);
  });
  it('keeps a hidden label in the accessible name', () => {
    renderUi(<TextField label="Search" hideLabel />);
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
  });
  it('shows the error and marks the input invalid', () => {
    renderUi(<TextField label="Email" error="Required" />);
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Email' }).getAttribute('aria-invalid')).toBe('true');
  });
  it('renders a shortcut hint', () => {
    renderUi(<TextField label="Search" shortcut="Mod+K" />);
    expect(screen.getByText('K')).toBeTruthy();
  });
});

describe('TextArea', () => {
  it('has a label and calls onModEnter on Ctrl+Enter', async () => {
    const onModEnter = vi.fn();
    const { container } = renderUi(<TextArea label="Reply" onModEnter={onModEnter} />);
    const area = screen.getByRole('textbox', { name: 'Reply' });
    await userEvent.type(area, 'hi{Control>}{Enter}{/Control}');
    expect(onModEnter).toHaveBeenCalledTimes(1);
    await expectNoA11yViolations(container);
  });
});
