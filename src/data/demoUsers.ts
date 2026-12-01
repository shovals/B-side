import type { MusicProfile, Profile } from '../lib/types';
import { artistsByName } from './catalog';

/** Fictional demo users. `likesMe` decides whether a right-swipe turns into a match. */
type Seed = Omit<Profile, 'music'> & { artists: string[]; last: [string, string]; likesMe: boolean };

const SEEDS: Seed[] = [
  {
    id: 'u1', name: { he: 'נועה', en: 'Noa' }, age: 27, color: '#E4572E', likesMe: true,
    bio: { he: 'מתופפת בהרכב חובבים, מחפשת מישהו להופעות', en: 'Amateur drummer, looking for a gig buddy' },
    artists: ['Arctic Monkeys', 'The Strokes', 'Radiohead', 'Tame Impala', 'Berry Sakharof', 'Muse', 'Nirvana', 'Blur'],
    last: ['Do I Wanna Know?', 'Arctic Monkeys'],
  },
  {
    id: 'u2', name: { he: 'איתי', en: 'Itai' }, age: 30, color: '#29335C', likesMe: true,
    bio: { he: 'בוקר בלי היפ הופ זה לא בוקר', en: 'A morning without hip hop is not a morning' },
    artists: ['Kendrick Lamar', 'Hadag Nahash', 'Tuna', 'Frank Ocean', 'Kanye West', 'Ravid Plotnik', 'Daft Punk', 'SZA'],
    last: ['Money Trees', 'Kendrick Lamar'],
  },
  {
    id: 'u3', name: { he: 'מאיה', en: 'Maya' }, age: 25, color: '#F3A712', likesMe: false,
    bio: { he: 'פופ בלי בושה', en: 'Pop, no shame' },
    artists: ['Taylor Swift', 'Olivia Rodrigo', 'Noa Kirel', 'Dua Lipa', 'Harry Styles', 'Billie Eilish', 'Static & Ben El'],
    last: ['Cruel Summer', 'Taylor Swift'],
  },
  {
    id: 'u4', name: { he: 'דניאל', en: 'Daniel' }, age: 33, color: '#4E8098', likesMe: true,
    bio: { he: 'תקליטים, קפה, וג׳אז ביום שישי', en: 'Vinyl, coffee and Friday jazz' },
    artists: ['Miles Davis', 'Avishai Cohen', 'John Coltrane', 'Amy Winehouse', 'Radiohead', 'Frank Ocean', 'Pink Floyd'],
    last: ['So What', 'Miles Davis'],
  },
  {
    id: 'u5', name: { he: 'שירה', en: 'Shira' }, age: 28, color: '#A23B72', likesMe: true,
    bio: { he: 'רוקדת עד הזריחה', en: 'Dancing till sunrise' },
    artists: ['Infected Mushroom', 'Astrix', 'Fred again..', 'Daft Punk', 'Bicep', 'Justice', 'Tame Impala'],
    last: ['Becoming Insane', 'Infected Mushroom'],
  },
  {
    id: 'u6', name: { he: 'עומר', en: 'Omer' }, age: 29, color: '#3B1F2B', likesMe: false,
    bio: { he: 'בשבת בבוקר רק שירים של פעם', en: 'Saturday mornings are for the classics' },
    artists: ['Arik Einstein', 'Shalom Hanoch', 'The Beatles', 'Mashina', 'Berry Sakharof', 'Fleetwood Mac', 'Pink Floyd', 'Led Zeppelin'],
    last: ['Ani Ve Ata', 'Arik Einstein'],
  },
  {
    id: 'u7', name: { he: 'ליה', en: 'Lia' }, age: 26, color: '#5C946E', likesMe: true,
    bio: { he: 'אינדי, גיטרה אקוסטית ואוהל במדבר', en: 'Indie, acoustic guitar and a tent in the desert' },
    artists: ['Phoebe Bridgers', 'Jane Bordeaux', 'Tame Impala', 'Fleetwood Mac', 'Radiohead', 'Billie Eilish', 'Frank Ocean'],
    last: ['Motion Sickness', 'Phoebe Bridgers'],
  },
  {
    id: 'u8', name: { he: 'רון', en: 'Ron' }, age: 31, color: '#1B998B', likesMe: true,
    bio: { he: 'מטאל בחדר כושר, מזרחית בחתונות', en: 'Metal at the gym, Mizrahi at weddings' },
    artists: ['Metallica', 'Iron Maiden', 'Muse', 'Omer Adam', 'Led Zeppelin', 'Nirvana', 'Eyal Golan'],
    last: ['Master of Puppets', 'Metallica'],
  },
  {
    id: 'u9', name: { he: 'יעל', en: 'Yael' }, age: 24, color: '#C5283D', likesMe: false,
    bio: { he: 'מחפשת שותף לקריוקי', en: 'Looking for a karaoke partner' },
    artists: ['Omer Adam', 'Noa Kirel', 'Eyal Golan', 'Static & Ben El', 'Dua Lipa', 'Bad Bunny', 'Ishay Ribo'],
    last: ['Tel Aviv', 'Omer Adam'],
  },
  {
    id: 'u10', name: { he: 'אורי', en: 'Uri' }, age: 32, color: '#255F85', likesMe: true,
    bio: { he: 'הבריטפופ לא מת, הוא רק נח', en: 'Britpop isn’t dead, it’s resting' },
    artists: ['Oasis', 'Blur', 'Radiohead', 'Arctic Monkeys', 'The Beatles', 'Coldplay', 'The Rolling Stones'],
    last: ['Wonderwall', 'Oasis'],
  },
  {
    id: 'u11', name: { he: 'תמר', en: 'Tamar' }, age: 27, color: '#E9724C', likesMe: true,
    bio: { he: 'R&B ונרות. אל תשפטו', en: 'R&B and candles. Don’t judge' },
    artists: ['SZA', 'Frank Ocean', 'The Weeknd', 'Amy Winehouse', 'Billie Eilish', 'Drake', 'Dua Lipa'],
    last: ['Kill Bill', 'SZA'],
  },
  {
    id: 'u12', name: { he: 'גיל', en: 'Gil' }, age: 34, color: '#6A4C93', likesMe: false,
    bio: { he: 'מפיק מוזיקה ביום, DJ בלילה', en: 'Producer by day, DJ by night' },
    artists: ['Fred again..', 'Bicep', 'Daft Punk', 'Kanye West', 'Justice', 'The Weeknd', 'Travis Scott'],
    last: ['Delilah (pull me out of this)', 'Fred again..'],
  },
  {
    id: 'u13', name: { he: 'הילה', en: 'Hila' }, age: 29, color: '#2E86AB', likesMe: true,
    bio: { he: 'נוסעת לפסטיבלים בחו״ל כל קיץ', en: 'Festivals abroad every summer' },
    artists: ['Tame Impala', 'Arctic Monkeys', 'Daft Punk', 'Hadag Nahash', 'Kendrick Lamar', 'Berry Sakharof', 'Justice', 'Radiohead'],
    last: ['The Less I Know The Better', 'Tame Impala'],
  },
  {
    id: 'u14', name: { he: 'אלון', en: 'Alon' }, age: 28, color: '#8C2155', likesMe: true,
    bio: { he: 'טראפ, כדורסל ושווארמה', en: 'Trap, basketball and shawarma' },
    artists: ['Travis Scott', 'Drake', 'Tuna', 'Kanye West', 'Shabak Samech', 'Bad Bunny', 'Ravid Plotnik'],
    last: ['SICKO MODE', 'Travis Scott'],
  },
  {
    id: 'u15', name: { he: 'רוני', en: 'Roni' }, age: 26, color: '#D1495B', likesMe: true,
    bio: { he: 'מנגנת בפסנתר, שומעת הכל', en: 'Piano player, listens to everything' },
    artists: ['Radiohead', 'Avishai Cohen', 'Billie Eilish', 'Jane Bordeaux', 'Daft Punk', 'The Beatles', 'Kendrick Lamar', 'Arik Einstein'],
    last: ['Everything In Its Right Place', 'Radiohead'],
  },
  {
    id: 'u16', name: { he: 'בן', en: 'Ben' }, age: 30, color: '#00798C', likesMe: false,
    bio: { he: 'רגאיי בים, רוק בדרך הביתה', en: 'Reggae at the beach, rock on the drive home' },
    artists: ['Bob Marley', 'Hadag Nahash', 'Mashina', 'The Rolling Stones', 'Shalom Hanoch', 'Fleetwood Mac'],
    last: ['Three Little Birds', 'Bob Marley'],
  },
];

