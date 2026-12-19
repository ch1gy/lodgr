import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderUi } from '../testing';
import { DateText } from './DateText';
import { Money, MoneyByCurrency } from './Money';
import { PersonName } from './PersonName';
import { ShortId } from './ShortId';
import { StatusBadge } from './StatusBadge';

describe('values', () => {
  it('Money text is exactly "CODE 13,920"', () => {
    const { container } = renderUi(<Money amount={13920} currency="KES" size="md" />);
    expect(container.textContent).toBe('KES 13,920');
  });
  it('MoneyByCurrency lists the largest total first', () => {
    const { container } = renderUi(<MoneyByCurrency totals={{ USD: 10, KES: 5000 }} size="sm" />);
    expect(container.textContent).toBe('KES 5,000USD 10');
  });
  it('MoneyByCurrency sets the rest of the currencies at their own size', () => {
    const { container } = renderUi(<MoneyByCurrency totals={{ USD: 10, KES: 5000 }} size="display" restSize="xl" />);
    const [first, second] = Array.from(container.querySelectorAll('span[class*="root"]'));
    expect(first.className).toContain('display');
    expect(second.className).toContain('xl');
  });
  it('DateText renders a time element with a machine value', () => {
    renderUi(<DateText value="2026-12-24" mode="date" />);
    expect(screen.getByText(/Dec 2026/).getAttribute('datetime')).toBe('2026-12-24');
  });
  it('ShortId shows # and 8 characters', () => {
    const { container } = renderUi(<ShortId id="0123456789abcdef" />);
    expect(container.textContent).toBe(['#', '01234567'].join(''));
  });
  it('PersonName marks the desk role', () => {
    renderUi(<PersonName name="Chigy" role="desk" />);
    expect(screen.getByText('Desk')).toBeTruthy();
  });
  it('StatusBadge always shows the word', () => {
    renderUi(
      <>
        <StatusBadge kind="ticket" status="acknowledged" />
        <StatusBadge kind="invoice" status="void" />
      </>,
    );
    expect(screen.getByText('Acknowledged')).toBeTruthy();
    expect(screen.getByText('Void')).toBeTruthy();
  });
});
