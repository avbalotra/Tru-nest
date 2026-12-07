import { useEffect } from 'react';

/**
 * Publishes the visible area as --vv-top / --vv-height on <html>. Phones don't shrink
 * 100dvh for the on-screen keyboard, so full-screen chat uses these instead.
 */
export function useVisualViewport(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement.style;
    const apply = () => {
      root.setProperty('--vv-top', `${vv.offsetTop}px`);
      root.setProperty('--vv-height', `${vv.height}px`);
    };
    apply();
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    return () => {
      vv.removeEventListener('resize', apply);
      vv.removeEventListener('scroll', apply);
      root.removeProperty('--vv-top');
      root.removeProperty('--vv-height');
    };
  }, []);
}
