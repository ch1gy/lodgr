import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { admin } from '../api/admin';
import { addInterval, extractApiError, localDateString } from '../utils/format';
import type {
  Client,
  CreateInvoicePayload,
  InvoiceItem,
  InvoiceNote,
  InvoiceResponse,
  InvoiceStatus,
  RecurInterval,
  SubClient,
  UpdateInvoicePayload,
} from '../api/types';
import '../styles/v2.css';
import '../styles/segmented.css';
import { computeTotals } from '../features/invoices/money';

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  void: 'Void',
};

const RECUR_INTERVALS: RecurInterval[] = ['monthly', 'quarterly', 'yearly'];

// ── Shared invoice field helpers ──────────────────────────────────────────────

function InvField({ label, children, span2 }: { label: string; children: React.ReactNode; span2?: boolean }) {
  return (
    <div style={span2 ? { gridColumn: '1 / -1' } : undefined}>
      <div className="inv-lbl">{label}</div>
      {children}
    </div>
  );
}

interface RecurrenceFieldsProps {
  recurring: boolean;
  onToggle: () => void;
  interval: RecurInterval;
  onInterval: (v: RecurInterval) => void;
  nextDate: string;
  onNextDate: (v: string) => void;
  dateLabel: string;
}

function RecurrenceFields({ recurring, onToggle, interval, onInterval, nextDate, onNextDate, dateLabel }: RecurrenceFieldsProps) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button type="button" className={`lg-ck${recurring ? ' on' : ''}`} onClick={onToggle}>
          <span className="lg-ck__b">{recurring ? '✓' : ''}</span>
          <span className="lg-ck__l">Recurring invoice</span>
        </button>
      </div>
      {recurring && (
        <div className="inv-grid-3" style={{ marginTop: 10 }}>
          <div>
            <div className="inv-lbl">Interval</div>
            <div className="lg-seg" style={{ marginTop: 4 }}>
              {RECUR_INTERVALS.map((v) => (
                <button key={v} type="button"
                  className={`lg-seg__o${interval === v ? ' on' : ''}`}
                  onClick={() => onInterval(v)}>
                  {v[0].toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ gridColumn: '2 / 4' }}>
            <InvField label={`${dateLabel} *`}>
              <input className="inv-inp" type="date" required value={nextDate} onChange={(e) => onNextDate(e.target.value)} />
            </InvField>
          </div>
        </div>
      )}
    </>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

interface LineItemsEditorProps {
  items: InvoiceItem[];
  currency: string;
  total: number;
  onSetItem: (i: number, f: keyof InvoiceItem, v: string | number) => void;
  onAddItem: () => void;
  onRemoveItem: (i: number) => void;
}

function LineItemsEditor({ items, currency, total, onSetItem, onAddItem, onRemoveItem }: LineItemsEditorProps) {
  return (
    <>
      <div className="inv-sec">Line items</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 56px 96px 22px', gap: 6, marginBottom: 4 }}>
        {(['Description', 'Qty', 'Rate'] as const).map((h) => (
          <span key={h} style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--mid)', textAlign: h !== 'Description' ? 'right' : 'left' }}>{h}</span>
        ))}
      </div>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 56px 96px 22px', gap: 6, marginBottom: 6, alignItems: 'start' }}>
          <div>
            <input className="inv-inp" value={it.name} onChange={(e) => onSetItem(i, 'name', e.target.value)} placeholder="Item name" />
            <input className="inv-inp" style={{ marginTop: 3, fontSize: 10, color: 'var(--mid)' }} value={it.sub ?? ''} onChange={(e) => onSetItem(i, 'sub', e.target.value)} placeholder="Description (optional)" />
          </div>
          <input className="inv-inp" style={{ textAlign: 'right' }} type="number" min="1" step="1" value={it.qty} onChange={(e) => onSetItem(i, 'qty', Number(e.target.value))} placeholder="1" />
          <input className="inv-inp" style={{ textAlign: 'right' }} type="number" min="0" step="1" value={it.rate} onChange={(e) => onSetItem(i, 'rate', Number(e.target.value))} placeholder="0" />
          <button type="button" onClick={() => onRemoveItem(i)} disabled={items.length === 1}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mid)', fontFamily: 'var(--mono)', fontSize: 12, padding: 0, alignSelf: 'center' }}>✕</button>
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
        <button type="button" onClick={onAddItem}
          style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', background: 'none', border: '1px dashed var(--rule)', padding: '3px 10px', cursor: 'pointer', color: 'var(--mid)' }}>
          + Add item
        </button>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink)' }}>
          Total: <b>{currency} {total.toLocaleString('en-US')}</b>
        </span>
      </div>
    </>
  );
}

