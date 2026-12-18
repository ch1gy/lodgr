type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

function rootToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function revealDuration(): number {
  const parsed = parseFloat(rootToken('--dur-reveal'));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function syncThemeColor(): void {
  const color = rootToken('--color-bg');
  if (!color) return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

export function runThemeReveal(apply: () => void, origin?: { x?: number; y?: number }): void {
  const doc = document as DocumentWithTransition;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration = revealDuration();
  if (reduced || duration === 0 || typeof doc.startViewTransition !== 'function') {
    apply();
    return;
  }
  const transition = doc.startViewTransition(apply);
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  transition.finished.catch(() => {});
  document.documentElement.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration, easing: rootToken('--ease-out') || 'ease-out', pseudoElement: '::view-transition-new(root)' },
  );
}
