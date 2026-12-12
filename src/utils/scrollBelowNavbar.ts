/** Scroll helpers that keep targets clear of the sticky app header. */

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** Bottom edge of the sticky/fixed header, or 0 if none is pinned. */
function headerBottom(): number {
  for (const el of Array.from(document.querySelectorAll('header'))) {
    const pos = getComputedStyle(el).position;
    if (pos === 'sticky' || pos === 'fixed') {
      const rect = el.getBoundingClientRect();
      // Pinned headers sit at or near the top (the app header sticks at 10px on desktop).
      if (rect.height > 0 && rect.top >= -1 && rect.top < 48) return Math.max(0, rect.bottom);
    }
  }
  return 0;
}

/** Scrolls so `el` sits just below the header. Smooth unless the user prefers reduced motion. */
export function scrollBelowNavbar(el: Element, gap = 16): void {
  const top = el.getBoundingClientRect().top + window.scrollY - headerBottom() - gap;
  window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/** Focuses `el`, or its first focusable child if `el` itself isn't focusable, without jumping. */
export function focusField(el: HTMLElement): void {
  const focusable = el.matches('input, textarea, select, button, [tabindex]')
    ? el
    : el.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select, button, [tabindex]');
  (focusable || el).focus({ preventScroll: true });
}
