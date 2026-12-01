# Mixtape (working name)

Mixtape is a dating app that matches people by their taste in music. This repository holds the prototype.

- **Matching:** the app reads each user's top artists and genres from Spotify and computes a match percentage.
- **Icebreaker:** while browsing profiles, you see the last song the other person played.
- **This or That:** after a match, both people answer the same "band vs. band" questions and then compare answers.
- **Chat:** matched users can talk to each other.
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

Without Spotify setup, the **Try it without an account (demo)** button works. It loads a demo music profile and 16 fictional users.

## Connecting Spotify

1. Go to https://developer.spotify.com/dashboard and create an app. The free account you already have is enough.
2. Under **Redirect URIs**, add the address the app prints. For a native build it is `mixtape://callback`. For the browser it is the local server address plus `/callback`. Spotify does not accept `localhost`; use `127.0.0.1` instead.
3. Copy the Client ID into `.env` (see `.env.example`). The app uses PKCE, so there is **no** client secret.
4. In Development Mode, only users you add manually under *User Management* can sign in. To open the app to the public you need Spotify's approval (Extended Quota), which has strict requirements. That is why the music source is kept separate from the rest of the code.

Data the app reads: `user-top-read` (top artists and their genres), `user-read-recently-played` (last song played), and `user-read-private` (display name).

## Project structure

```
src/
  app/                 screens (Expo Router)
    index.tsx          welcome: Spotify or demo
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
    store.tsx          local state; this is where a backend plugs in
    catalog.ts         artists and classic matchups for the game
    demoUsers.ts       demo users
  music/spotify.ts     sign-in and API calls
  i18n/                Hebrew/English text and direction handling
```

## How the match is computed

`percent = round(100 × √(0.6 × artists + 0.4 × genres))`

- **Artists:** weighted overlap of the two top-artist lists. An artist's weight drops with their rank, from 1 for #1 to 0.25 for the last. The overlap is normalized by the shorter list.
- **Genres:** cosine similarity, half on exact genres and half on broad families (rock, hip hop, Mizrahi, and so on). This way "garage rock" and "alternative rock" still count as related.
- **Square root:** overlaps between real people are small numbers, so the square root lifts the middle of the range.

You can change the weights at the top of `src/lib/matching.ts`.

## What isn't real yet (demo only)

- Everything is stored locally on the device. There is no server, so there are no real users.
- In the demo, a like becomes a match according to a `likesMe` flag on each demo user.
- The chat sends canned replies, and the other person's answers in the game are predicted from their taste.

## Next steps

1. Add a Supabase backend: sign-in, `profiles`/`likes`/`matches`/`messages` tables, and Realtime for the chat. All the actions are already in one place, `src/data/store.tsx`.
2. Profile photos, plus reporting and blocking users. These are required before going live with real users.
3. Refresh the Spotify token and update the "last played" song periodically.
4. A second music source (Last.fm or manual artist picking) as a fallback for Spotify.
