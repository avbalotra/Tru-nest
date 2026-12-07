/**
 * Demo mode: shows 50 fictional, clearly tagged flatmates.
 * Off unless VITE_DEMO_MODE is exactly 'true' at build time, so production is real users only.
 */
export const ENABLE_SAMPLE_DATA = import.meta.env.VITE_DEMO_MODE === 'true';
