// ─────────────────────────────────────────────────────────────────────────────
// SettingsPage.tsx — /settings
//
// Desk: full password-change form with the PasswordGenerator on the right.
// Client: placeholder (self-serve password change is planned, see PLANNED.md).
//
// PATCH /auth/password already validates current password and returns a fresh
// access token, which the auth API wires into tokenStore automatically.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DeskProfile, SessionResponse } from '../api/types';
import { Masthead } from '../components/Masthead';
import { PasswordGenerator } from '../components/PasswordGenerator';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { auth as authApi } from '../api/auth';
import { admin } from '../api/admin';
import { extractApiError } from '../utils/format';
import '../styles/v2.css';

type NavItem = 'password' | 'desk-profile' | 'profile' | 'sessions' | 'notifications' | 'danger';

type NavItemDef = { key: NavItem; label: string; sub: string; deskOnly?: boolean; clientOnly?: boolean };

const NAV_ITEMS: NavItemDef[] = [
  { key: 'password',      label: '— Password',       sub: 'Change your passphrase' },
  { key: 'desk-profile',  label: '— Desk profile',   sub: 'Invoice "From" info', deskOnly: true },
  { key: 'profile',       label: '— Profile',        sub: 'Name and contact email', clientOnly: true },
  { key: 'sessions',      label: '— Sessions',       sub: 'Active device list' },
  { key: 'notifications', label: '— Notifications',  sub: 'Email and in-app alerts' },
  { key: 'danger',        label: '— Sign out everywhere', sub: 'Revoke every other session' },
];

function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia('(max-width: 540px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 540px)');
    const handler = (e: MediaQueryListEvent) => setIsPhone(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isPhone;
}

