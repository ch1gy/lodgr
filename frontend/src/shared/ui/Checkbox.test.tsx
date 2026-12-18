import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { Checkbox } from './Checkbox';
import { Switch } from './Switch';

describe('Checkbox', () => {
  it('is found by its label and reports changes', async () => {
    const onChange = vi.fn();
    const { container } = renderUi(<Checkbox label="Send copy" checked={false} onCheckedChange={onChange} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Send copy' }));
    expect(onChange).toHaveBeenCalledWith(true);
    await expectNoA11yViolations(container);
  });
  it('supports a hidden label', () => {
    renderUi(<Checkbox label="Select row" hideLabel checked onCheckedChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Select row' })).toBeTruthy();
  });
});

describe('Switch', () => {
  it('is found by its label and toggles', async () => {
    const onChange = vi.fn();
    const { container } = renderUi(<Switch label="Auto-reply" checked={false} onCheckedChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Auto-reply' }));
    expect(onChange).toHaveBeenCalledWith(true);
    await expectNoA11yViolations(container);
  });
});
