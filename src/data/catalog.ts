import type { Artist } from '../lib/types';

/**
 * Artists used by the demo users and by the "this or that" game.
 * Genres follow Spotify's style so demo and real profiles are scored the same way.
 */
const ARTISTS: [string, string[]][] = [
  // Rock / indie
  ['Radiohead', ['alternative rock', 'art rock']],
  ['Coldplay', ['pop rock', 'permanent wave']],
  ['Arctic Monkeys', ['garage rock', 'indie rock', 'modern rock']],
  ['The Strokes', ['garage rock', 'indie rock']],
  ['Tame Impala', ['psychedelic rock', 'indie']],
  ['Nirvana', ['grunge', 'alternative rock']],
  ['Pearl Jam', ['grunge', 'alternative rock']],
  ['Oasis', ['britpop', 'rock']],
  ['Blur', ['britpop', 'alternative rock']],
  ['The Beatles', ['classic rock', 'british invasion']],
  ['The Rolling Stones', ['classic rock', 'british invasion']],
  ['Pink Floyd', ['progressive rock', 'classic rock']],
  ['Led Zeppelin', ['hard rock', 'classic rock']],
  ['Fleetwood Mac', ['classic rock', 'soft rock']],
  ['Phoebe Bridgers', ['indie pop', 'singer-songwriter']],
  ['Metallica', ['thrash metal', 'hard rock']],
  ['Iron Maiden', ['heavy metal', 'nwobhm']],
  ['Muse', ['alternative rock', 'modern rock']],
  // Pop
  ['Taylor Swift', ['pop']],
  ['Billie Eilish', ['pop', 'art pop']],
  ['Dua Lipa', ['dance pop', 'pop']],
  ['The Weeknd', ['pop', 'r&b', 'synth pop']],
  ['Harry Styles', ['pop']],
  ['Olivia Rodrigo', ['pop', 'pop rock']],
  // Hip hop / R&B
  ['Kendrick Lamar', ['hip hop', 'west coast rap', 'conscious hip hop']],
  ['Drake', ['hip hop', 'rap', 'pop rap']],
  ['Kanye West', ['hip hop', 'rap']],
  ['Travis Scott', ['rap', 'trap']],
  ['Frank Ocean', ['r&b', 'neo soul', 'alternative r&b']],
  ['SZA', ['r&b', 'pop']],
  ['Amy Winehouse', ['soul', 'neo soul']],
  // Electronic
  ['Daft Punk', ['french touch', 'electronic', 'house']],
  ['Justice', ['electro', 'french touch']],
  ['Fred again..', ['house', 'electronic']],
  ['Infected Mushroom', ['psytrance', 'electronic']],
  ['Astrix', ['psytrance', 'trance']],
  ['Bicep', ['electronic', 'house']],
  // Jazz / classical
  ['Miles Davis', ['jazz', 'cool jazz']],
  ['John Coltrane', ['jazz', 'hard bop']],
  ['Avishai Cohen', ['jazz', 'israeli jazz']],
  // Israeli
  ['Arik Einstein', ['israeli rock', 'israeli singer-songwriter']],
  ['Shalom Hanoch', ['israeli rock']],
  ['Berry Sakharof', ['israeli rock', 'israeli alternative']],
  ['Mashina', ['israeli rock']],
  ['Hadag Nahash', ['israeli hip hop', 'israeli funk']],
  ['Shabak Samech', ['israeli hip hop']],
  ['Tuna', ['israeli hip hop']],
  ['Omer Adam', ['israeli mediterranean', 'israeli pop', 'mizrahi']],
  ['Eyal Golan', ['israeli mediterranean', 'mizrahi']],
  ['Noa Kirel', ['israeli pop', 'pop']],
  ['Static & Ben El', ['israeli pop', 'pop']],
  ['Jane Bordeaux', ['israeli folk', 'israeli indie']],
  ['Ravid Plotnik', ['israeli hip hop']],
  ['Ishay Ribo', ['israeli pop', 'israeli singer-songwriter']],
  // Other
  ['Bob Marley', ['reggae', 'roots reggae']],
  ['Bad Bunny', ['reggaeton', 'latin', 'trap latino']],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const CATALOG: Map<string, Artist> = new Map(
  ARTISTS.map(([name, genres]) => [name, { id: slug(name), name, genres }]),
);

export function artistsByName(names: string[]): Artist[] {
  return names.map((n) => {
    const a = CATALOG.get(n);
    if (!a) throw new Error(`Unknown demo artist: ${n}`);
    return a;
  });
}

/** Classic "this or that" pairs. Personalised pairs are added on top of these. */
export const MATCHUPS: [string, string][] = [
  ['The Beatles', 'The Rolling Stones'],
  ['Oasis', 'Blur'],
  ['Nirvana', 'Pearl Jam'],
  ['Radiohead', 'Coldplay'],
  ['Arctic Monkeys', 'The Strokes'],
  ['Pink Floyd', 'Led Zeppelin'],
  ['Metallica', 'Iron Maiden'],
  ['Taylor Swift', 'Olivia Rodrigo'],
  ['Billie Eilish', 'Dua Lipa'],
  ['Harry Styles', 'The Weeknd'],
  ['Kendrick Lamar', 'Drake'],
  ['Kanye West', 'Travis Scott'],
  ['Frank Ocean', 'SZA'],
  ['Daft Punk', 'Justice'],
  ['Fred again..', 'Bicep'],
  ['Infected Mushroom', 'Astrix'],
  ['Miles Davis', 'John Coltrane'],
  ['Arik Einstein', 'Shalom Hanoch'],
  ['Berry Sakharof', 'Mashina'],
  ['Hadag Nahash', 'Shabak Samech'],
  ['Tuna', 'Ravid Plotnik'],
  ['Omer Adam', 'Eyal Golan'],
  ['Noa Kirel', 'Static & Ben El'],
  ['Jane Bordeaux', 'Ishay Ribo'],
  ['Bob Marley', 'Bad Bunny'],
  ['Amy Winehouse', 'Fleetwood Mac'],
  ['Tame Impala', 'Phoebe Bridgers'],
];