export const DEMO_USERS: (Profile & { likesMe: boolean })[] = SEEDS.map(({ artists, last, ...rest }) => ({
  ...rest,
  music: {
    topArtists: artistsByName(artists),
    lastPlayed: { name: last[0], artist: last[1] },
    source: 'demo',
  },
}));

/** Music used for "me" when the user tries the demo without connecting Spotify. */
export const DEMO_ME_MUSIC: MusicProfile = {
  topArtists: artistsByName([
    'Arctic Monkeys', 'Radiohead', 'Hadag Nahash', 'Kendrick Lamar', 'Tame Impala',
    'Daft Punk', 'Berry Sakharof', 'Fleetwood Mac', 'Infected Mushroom', 'Noa Kirel',
  ]),
  lastPlayed: { name: 'Shir Hamakolet', artist: 'Hadag Nahash' },
  source: 'demo',
};

/** Canned replies so the chat feels alive in the demo. */
export const DEMO_REPLIES = {
  he: ['חחח לגמרי', 'איזה שיר! שמעתי אותו בלופ כל השבוע', 'בא לך הופעה בקרוב?', 'מה השיר האחרון ששמעת?', 'ההשוואה במשחק הצחיקה אותי', 'אוקיי זה טעם טוב 👌'],
  en: ['haha totally', 'What a song! Had it on loop all week', 'Up for a gig soon?', 'What was the last thing you played?', 'The game results cracked me up', 'Ok that’s good taste 👌'],
};