interface NotesEditorProps {
  editorNote: string;
  onEditorNoteChange: (v: string) => void;
  notes: InvoiceNote[];
  onSetNote: (i: number, f: 'k' | 'v', v: string) => void;
  onAddNote: () => void;
  onRemoveNote: (i: number) => void;
}

function NotesEditor({ editorNote, onEditorNoteChange, notes, onSetNote, onAddNote, onRemoveNote }: NotesEditorProps) {
  return (
    <>
      <div className="inv-sec">Notes</div>
      <InvField label="Editor note (shown on invoice)">
        <textarea className="inv-inp" style={{ height: 52, resize: 'vertical', fontStyle: 'italic' }}
          value={editorNote} onChange={(e) => onEditorNoteChange(e.target.value)} placeholder="A short personal note to the client…" />
      </InvField>
      <div style={{ marginTop: 10 }}>
        {notes.map((n, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 22px', gap: 6, marginBottom: 6 }}>
            <input className="inv-inp" value={n.k} onChange={(e) => onSetNote(i, 'k', e.target.value)} placeholder="Label" />
            <input className="inv-inp" value={n.v} onChange={(e) => onSetNote(i, 'v', e.target.value)} placeholder="Text" />
            <button type="button" onClick={() => onRemoveNote(i)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mid)', fontFamily: 'var(--mono)', fontSize: 12 }}>✕</button>
          </div>
        ))}
        <button type="button" onClick={onAddNote}
          style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', background: 'none', border: '1px dashed var(--rule)', padding: '3px 10px', cursor: 'pointer', color: 'var(--mid)' }}>
          + Add note
        </button>
      </div>
    </>
  );
}

// ── Create invoice modal ──────────────────────────────────────────────────────

interface CreateModalProps {
  clients: Client[];
  onClose: () => void;
}

