/**
 * Spotify genres are very fine-grained ("modern alternative rock", "israeli indie").
 * To let "alternative rock" and "garage rock" count as related, every genre is
 * also mapped to one or more broad families by keyword.
 */
export const GENRE_FAMILIES: Record<string, string[]> = {
  rock: ['rock', 'grunge', 'punk', 'britpop', 'shoegaze', 'metal'],
  metal: ['metal', 'hardcore', 'djent'],
  pop: ['pop', 'k-pop', 'boy band', 'girl group'],
  indie: ['indie', 'alternative', 'lo-fi', 'bedroom'],
  hiphop: ['hip hop', 'rap', 'trap', 'drill', 'grime'],
  rnb: ['r&b', 'soul', 'funk', 'neo soul', 'motown'],
  electronic: ['electronic', 'house', 'techno', 'edm', 'trance', 'psytrance', 'dubstep', 'drum and bass', 'electro', 'synth', 'french touch'],
  jazz: ['jazz', 'bebop', 'swing'],
  classical: ['classical', 'baroque', 'orchestra', 'opera', 'romantic era', 'composer'],
  folk: ['folk', 'singer-songwriter', 'acoustic', 'country', 'americana'],
  mizrahi: ['mizrahi', 'mediterranean', 'israeli mediterranean'],
  israeli: ['israeli', 'hebrew'],
  latin: ['latin', 'reggaeton', 'salsa', 'bossa nova', 'cumbia'],
  reggae: ['reggae', 'dancehall', 'ska', 'dub'],
  blues: ['blues'],
};

export function familiesOf(genre: string): string[] {
  const g = genre.toLowerCase();
  const out: string[] = [];
  for (const [family, keywords] of Object.entries(GENRE_FAMILIES)) {
    if (keywords.some((k) => g.includes(k))) out.push(family);
  }
  return out;
}
