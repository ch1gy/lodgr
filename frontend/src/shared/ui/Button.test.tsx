import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { LinkButton } from './LinkButton';
import { X } from 'lucide-react';

describe('Button', () => {
  it('is a labelled button that defaults to type button', async () => {
    const { container } = renderUi(<Button>Save</Button>);
    const b = screen.getByRole('button', { name: 'Save' });
    expect(b).toHaveProperty('type', 'button');
    await expectNoA11yViolations(container);
  });
  it('pending disables, sets aria-busy and keeps its label', async () => {
    const onClick = vi.fn();
    renderUi(<Button pending onClick={onClick}>Save</Button>);
    const b = screen.getByRole('button', { name: 'Save' });
    expect(b).toHaveProperty('disabled', true);
    expect(b.getAttribute('aria-busy')).toBe('true');
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('IconButton', () => {
  it('uses its label as the accessible name and shows it as a tooltip on focus', async () => {
    const { container } = renderUi(<IconButton icon={X} label="Close panel" />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close panel' })).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('Close panel').length).toBeGreaterThan(0));
    await expectNoA11yViolations(container);
  });
});

describe('LinkButton', () => {
  it('renders a link', async () => {
    const { container } = renderUi(<LinkButton to="/tickets">Tickets</LinkButton>);
    expect(screen.getByRole('link', { name: 'Tickets' }).getAttribute('href')).toBe('/tickets');
    await expectNoA11yViolations(container);
  });
});