export function CreateInvoiceModal({ clients, onClose }: CreateModalProps) {
  const qc = useQueryClient();
  const today = localDateString(new Date());
  const twoWeeks = localDateString(new Date(Date.now() + 14 * 86400000));

  const [clientSearch, setClientSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientDropOpen, setClientDropOpen] = useState(false);
  const clientDropRef = useRef<HTMLDivElement>(null);
  const [currency, setCurrency] = useState('KES');
  const [terms, setTerms] = useState('Net 14');
  const [issuedDate, setIssuedDate] = useState(today);
  const [dueDate, setDueDate] = useState(twoWeeks);
  const [projectType, setProjectType] = useState('');
  const [projectLocation, setProjectLocation] = useState('Nairobi');
  const [billedToName, setBilledToName] = useState('');
  const [billedToRole, setBilledToRole] = useState('');
  const [billedToAddr1, setBilledToAddr1] = useState('');
  const [billedToAddr2, setBilledToAddr2] = useState('');
  const [billedToPin, setBilledToPin] = useState('');
  const [billedToEmail, setBilledToEmail] = useState('');
  const [billedToPhone, setBilledToPhone] = useState('');
  const [editorNote, setEditorNote] = useState('');
  const [kraNumber] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurInterval, setRecurInterval] = useState<RecurInterval>('monthly');
  // null = untouched: follows issued date + interval until the desk picks a date.
  const [nextRecurDate, setNextRecurDate] = useState<string | null>(null);
  const effectiveNextRecurDate = nextRecurDate ?? addInterval(issuedDate, recurInterval);
  const [taxRate, setTaxRate] = useState(0);
  const [items, setItems] = useState<InvoiceItem[]>([{ name: '', qty: 1, rate: 0 }]);
  const [notes, setNotes] = useState<InvoiceNote[]>([]);
  const [subClientId, setSubClientId] = useState('');
  const [err, setErr] = useState('');

  const subClientsQ = useQuery({
    queryKey: ['sub-clients', selectedClient?.id],
    queryFn: () => admin.listSubClients(selectedClient!.id),
    enabled: !!selectedClient,
  });
  const subClients: SubClient[] = subClientsQ.data ?? [];

  // Outside-click closes client dropdown
  useEffect(() => {
    if (!clientDropOpen) return;
    function h(e: MouseEvent) {
      if (clientDropRef.current && !clientDropRef.current.contains(e.target as Node))
        setClientDropOpen(false);
    }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [clientDropOpen]);

  const activeClients = useMemo(() => clients.filter((c) => c.deleted_at === null), [clients]);
  const filteredClients = useMemo(() => {
    const q = clientSearch.toLowerCase();
    return activeClients.filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }, [activeClients, clientSearch]);

  function selectClient(c: Client) {
    setSelectedClient(c);
    setClientSearch(c.name);
    setClientDropOpen(false);
    setBilledToName(c.name);
    setBilledToRole(c.contact_person ?? '');
    setBilledToAddr1(c.address_line1 ?? '');
    setBilledToAddr2(c.address_line2 ?? '');
    setBilledToPin(c.pin_number ?? '');
    setBilledToEmail(c.email ?? '');
    setBilledToPhone(c.phone ?? '');
    setSubClientId('');
  }

  function addItem() { setItems((p) => [...p, { name: '', qty: 1, rate: 0 }]); }
  function removeItem(i: number) { setItems((p) => p.filter((_, idx) => idx !== i)); }
  function setItem(i: number, f: keyof InvoiceItem, v: string | number) {
    setItems((p) => p.map((it, idx) => idx === i ? { ...it, [f]: v } : it));
  }
  function addNote() { setNotes((p) => [...p, { k: '', v: '' }]); }
  function removeNote(i: number) { setNotes((p) => p.filter((_, idx) => idx !== i)); }
  function setNote(i: number, f: 'k' | 'v', v: string) {
    setNotes((p) => p.map((n, idx) => idx === i ? { ...n, [f]: v } : n));
  }

  const subtotal = items.reduce((acc, it) => acc + it.qty * it.rate, 0);
  const { grandTotal: total } = computeTotals(subtotal, taxRate);

  const createM = useMutation({
    mutationFn: (payload: CreateInvoicePayload) => admin.createInvoice(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['invoices'] }); onClose(); },
    onError: (e: Error) => setErr(extractApiError(e, 'Could not create the invoice')),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!selectedClient) { setErr('Select a client'); return; }
    if (items.some((it) => !it.name.trim())) { setErr('All line items need a name'); return; }
    if (items.some((it) => !Number.isInteger(it.qty) || it.qty < 1)) { setErr('Qty must be a whole number ≥ 1'); return; }
    if (items.some((it) => !Number.isInteger(it.rate) || it.rate < 0)) { setErr('Rate must be a whole number ≥ 0'); return; }
    if (recurring && !effectiveNextRecurDate) { setErr('Pick the date the next invoice is created'); return; }
    createM.mutate({
      client_id: selectedClient.id,
      currency, terms, issued_date: issuedDate, due_date: dueDate,
      project_type: projectType || undefined, project_location: projectLocation || undefined,
      billed_to_name: billedToName, billed_to_role: billedToRole || undefined,
      billed_to_addr1: billedToAddr1 || undefined, billed_to_addr2: billedToAddr2 || undefined,
      billed_to_pin: billedToPin || undefined,
      billed_to_email: billedToEmail || undefined, billed_to_phone: billedToPhone || undefined,
      items, notes: notes.filter((n) => n.k.trim()),
      editor_note: editorNote || undefined, kra_number: kraNumber || undefined,
      tax_rate: taxRate,
      recurring, recur_interval: recurring ? recurInterval : undefined,
      next_recur_date: recurring ? effectiveNextRecurDate : undefined,
      sub_client_id: subClientId || undefined,
    });
  }

  return (
    <div className="lg-ov" role="dialog" aria-modal aria-label="New invoice">
      <div className="lg-mdl invoice">
        <div className="lg-mdl__top">
          <span className="lg-mdl__eye">— Invoices — New invoice</span>
          <span className="lg-mdl__no"><i>Lodgr</i><span className="dot">.</span></span>
          <button type="button" className="lg-mdl__x" onClick={onClose}>Close ✕</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="lg-mdl__body">

            {/* ── Identity ──────────────────────────────────────────────── */}
            <div className="inv-grid-2" style={{ marginBottom: 0 }}>
              {/* Client — custom dropdown */}
              <div>
                <div className="inv-lbl">Client *</div>
                <div ref={clientDropRef} style={{ position: 'relative' }}>
                  <input
                    className="inv-inp"
                    placeholder="Search by name…"
                    value={clientSearch}
                    onChange={(e) => { setClientSearch(e.target.value); setSelectedClient(null); setClientDropOpen(true); }}
                    onFocus={() => setClientDropOpen(true)}
                    autoComplete="off"
                  />
                  {clientDropOpen && filteredClients.length > 0 && !selectedClient && (
                    <div style={{
                      position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                      border: '1px solid var(--ink)', borderTop: 'none',
                      background: 'var(--cream)', maxHeight: 160, overflowY: 'auto',
                    }}>
                      {filteredClients.map((c) => (
                        <button key={c.id} type="button"
                          style={{
                            display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12,
                            width: '100%', padding: '8px 10px', background: 'none', border: 'none',
                            borderBottom: '1px solid var(--rule)', cursor: 'pointer',
                          }}
                          onClick={() => selectClient(c)}
                        >
                          <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 14 }}>{c.name}</span>
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--mid)', flexShrink: 0 }}>{c.email}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <InvField label="Project type">
                <input className="inv-inp" value={projectType} onChange={(e) => setProjectType(e.target.value)} placeholder="e.g. Website Maintenance" />
              </InvField>
              {selectedClient && subClients.length > 0 && (
                <InvField label="Sub-client">
                  <select className="inv-inp" value={subClientId} onChange={(e) => setSubClientId(e.target.value)}>
                    <option value="">— None —</option>
                    {subClients.map((sc) => (
                      <option key={sc.id} value={sc.id}>{sc.name}</option>
                    ))}
                  </select>
                </InvField>
              )}
            </div>

            {/* ── Dates & meta ──────────────────────────────────────────── */}
            <div className="inv-sec">Dates & billing</div>
            <div className="inv-grid-4">
              <InvField label="Issued *">
                <input className="inv-inp" type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} required />
              </InvField>
              <InvField label="Due *">
                <input className="inv-inp" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </InvField>
              <InvField label="Terms">
                <input className="inv-inp" value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Net 14" />
              </InvField>
              <InvField label="Currency">
                <input className="inv-inp" value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="KES" />
              </InvField>
              <InvField label="VAT %">
                <input className="inv-inp" type="number" min="0" max="100" step="0.1"
                  value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} placeholder="0" />
              </InvField>
            </div>

            {/* ── Billed to ─────────────────────────────────────────────── */}
            <div className="inv-sec">Billed to</div>
            <div className="inv-grid-2">
              <InvField label="Name *">
                <input className="inv-inp" value={billedToName} onChange={(e) => setBilledToName(e.target.value)} placeholder="Company name" required />
              </InvField>
              <InvField label="Contact / role">
                <input className="inv-inp" value={billedToRole} onChange={(e) => setBilledToRole(e.target.value)} placeholder="e.g. Jane Doe" />
              </InvField>
              <InvField label="Address line 1">
                <input className="inv-inp" value={billedToAddr1} onChange={(e) => setBilledToAddr1(e.target.value)} placeholder="Street address" />
              </InvField>
              <InvField label="Address line 2">
                <input className="inv-inp" value={billedToAddr2} onChange={(e) => setBilledToAddr2(e.target.value)} placeholder="City, Country" />
              </InvField>
              <InvField label="PIN / KRA">
                <input className="inv-inp" value={billedToPin} onChange={(e) => setBilledToPin(e.target.value)} placeholder="e.g. P051234567X" />
              </InvField>
              <InvField label="Email">
                <input className="inv-inp" type="email" value={billedToEmail} onChange={(e) => setBilledToEmail(e.target.value)} placeholder="client@example.com" />
              </InvField>
              <InvField label="Phone">
                <input className="inv-inp" type="tel" value={billedToPhone} onChange={(e) => setBilledToPhone(e.target.value)} placeholder="+254 7XX XXX XXX" />
              </InvField>
              <InvField label="Location (for strap)">
                <input className="inv-inp" value={projectLocation} onChange={(e) => setProjectLocation(e.target.value)} placeholder="e.g. Nairobi" />
              </InvField>
            </div>

            {/* ── Line items ────────────────────────────────────────────── */}
            <LineItemsEditor
              items={items} currency={currency} total={total}
              onSetItem={setItem} onAddItem={addItem} onRemoveItem={removeItem}
            />

            {/* ── Editor note & notes ───────────────────────────────────── */}
            <NotesEditor
              editorNote={editorNote} onEditorNoteChange={setEditorNote}
              notes={notes} onSetNote={setNote} onAddNote={addNote} onRemoveNote={removeNote}
            />

            {/* ── Recurring ─────────────────────────────────────────────── */}
            <div className="inv-sec">Recurring</div>
            <RecurrenceFields
              recurring={recurring} onToggle={() => setRecurring((v) => !v)}
              interval={recurInterval} onInterval={setRecurInterval}
              nextDate={effectiveNextRecurDate} onNextDate={setNextRecurDate}
              dateLabel="First auto-create on"
            />

            {err && <div className="inv-err">{err}</div>}
          </div>

          <div className="lg-mdl__foot">
            <div />
            <div className="lg-mdl__btns">
              <button type="button" className="lg-bt lg-bt--text" onClick={onClose}>Cancel</button>
              <button type="submit" className="lg-bt lg-bt--solid" disabled={createM.isPending}>
                <span className="lbl">{createM.isPending ? 'Creating…' : 'Create draft'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Edit invoice modal ────────────────────────────────────────────────────────

interface EditModalProps {
  invoice: InvoiceResponse;
  onClose: () => void;
}

export function EditInvoiceModal({ invoice, onClose }: EditModalProps) {
  const qc = useQueryClient();

  const [number, setNumber]               = useState(invoice.number);
  const [currency, setCurrency]           = useState(invoice.currency);
  const [terms, setTerms]                 = useState(invoice.terms);
  const [issuedDate, setIssuedDate]       = useState(invoice.issued_date);
  const [dueDate, setDueDate]             = useState(invoice.due_date);
  const [projectType, setProjectType]     = useState(invoice.project_type);
  const [projectLocation, setProjectLocation] = useState(invoice.project_location);
  const [billedToName, setBilledToName]   = useState(invoice.billed_to_name);
  const [billedToRole, setBilledToRole]   = useState(invoice.billed_to_role);
  const [billedToAddr1, setBilledToAddr1] = useState(invoice.billed_to_addr1);
  const [billedToAddr2, setBilledToAddr2] = useState(invoice.billed_to_addr2);
  const [billedToPin, setBilledToPin]     = useState(invoice.billed_to_pin);
  const [billedToEmail, setBilledToEmail] = useState(invoice.billed_to_email);
  const [billedToPhone, setBilledToPhone] = useState(invoice.billed_to_phone);
  const [editorNote, setEditorNote]       = useState(invoice.editor_note ?? '');
  const [kraNumber, setKraNumber]         = useState(invoice.kra_number ?? '');
  const [taxRate, setTaxRate]             = useState(invoice.tax_rate ?? 0);
  const [recurring, setRecurring]         = useState(invoice.recurring);
  const [recurInterval, setRecurInterval] = useState<RecurInterval>(invoice.recur_interval ?? 'monthly');
  // null = no date yet: follows issued date + interval until the desk picks one.
  const [nextRecurDate, setNextRecurDate] = useState<string | null>(invoice.next_recur_date);
  const effectiveNextRecurDate = nextRecurDate ?? addInterval(issuedDate, recurInterval);
  const [items, setItems]                 = useState<InvoiceItem[]>(
    invoice.items.length ? invoice.items : [{ name: '', qty: 1, rate: 0 }],
  );
  const [notes, setNotes]                 = useState<InvoiceNote[]>(invoice.notes);
  const [subClientId, setSubClientId]     = useState(invoice.sub_client_id ?? '');
  const [err, setErr]                     = useState('');

  const subClientsQ = useQuery({
    queryKey: ['sub-clients', invoice.client_id],
    queryFn: () => admin.listSubClients(invoice.client_id!),
    enabled: !!invoice.client_id,
  });
  const subClients: SubClient[] = subClientsQ.data ?? [];

  function addItem() { setItems((p) => [...p, { name: '', qty: 1, rate: 0 }]); }
  function removeItem(i: number) { setItems((p) => p.filter((_, idx) => idx !== i)); }
  function setItem(i: number, f: keyof InvoiceItem, v: string | number) {
    setItems((p) => p.map((it, idx) => idx === i ? { ...it, [f]: v } : it));
  }
  function addNote() { setNotes((p) => [...p, { k: '', v: '' }]); }
  function removeNote(i: number) { setNotes((p) => p.filter((_, idx) => idx !== i)); }
  function setNote(i: number, f: 'k' | 'v', v: string) {
    setNotes((p) => p.map((n, idx) => idx === i ? { ...n, [f]: v } : n));
  }

  const subtotal = items.reduce((acc, it) => acc + it.qty * it.rate, 0);
  const { grandTotal: total } = computeTotals(subtotal, taxRate);

  const updateM = useMutation({
    mutationFn: (payload: UpdateInvoicePayload) => admin.updateInvoice(invoice.id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['invoices'] }); onClose(); },
    onError: (e: Error) => setErr(extractApiError(e, 'Could not save the invoice')),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!number.trim()) { setErr('Invoice number is required'); return; }
    if (items.some((it) => !it.name.trim())) { setErr('All line items need a name'); return; }
    if (items.some((it) => !Number.isInteger(it.qty) || it.qty < 1)) { setErr('Qty must be a whole number ≥ 1'); return; }
    if (items.some((it) => !Number.isInteger(it.rate) || it.rate < 0)) { setErr('Rate must be a whole number ≥ 0'); return; }
    if (recurring && !effectiveNextRecurDate) { setErr('Pick the date the next invoice is created'); return; }
    // Text fields are sent as-is, empty strings included: the server treats "" as
    // "clear this field" and an omitted key as "leave it alone".
    updateM.mutate({
      number: number.trim(), currency, terms,
      issued_date: issuedDate, due_date: dueDate,
      project_type: projectType, project_location: projectLocation,
      billed_to_name: billedToName, billed_to_role: billedToRole,
      billed_to_addr1: billedToAddr1, billed_to_addr2: billedToAddr2,
      billed_to_pin: billedToPin,
      billed_to_email: billedToEmail, billed_to_phone: billedToPhone,
      items, notes: notes.filter((n) => n.k.trim()),
      editor_note: editorNote, kra_number: kraNumber,
      tax_rate: taxRate,
      recurring, recur_interval: recurring ? recurInterval : undefined,
      next_recur_date: recurring ? effectiveNextRecurDate : undefined,
      sub_client_id: subClientId,
    });
  }

  return (
    <div className="lg-ov" role="dialog" aria-modal aria-label="Edit invoice">
      <div className="lg-mdl invoice">
        <div className="lg-mdl__top">
          <span className="lg-mdl__eye">— Invoices — {invoice.recurring ? 'Recurring template' : STATUS_LABEL[invoice.status]}</span>
          <span className="lg-mdl__no"><i>Lodgr</i><span className="dot">.</span></span>
          <button type="button" className="lg-mdl__x" onClick={onClose}>Close ✕</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="lg-mdl__body">
            <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22, marginBottom: 16, color: 'var(--ink)' }}>
              Edit invoice <span style={{ color: 'var(--mid)', fontSize: 14 }}>· {invoice.number}</span>
            </div>

            {/* ── Identity ──────────────────────────────────────────────── */}
            <div className="inv-grid-2">
              <InvField label="Invoice number *">
                <input className="inv-inp" value={number} onChange={(e) => setNumber(e.target.value)} required />
              </InvField>
              <InvField label="KRA / official number">
                <input className="inv-inp" value={kraNumber} onChange={(e) => setKraNumber(e.target.value)} placeholder="Fill before sending" />
              </InvField>
              <InvField label="Project type">
                <input className="inv-inp" value={projectType} onChange={(e) => setProjectType(e.target.value)} placeholder="e.g. Website Maintenance" />
              </InvField>
              <InvField label="Location (for strap)">
                <input className="inv-inp" value={projectLocation} onChange={(e) => setProjectLocation(e.target.value)} />
              </InvField>
              {subClients.length > 0 && (
                <InvField label="Sub-client">
                  <select className="inv-inp" value={subClientId} onChange={(e) => setSubClientId(e.target.value)}>
                    <option value="">— None —</option>
                    {subClients.map((sc) => (
                      <option key={sc.id} value={sc.id}>{sc.name}</option>
                    ))}
                  </select>
                </InvField>
              )}
            </div>

            {/* ── Dates & meta ──────────────────────────────────────────── */}
            <div className="inv-sec">Dates & billing</div>
            <div className="inv-grid-4">
              <InvField label="Issued *">
                <input className="inv-inp" type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} required />
              </InvField>
              <InvField label="Due *">
                <input className="inv-inp" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </InvField>
              <InvField label="Terms">
                <input className="inv-inp" value={terms} onChange={(e) => setTerms(e.target.value)} />
              </InvField>
              <InvField label="Currency">
                <input className="inv-inp" value={currency} onChange={(e) => setCurrency(e.target.value)} />
              </InvField>
              <InvField label="VAT %">
                <input className="inv-inp" type="number" min="0" max="100" step="0.1"
                  value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} placeholder="0" />
              </InvField>
            </div>

            {/* ── Billed to ─────────────────────────────────────────────── */}
            <div className="inv-sec">Billed to</div>
            <div className="inv-grid-2">
              <InvField label="Name *">
                <input className="inv-inp" value={billedToName} onChange={(e) => setBilledToName(e.target.value)} required />
              </InvField>
              <InvField label="Contact / role">
                <input className="inv-inp" value={billedToRole} onChange={(e) => setBilledToRole(e.target.value)} />
              </InvField>
              <InvField label="Address line 1">
                <input className="inv-inp" value={billedToAddr1} onChange={(e) => setBilledToAddr1(e.target.value)} />
              </InvField>
              <InvField label="Address line 2">
                <input className="inv-inp" value={billedToAddr2} onChange={(e) => setBilledToAddr2(e.target.value)} />
              </InvField>
              <InvField label="PIN / KRA">
                <input className="inv-inp" value={billedToPin} onChange={(e) => setBilledToPin(e.target.value)} />
              </InvField>
              <InvField label="Email">
                <input className="inv-inp" type="email" value={billedToEmail} onChange={(e) => setBilledToEmail(e.target.value)} placeholder="client@example.com" />
              </InvField>
              <InvField label="Phone">
                <input className="inv-inp" type="tel" value={billedToPhone} onChange={(e) => setBilledToPhone(e.target.value)} placeholder="+254 7XX XXX XXX" />
              </InvField>
            </div>

            {/* ── Line items ────────────────────────────────────────────── */}
            <LineItemsEditor
              items={items} currency={currency} total={total}
              onSetItem={setItem} onAddItem={addItem} onRemoveItem={removeItem}
            />

            {/* ── Notes ─────────────────────────────────────────────────── */}
            <NotesEditor
              editorNote={editorNote} onEditorNoteChange={setEditorNote}
              notes={notes} onSetNote={setNote} onAddNote={addNote} onRemoveNote={removeNote}
            />

            {/* ── Recurring ─────────────────────────────────────────────── */}
            <div className="inv-sec">Recurring</div>
            <RecurrenceFields
              recurring={recurring} onToggle={() => setRecurring((v) => !v)}
              interval={recurInterval} onInterval={setRecurInterval}
              nextDate={effectiveNextRecurDate} onNextDate={setNextRecurDate}
              dateLabel="Next auto-create on"
            />

            {err && <div className="inv-err">{err}</div>}
          </div>

          <div className="lg-mdl__foot">
            <div />
            <div className="lg-mdl__btns">
              <button type="button" className="lg-bt lg-bt--text" onClick={onClose}>Cancel</button>
              <button type="submit" className="lg-bt lg-bt--solid" disabled={updateM.isPending}>
                <span className="lbl">{updateM.isPending ? 'Saving…' : 'Save changes'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Recurrence modal (non-draft templates) ────────────────────────────────────
// A sent, paid or void invoice is locked apart from status, KRA number and
// recurrence. This is the one place the desk can stop or reschedule a template.

export function RecurrenceModal({ invoice, onClose }: EditModalProps) {
  const qc = useQueryClient();
  const [recurring, setRecurring]         = useState(invoice.recurring);
  const [recurInterval, setRecurInterval] = useState<RecurInterval>(invoice.recur_interval ?? 'monthly');
  const [nextRecurDate, setNextRecurDate] = useState(invoice.next_recur_date ?? '');
  const [err, setErr]                     = useState('');

  const updateM = useMutation({
    mutationFn: (payload: UpdateInvoicePayload) => admin.updateInvoice(invoice.id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['invoices'] }); onClose(); },
    onError: (e: Error) => setErr(extractApiError(e, 'Could not save the recurrence settings')),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (recurring && !nextRecurDate) { setErr('Pick the date the next invoice is created'); return; }
    updateM.mutate(
      recurring
        ? { recurring: true, recur_interval: recurInterval, next_recur_date: nextRecurDate }
        : { recurring: false },
    );
  }

  return (
    <div className="lg-ov" role="dialog" aria-modal aria-label="Invoice recurrence">
      <div className="lg-mdl invoice">
        <div className="lg-mdl__top">
          <span className="lg-mdl__eye">— Invoices — Recurrence</span>
          <span className="lg-mdl__no"><i>Lodgr</i><span className="dot">.</span></span>
          <button type="button" className="lg-mdl__x" onClick={onClose}>Close ✕</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="lg-mdl__body">
            <div className="lg-mdl__h1">Recurrence <em>· {invoice.number}</em></div>
            <div className="lg-mdl__dek">
              This invoice is {STATUS_LABEL[invoice.status].toLowerCase()}, so its content is locked.
              You can still change when and how often a new draft is created from it, or stop it.
            </div>
            <RecurrenceFields
              recurring={recurring} onToggle={() => setRecurring((v) => !v)}
              interval={recurInterval} onInterval={setRecurInterval}
              nextDate={nextRecurDate} onNextDate={setNextRecurDate}
              dateLabel="Next auto-create on"
            />
            {!recurring && <div className="inv-lbl">Saving will stop new drafts being created from this invoice.</div>}
            {err && <div className="inv-err">{err}</div>}
          </div>

          <div className="lg-mdl__foot">
            <div />
            <div className="lg-mdl__btns">
              <button type="button" className="lg-bt lg-bt--text" onClick={onClose}>Cancel</button>
              <button type="submit" className="lg-bt lg-bt--solid" disabled={updateM.isPending}>
                <span className="lbl">{updateM.isPending ? 'Saving…' : 'Save'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
