# B-Side

**Live:** https://b-side.expo.app

B-Side is a dating app that matches people by their taste in music. This repository holds the prototype.

- **Matching:** the app reads each user's top artists and genres from Spotify and computes a match percentage.
- **Icebreaker:** while browsing profiles, you see the last song the other person played.
- **This or That:** after a match, both people answer the same "band vs. band" questions and then compare answers.
- **Chat:** matched users can talk to each other.
- **Real users:** Supabase stores profiles, likes, matches, chat and game answers. Privacy is enforced in the database (RLS).
- **No Spotify?** You can pick your artists by hand instead.
- **Languages:** Hebrew (RTL) and English. You can switch between them instantly from the welcome screen or the profile screen.

## Running the app

```bash
npm install
npm start          # then press w for the browser, or scan the QR code with Expo Go
```

Other commands:

```bash
npm test           # unit tests for the matching algorithm and the game
npm run typecheck
npm run lint
```

Without Supabase setup, everything runs in demo mode on the device. The **Try it without an account (demo)** button always uses 16 fictional users.

## Publishing the web version

The web build is hosted on EAS Hosting (project `@shovalshs-team/b-side`). With `.env` filled in and an Expo token in `EXPO_TOKEN` (or after `npx eas-cli login`):

```bash
npm run deploy:web
```

The Supabase URL and publishable key are baked into the build at export time.

## Setting up Supabase (real users)

1. Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (the publishable/anon key, **not** the secret/service_role key).
2. In the dashboard, open **SQL Editor → New query** and run each file in `supabase/migrations/` once, in order (`0001_init.sql`, `0002_grants.sql`, `0003_safety.sql`).
3. In **Authentication → Sign In / Providers**, turn on **Allow anonymous sign-ins**. Users get an account without email or password. It lives on their device, and deleting the app loses it.
4. Restart `npm start`. To test matching, open the app in two different browsers or devices, create two profiles, and like each other.

### Privacy rules (enforced by the database)

| Who | Can see |
|---|---|
| Anyone signed in | Profiles (name, bio, artists, last played) |
| Only you | Your own likes and passes. Nobody can tell they were liked until it's a match |
| Only the two people in a match | The match, the chat, the game |
| Only after both finish | The other person's "This or That" answers |
| Nobody, across a block | Either person's profile, likes, match or chat |
| Only the reporter (and you, the admin) | A report |

Matches are created by the database (a trigger on mutual likes), never by the app. The rules are tested on a plain Postgres:

```bash
PGHOST=... PGUSER=postgres supabase/tests/run.sh   # privacy rules on a scratch Postgres
node supabase/tests/live_smoke.mjs                 # end-to-end against your real project
```

## Reports and blocks

- **Block** (⋯ on a card or in a chat): both people disappear for each other, and any match and chat between them is deleted.
- **Report**: pick a reason, plus optional details. Reporting also blocks. The server attaches the last 50 messages between the two as evidence, so the chat can be reviewed even after it's deleted. Reporters can't add or remove evidence.
- **Automatic suspension**: when 3 different people have open reports against someone, their profile is hidden from everyone until you review it.

### Reviewing reports (admin)

In the Supabase dashboard, open **Table Editor → `reports_overview`**: newest reports, both names, the reason, how many people reported that person, and the evidence. App users can't read this view.

```sql
-- Act on a report: keep the person suspended
update reports set status = 'actioned' where id = '<report_id>';
update profiles set suspended = true where id = '<reported_id>';

-- Dismiss it and restore the profile (if it was suspended)
update reports set status = 'dismissed' where id = '<report_id>';
update profiles set suspended = false where id = '<reported_id>';
```

Only *open* reports count toward the automatic suspension, so dismissing reports also stops them adding up.

## Connecting Spotify

1. Go to https://developer.spotify.com/dashboard and create an app. The free account you already have is enough.
2. Under **Redirect URIs**, add the address the app prints. For a native build it is `bside://callback`. For the browser it is the local server address plus `/callback`. Spotify does not accept `localhost`; use `127.0.0.1` instead.
3. Copy the Client ID into `.env` (see `.env.example`). The app uses PKCE, so there is **no** client secret.
4. In Development Mode, only users you add manually under *User Management* can sign in. To open the app to the public you need Spotify's approval (Extended Quota), which has strict requirements. That is why the music source is kept separate from the rest of the code.

Data the app reads: `user-top-read` (top artists and their genres), `user-read-recently-played` (last song played), and `user-read-private` (display name).

## Project structure

```
src/
  app/                 screens (Expo Router)
    index.tsx          welcome: Spotify, pick artists, or demo
    pick.tsx           pick artists by hand (no Spotify needed)
    setup.tsx          name and short bio
    (tabs)/discover    swipeable cards
    (tabs)/matches     list of matches
    (tabs)/profile     my music, language, log out
    match/[id]/        chat (index) and This or That game (game)
  lib/
    matching.ts        match algorithm (+ tests)
    game.ts            question builder and demo answers (+ tests)
    genres.ts          maps fine-grained genres to broad families
  data/
    store.tsx          the interface every screen uses
    demoStore.tsx      demo mode: fictional users, on-device
    liveStore.tsx      live mode: Supabase + realtime
    supabase.ts        Supabase client
    catalog.ts         artists and classic matchups for the game
    demoUsers.ts       demo users
  music/spotify.ts     sign-in and API calls
supabase/
  migrations/          database schema and privacy rules
  tests/               tests for the privacy rules
  i18n/                Hebrew/English text and direction handling
```

## How the match is computed

`percent = round(100 × √(0.6 × artists + 0.4 × genres))`

- **Artists:** weighted overlap of the two top-artist lists. An artist's weight drops with their rank, from 1 for #1 to 0.25 for the last. The overlap is normalized by the shorter list.
- **Genres:** cosine similarity, half on exact genres and half on broad families (rock, hip hop, Mizrahi, and so on). This way "garage rock" and "alternative rock" still count as related.
- **Square root:** overlaps between real people are small numbers, so the square root lifts the middle of the range.

You can change the weights at the top of `src/lib/matching.ts`.

## Limitations

- Accounts are anonymous: there is no way to sign in on a second device yet.
- In demo mode, replies and the other person's game answers are simulated.
- Candidates are loaded in one batch (up to 500) and ranked on the phone. That's fine for a prototype, but needs server-side ranking at scale.

## Next steps

1. Profile photos (Supabase Storage), plus reporting and blocking users. These are required before going live with real users.
2. Real sign-in (email or Spotify through Supabase Auth), so an account isn't tied to one device.
3. Refresh the Spotify token and update the "last played" song periodically.
4. Push notifications for new matches and messages.
