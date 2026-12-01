import type { MusicProfile } from '../lib/types';

/** Hands the freshly loaded music from the welcome screen to the setup screen. */
export const pending: { music: MusicProfile | null; name: string } = { music: null, name: '' };