export function SettingsPage() {
  const { user, profile, logout, isDesk } = useAuth();
  const { theme, toggle } = useTheme();
  const [section, setSection] = useState<NavItem>('password');
  const [mobileOpen, setMobileOpen] = useState(false);
  const isPhone = useIsPhone();
  const navItems = NAV_ITEMS.filter(
    (item) => (!item.deskOnly || isDesk) && (!item.clientOnly || !isDesk)
  );

  function summaryFor(key: NavItem): string {
    switch (key) {
      case 'password':     return 'Change your passphrase';
      case 'desk-profile': return 'Invoice "From" info';
      case 'profile':      return profile?.name ?? 'Name and contact email';
      case 'sessions':     return 'Active device list';
      case 'notifications':return 'All channels';
      case 'danger':       return 'Revoke every other session';
    }
  }

  return (
    <div className="lg-v2">
      <Masthead active="settings" />
      <div className="lg-set">
        {isPhone ? (
          /* ── Mobile: row list OR drill-in ─────────────────────── */
          !mobileOpen ? (
            <div className="lg-set__body">
              <div className="lg-set__eye">— The desk · Account</div>
              <div className="lg-set__h1" style={{ fontSize: 40, fontFamily: 'var(--serif)', fontStyle: 'italic', marginBottom: 24 }}>Settings</div>
              <nav className="lg-set__mlist">
                {navItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="lg-set__mrow"
                    onClick={() => { setSection(item.key); setMobileOpen(true); }}
                  >
                    <span className="k" style={item.key === 'danger' ? { color: 'var(--red)' } : undefined}>{item.label.replace('— ', '')}</span>
                    <span className="v">{summaryFor(item.key)}</span>
                    <span className="chev">›</span>
                  </button>
                ))}
                <div className="lg-set__mrow" style={{ cursor: 'default' }}>
                  <span className="k">Darkroom</span>
                  <button
                    type="button"
                    onClick={() => toggle()}
                    style={{ background: 'none', border: 'none', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 16, color: 'var(--ink)', cursor: 'pointer', padding: 0 }}
                  >
                    {theme === 'dark' ? 'On' : 'Off'}
                  </button>
                  <span className="chev" />
                </div>
                <button type="button" className="lg-set__msignout" onClick={() => logout()}>
                  Sign out everywhere ⊘
                </button>
              </nav>
            </div>
          ) : (
            <div className="lg-set__body">
              <button type="button" className="lg-set__mback" onClick={() => setMobileOpen(false)}>← Settings</button>
              {section === 'password' && <PasswordSection userEmail={profile?.email ?? user?.email} />}
              {section === 'desk-profile' && <DeskProfileSection />}
              {section === 'profile' && <ProfileSection />}
              {section === 'sessions' && <SessionsSection />}
              {section === 'notifications' && <PlaceholderSection title="Notifications" note="Notification preferences are coming soon." />}
              {section === 'danger' && <DangerSection />}
            </div>
          )
        ) : (
          <>
            {/* ── Desktop: side nav + body ───────────────────────── */}
            <nav className="lg-set__nav">
              <div className="lg-set__eye">— The desk · settings</div>
              <div className="lg-set__h1">Your<br /><i>account.</i></div>
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`lg-set__item${section === item.key ? ' on' : ''}`}
                  onClick={() => setSection(item.key)}
                  style={{ background: 'none', border: 'none', textAlign: 'left', width: '100%' }}
                >
                  <span className="k" style={item.key === 'danger' ? { color: 'var(--red)' } : undefined}>
                    {item.label}
                  </span>
                  <span className="v">{item.sub}</span>
                </button>
              ))}
            </nav>
            <div className="lg-set__body">
              {section === 'password' && <PasswordSection userEmail={profile?.email ?? user?.email} />}
              {section === 'desk-profile' && <DeskProfileSection />}
              {section === 'profile' && <ProfileSection />}
              {section === 'sessions' && <SessionsSection />}
              {section === 'notifications' && <PlaceholderSection title="Notifications" note="Notification preferences are coming soon." />}
              {section === 'danger' && <DangerSection />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Password section (desk only) ─────────────────────────────────────────────
function PasswordSection({ userEmail }: { userEmail?: string }) {
  const [current, setCurrent]   = useState('');
  const [newPw, setNewPw]       = useState('');
  const [confirm, setConfirm]   = useState('');
  const [done, setDone]         = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]         = useState(false);

  const changeM = useMutation({
    meta: { inlineError: true },
    mutationFn: () => authApi.changePassword(current, newPw),
    onSuccess: () => {
      setDone(true);
      setCurrent('');
      setNewPw('');
      setConfirm('');
    },
  });

  const mismatch  = confirm.length > 0 && newPw !== confirm;
  const canSubmit = current.length > 0 && newPw.length >= 8 && newPw === confirm && !changeM.isPending;

  const err = changeM.error
    ? extractApiError(changeM.error, 'Password change failed. Check your current password.')
    : null;

  return (
    <>
      <div className="lg-set__sec-eye">— Section 01 · Password</div>
      <h2 className="lg-set__h2">A new <em>passphrase.</em></h2>
      <div className="lg-set__dek">
        Eight to one-hundred-twenty-eight characters. Generate something strong on the right —
        it's stored as an argon2id hash server-side. You'll receive a fresh access token
        immediately after submitting. No re-login.
      </div>

      <div className="lg-set__split">
        {/* Left: form */}
        <div className="lg-set__pwblock">
          {done && (
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--green, #4f6f4a)', padding: '10px 0', borderBottom: '1px solid var(--rule)', marginBottom: 8 }}>
              ✓ Password updated — new token issued
            </div>
          )}

          <div className="lg-f">
            <div className="lg-f__lbl"><span>Current password</span><span className="req">Required</span></div>
            <div style={{ position: 'relative' }}>
              <input
                className="lg-f__inp mono"
                type={showCurrent ? 'text' : 'password'}
                placeholder="Your current password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                autoComplete="current-password"
                style={{ paddingRight: 48 }}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.12em', color: 'var(--mid)', textTransform: 'uppercase' }}
                aria-label={showCurrent ? 'Hide password' : 'Show password'}
              >
                {showCurrent ? 'hide' : 'show'}
              </button>
            </div>
            <span className="lg-f__hint">We re-prompt before every password change</span>
          </div>

          <div className="lg-f">
            <div className="lg-f__lbl"><span>New password</span><span className="req">Required · 8–128 chars</span></div>
            <div style={{ position: 'relative' }}>
              <input
                className="lg-f__inp mono"
                type={showNew ? 'text' : 'password'}
                placeholder="Paste from the generator →"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                autoComplete="new-password"
                maxLength={128}
                style={{ paddingRight: 48 }}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.12em', color: 'var(--mid)', textTransform: 'uppercase' }}
                aria-label={showNew ? 'Hide password' : 'Show password'}
              >
                {showNew ? 'hide' : 'show'}
              </button>
            </div>
            <span className="lg-f__hint">Hashed server-side · never logged</span>
          </div>

          <div className="lg-f">
            <div className="lg-f__lbl"><span>Confirm new password</span></div>
            <input
              className="lg-f__inp mono"
              type={showNew ? 'text' : 'password'}
              placeholder="Repeat the new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              maxLength={128}
            />
            {mismatch && <span className="lg-f__err">Passwords don't match</span>}
            {!mismatch && confirm.length > 0 && newPw === confirm && (
              <span className="lg-f__hint" style={{ color: 'var(--green, #4f6f4a)' }}>✓ Matches</span>
            )}
          </div>

          {err && <div className="lg-f__err">{err}</div>}

          <div className="lg-set__row">
            <div className="left">
              Signed in as <b>{userEmail ?? '—'}</b><br />
              Hash <b>argon2id · m=64 MiB · t=3</b>
            </div>
            <button
              type="button"
              className="lg-bt lg-bt--solid"
              disabled={!canSubmit}
              onClick={() => changeM.mutate()}
            >
              {changeM.isPending ? 'Updating…' : 'Update password'} <span className="arr">↗</span>
            </button>
          </div>
        </div>

        {/* Right: generator */}
        <div>
          <PasswordGenerator
            mode="passphrase"
            onUse={(pw) => { setNewPw(pw); setConfirm(pw); }}
          />
        </div>
      </div>
    </>
  );
}

// ── Danger section ────────────────────────────────────────────────────────────
function DangerSection() {
  const { logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <div className="lg-set__sec-eye">— Sign out</div>
      <h2 className="lg-set__h2">Sign out <em>of this device.</em></h2>
      <div className="lg-set__dek">
        Revokes the refresh token for this browser session. You will be taken to the
        login screen. Other active sessions on other devices are not affected.
      </div>
      {confirming ? (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 8 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--mid)' }}>
            Sign out of this device?
          </span>
          <button type="button" className="lg-bt lg-bt--danger" onClick={() => void logout()}>
            Yes, sign out ✕
          </button>
          <button type="button" className="lg-bt lg-bt--text" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="lg-bt lg-bt--danger"
          onClick={() => setConfirming(true)}
        >
          Sign out ✕
        </button>
      )}
    </>
  );
}

