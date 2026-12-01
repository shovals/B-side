import { useEffect, useState } from 'react';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import type { MusicProfile } from '../lib/types';

WebBrowser.maybeCompleteAuthSession();

/** Set in .env (see .env.example). Without it the app runs in demo mode only. */
export const SPOTIFY_CLIENT_ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';

const SCOPES = ['user-top-read', 'user-read-recently-played', 'user-read-private'];

const discovery = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

export const spotifyRedirectUri = AuthSession.makeRedirectUri({ scheme: 'mixtape', path: 'callback' });

type LoginState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; displayName: string; music: MusicProfile }
  | { status: 'error'; message: string };

/** Authorization Code + PKCE: no client secret lives in the app. */
export function useSpotifyLogin() {
  const [state, setState] = useState<LoginState>({ status: 'idle' });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: SPOTIFY_CLIENT_ID || 'not-configured',
      scopes: SCOPES,
      redirectUri: spotifyRedirectUri,
      usePKCE: true,
    },
    discovery,
  );

  useEffect(() => {
    if (!response) return;
    if (response.type !== 'success') return;
    let cancelled = false;
    (async () => {
      try {
        setState({ status: 'loading' });
        const token = await AuthSession.exchangeCodeAsync(
          {
            clientId: SPOTIFY_CLIENT_ID,
            code: response.params.code,
            redirectUri: spotifyRedirectUri,
            extraParams: { code_verifier: request?.codeVerifier ?? '' },
          },
          discovery,
        );
        const result = await fetchSpotifyProfile(token.accessToken);
        if (!cancelled) setState({ status: 'done', ...result });
      } catch (e) {
        if (!cancelled) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [response, request]);

  const authError: LoginState | null =
    response?.type === 'error' ? { status: 'error', message: response.error?.message ?? 'auth error' } : null;

  return {
    configured: SPOTIFY_CLIENT_ID.length > 0,
    ready: !!request,
    state: authError ?? state,
    login: () => promptAsync(),
  };
}

async function get<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    // 403 here usually means the account isn't on the app's allow-list (Development Mode).
    throw new Error(`Spotify ${path} → ${res.status}`);
  }
  return res.json() as Promise<T>;
}

type SpotifyArtist = { id: string; name: string; genres?: string[] };
type SpotifyTrack = { name: string; artists: { name: string }[] };

export async function fetchSpotifyProfile(token: string): Promise<{ displayName: string; music: MusicProfile }> {
  const [me, top, recent] = await Promise.all([
    get<{ display_name: string | null }>(token, '/me'),
    get<{ items: SpotifyArtist[] }>(token, '/me/top/artists?limit=20&time_range=medium_term'),
    get<{ items: { track: SpotifyTrack; played_at: string }[] }>(token, '/me/player/recently-played?limit=1'),
  ]);
  const last = recent.items[0];
  return {
    displayName: me.display_name ?? '',
    music: {
      source: 'spotify',
      topArtists: top.items.map((a) => ({ id: a.id, name: a.name, genres: a.genres ?? [] })),
      lastPlayed: last
        ? { name: last.track.name, artist: last.track.artists.map((a) => a.name).join(', '), playedAt: last.played_at }
        : null,
    },
  };
}
