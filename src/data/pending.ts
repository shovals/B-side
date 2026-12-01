import type { MusicProfile } from '../lib/types';

/** Hands the music picked on the welcome/pick screens to the setup screen. */
export const pending: { music: MusicProfile | null; name: string; target: 'demo' | 'live' } = {
  music: null,
  name: '',
  target: 'demo',
};