// ── Profile section (client self-service) ───────────────────────────────────
function ProfileSection() {
  const { profile, refreshProfile } = useAuth();

  const [name, setName]     = useState('');
  const [email, setEmail]   = useState('');
  const [seeded, setSeeded] = useState(false);
  const [saved, setSaved]   = useState(false);

  if (profile && !seeded) {
    setName(profile.name);
    setEmail(profile.email);
    setSeeded(true);
  }

  const updateM = useMutation({
    meta: { inlineError: true },
    mutationFn: () => authApi.updateMyProfile({ name, email }),
    onSuccess: () => {
      void refreshProfile();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const err = updateM.error
    ? extractApiError(updateM.error, 'Save failed.')
    : null;

  const canSubmit = name.trim().length > 0 && email.trim().length > 0 && !updateM.isPending;

  return (
    <>
      <div className="lg-set__sec-eye">— Section 02 · Profile</div>
      <h2 className="lg-set__h2">Your <em>info.</em></h2>
      <div className="lg-set__dek">
        Your name and email as the desk sees them. Changing email here does not
        require re-verification — make sure it's an address you control.
      </div>

      <div style={{ display: 'grid', gap: '22px', maxWidth: 420, marginTop: 8 }}>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>Name</span></div>
          <input className="lg-f__inp" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>Email</span></div>
          <input className="lg-f__inp" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>

      {err && <div className="lg-f__err" style={{ marginTop: 12 }}>{err}</div>}
      {saved && <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green, #4f6f4a)', marginTop: 12 }}>✓ Saved</div>}

      <div style={{ marginTop: 24 }}>
        <button type="button" className="lg-bt lg-bt--solid" onClick={() => updateM.mutate()} disabled={!canSubmit}>
          {updateM.isPending ? 'Saving…' : 'Save profile'} <span className="arr">↗</span>
        </button>
      </div>
    </>
  );
}

// ── Desk profile section ─────────────────────────────────────────────────────
function DeskProfileSection() {
  const profileQ = useQuery({
    queryKey: ['desk-profile'],
    queryFn: () => admin.getDeskProfile(),
  });

  return (
    <>
      <div className="lg-set__sec-eye">— Section 02 · Desk profile</div>
      <h2 className="lg-set__h2">Invoice <em>"From"</em> info.</h2>
      <div className="lg-set__dek">
        This information appears in the "From" section of every invoice, and the payment details above its notes.
        It is never shown to clients inside the app.
      </div>

      {profileQ.data ? (
        <DeskProfileForm stored={profileQ.data} />
      ) : profileQ.isError ? (
        <>
          <div className="lg-f__err" role="alert">Couldn't load the desk profile.</div>
          <button type="button" className="lg-bt lg-bt--ghost" style={{ marginTop: 16 }} onClick={() => profileQ.refetch()}>
            Try again <span className="arr">→</span>
          </button>
        </>
      ) : (
        <div className="lg-f__hint" role="status">— Loading the desk profile —</div>
      )}
    </>
  );
}

function DeskProfileForm({ stored }: { stored: DeskProfile }) {
  const qc = useQueryClient();
  const [name, setName]           = useState(stored.name);
  const [tagline, setTagline]     = useState(stored.tagline);
  const [email, setEmail]         = useState(stored.email);
  const [website, setWebsite]     = useState(stored.website);
  const [city, setCity]           = useState(stored.city);
  const [phone, setPhone]         = useState(stored.phone);
  const [vatNumber, setVatNumber] = useState(stored.vat_number);
  const [paymentDetails, setPaymentDetails] = useState(stored.payment_details);
  const [saved, setSaved]         = useState(false);

  const updateM = useMutation({
    meta: { inlineError: true },
    mutationFn: () => admin.updateDeskProfile({ name, tagline, email, website, city, phone, vat_number: vatNumber, payment_details: paymentDetails }),
    onSuccess: (updated) => {
      qc.setQueryData(['desk-profile'], updated);
      void qc.invalidateQueries({ queryKey: ['desk-profile'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const err = updateM.error
    ? extractApiError(updateM.error, 'Save failed.')
    : null;

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px 32px', maxWidth: 640, marginTop: 8 }}>
        <div className="lg-f" style={{ gridColumn: '1 / -1' }}>
          <div className="lg-f__lbl"><span>Display name</span></div>
          <input className="lg-f__inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme Studio" />
        </div>
        <div className="lg-f" style={{ gridColumn: '1 / -1' }}>
          <div className="lg-f__lbl"><span>Tagline / role</span></div>
          <input className="lg-f__inp" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Independent · Software & Web" />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>Email</span></div>
          <input className="lg-f__inp" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hello@yourdomain.com" />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>Website</span></div>
          <input className="lg-f__inp" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="yourdomain.com" />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>City</span></div>
          <input className="lg-f__inp" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Nairobi" />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>Phone</span></div>
          <input className="lg-f__inp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254 700 000 000" />
        </div>
        <div className="lg-f">
          <div className="lg-f__lbl"><span>VAT / KRA PIN</span></div>
          <input className="lg-f__inp mono" value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder="e.g. P051234567X" />
        </div>
        <div className="lg-f" style={{ gridColumn: '1 / -1' }}>
          <div className="lg-f__lbl"><span>Payment details</span><span className="opt lg-f__opt">Printed above the notes</span></div>
          <textarea
            className="lg-f__ta"
            rows={4}
            value={paymentDetails}
            onChange={(e) => setPaymentDetails(e.target.value)}
            placeholder="Bank name and account number, M-Pesa paybill, anything the client needs to pay you"
          />
        </div>
      </div>

      {err && <div className="lg-f__err" style={{ marginTop: 12 }}>{err}</div>}
      {saved && <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green, #4f6f4a)', marginTop: 12 }}>✓ Saved</div>}

      <div style={{ marginTop: 24 }}>
        <button type="button" className="lg-bt lg-bt--solid" onClick={() => updateM.mutate()} disabled={updateM.isPending}>
          {updateM.isPending ? 'Saving…' : 'Save profile'} <span className="arr">↗</span>
        </button>
      </div>
    </>
  );
}

// ── Sessions section ─────────────────────────────────────────────────────────
function SessionsSection() {
  const qc = useQueryClient();
  const sessionsQ = useQuery({
    queryKey: ['auth-sessions'],
    queryFn: () => authApi.listSessions(),
  });

  const revokeM = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['auth-sessions'] }),
  });

  const sessions: SessionResponse[] = sessionsQ.data ?? [];

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  return (
    <>
      <div className="lg-set__sec-eye">— Section 03 · Sessions</div>
      <h2 className="lg-set__h2">Active <em>devices.</em></h2>
      <div className="lg-set__dek">
        Every browser session with a live refresh token. Revoke any you don't recognise.
        Revoking this session signs you out immediately.
      </div>

      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {sessionsQ.isLoading && (
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--mid)', letterSpacing: '.12em', textTransform: 'uppercase' }}>
            — Loading sessions —
          </div>
        )}
        {sessionsQ.isError && (
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--red)' }}>
            Failed to load sessions.
          </div>
        )}
        {!sessionsQ.isLoading && sessions.length === 0 && (
          <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 18, color: 'var(--mid)' }}>
            No active sessions found.
          </div>
        )}
        {sessions.map((s, i) => (
          <div
            key={s.id}
            style={{
              display: 'grid', gridTemplateColumns: '1fr auto',
              alignItems: 'center', gap: 16,
              padding: '12px 0',
              borderBottom: '1px solid var(--rule)',
            }}
          >
            <div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--mid)', marginBottom: 3 }}>
                {s.session_type === 'full' ? 'Full session' : 'Scoped session'}
                {i === 0 && (
                  <span style={{ marginLeft: 10, color: 'var(--green, #4f6f4a)' }}>← Current</span>
                )}
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink)', marginBottom: 2 }}>
                ID {s.id.slice(0, 12)}…
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--mid)', letterSpacing: '.1em' }}>
                Created {fmtDate(s.created_at)} · Expires {fmtDate(s.expires_at)}
              </div>
            </div>
            <button
              type="button"
              className="lg-bt lg-bt--ghost"
              disabled={revokeM.isPending}
              onClick={() => revokeM.mutate(s.id)}
              style={{ fontSize: 11 }}
            >
              Revoke ✕
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

// ── Stub for unimplemented sections ──────────────────────────────────────────
function PlaceholderSection({ title, note }: { title: string; note: string }) {
  return (
    <>
      <div className="lg-set__sec-eye">— {title}</div>
      <h2 className="lg-set__h2"><em>{title}.</em></h2>
      <div className="lg-set__dek">{note}</div>
    </>
  );
}
