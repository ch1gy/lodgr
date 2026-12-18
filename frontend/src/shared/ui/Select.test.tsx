import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { useState } from 'react';
import { Select } from './Select';
import { Combobox } from './Combobox';

const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];

function Harness() {
  const [v, setV] = useState('a');
  return <Select label="Letter" options={options} value={v} onValueChange={setV} />;
}

describe('Select', () => {
  it('opens, lists options by role and selects one', async () => {
    const { container } = renderUi(<Harness />);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('combobox', { name: /Letter/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Beta' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: /Letter/ }).textContent).toContain('Beta'));
  });
});

describe('Combobox', () => {
  it('filters, shows the empty text and selects an option', async () => {
    const onChange = vi.fn();
    renderUi(
      <Combobox label="Client" items={['Ada', 'Bob']} itemKey={(i) => i} itemLabel={(i) => i} value={null} onValueChange={onChange} placeholder="Search" emptyText="No clients" />,
    );
    const input = screen.getByRole('combobox', { name: 'Client' });
    await userEvent.type(input, 'zz');
    expect(await screen.findByText('No clients')).toBeTruthy();
    await userEvent.clear(input);
    await userEvent.type(input, 'Bo');
    await userEvent.click(await screen.findByRole('option', { name: 'Bob' }));
    expect(onChange).toHaveBeenLastCalledWith('Bob');
  });
});
