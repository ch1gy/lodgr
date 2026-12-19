import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const show = vi.fn();
const downloadBlob = vi.fn();

vi.mock('../../api/client', () => ({ api: { get: (...args: unknown[]) => get(...args) } }));
vi.mock('../../shared/ui/toast', () => ({ toast: { show: (...args: unknown[]) => show(...args) } }));
vi.mock('../../utils/format', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/format')>()),
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}));

import { downloadInvoice, pdfName, previewInvoice } from './invoicePdf';

describe('invoicePdf', () => {
  beforeEach(() => {
    get.mockReset();
    show.mockReset();
    downloadBlob.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:pdf');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('names the file after the invoice number', () => {
    expect(pdfName('INV-0007')).toBe('invoice-INV-0007.pdf');
  });

  it('opens the tab before the request and points it at the PDF', async () => {
    const win = { location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window);
    get.mockResolvedValue({ data: new Blob(['%PDF']) });
    const pending = previewInvoice('i1', 'INV-0001');
    expect(open).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(1);
    await pending;
    expect(win.location.href).toBe('blob:pdf');
  });

  it('saves the file when the browser refuses the tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    get.mockResolvedValue({ data: new Blob(['%PDF']) });
    await previewInvoice('i1', 'INV-0001');
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'invoice-INV-0001.pdf');
  });

  it('closes the tab and shows an error toast when the fetch fails', async () => {
    const win = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window);
    get.mockRejectedValue(new Error('boom'));
    await previewInvoice('i1', 'INV-0001');
    expect(win.close).toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ tone: 'error' }));
  });

  it('downloads and reports a failure as a toast', async () => {
    get.mockRejectedValue(new Error('boom'));
    await downloadInvoice('i1', 'INV-0001');
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ tone: 'error' }));
  });
});
