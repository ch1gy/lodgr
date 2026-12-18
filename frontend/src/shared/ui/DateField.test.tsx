import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderUi } from './testing';
import { DateField } from './DateField';
import { FileAttach } from './FileAttach';

describe('DateField', () => {
  it('is a native date input below the desktop breakpoint', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    const onChange = vi.fn();
    renderUi(<DateField label="Due" value="2026-12-01" onChange={onChange} />);
    expect((screen.getByLabelText('Due') as HTMLInputElement).type).toBe('date');
    vi.unstubAllGlobals();
  });
  it('is a typed text input with a calendar button on a fine pointer at 768px and up', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: !q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {} }));
    const onChange = vi.fn();
    renderUi(<DateField label="Due" value="" onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Due' });
    await userEvent.type(input, '2026-12-24');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-24');
    await userEvent.click(screen.getByRole('button', { name: /Open calendar for Due/ }));
    expect(await screen.findByRole('grid')).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe('FileAttach', () => {
  it('has a visible button, a hidden input and a removable chip', async () => {
    const onFileChange = vi.fn();
    const file = new File(['x'], 'report.pdf', { type: 'application/pdf' });
    renderUi(<FileAttach file={file} onFileChange={onFileChange} />);
    expect(screen.getByRole('button', { name: 'Attach file' })).toBeTruthy();
    expect(screen.getByTestId('file-attach-input')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Remove attachment report.pdf' }));
    expect(onFileChange).toHaveBeenCalledWith(null);
  });
});
