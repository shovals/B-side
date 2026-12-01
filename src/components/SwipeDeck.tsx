import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Candidate } from '../data/store';
import { useI18n } from '../i18n/I18n';
import { Avatar, C, Chips, NowPlaying, T } from './ui';

const SWIPE_THRESHOLD = 110;
const nativeDriver = Platform.OS !== 'web';

export type SwipeDeckHandle = { swipe: (dir: 'like' | 'pass') => void };

export function SwipeDeck({
  cards,
  onSwipe,
  onMore,
  ref,
}: {
  cards: Candidate[];
  onSwipe: (id: string, dir: 'like' | 'pass') => void;
  /** Opens report/block for the top card. */
  onMore?: (c: Candidate) => void;
  ref?: React.Ref<SwipeDeckHandle>;
}) {
  const { width } = useWindowDimensions();
  // Animated values live for the component's lifetime; useState keeps one instance.
  const [pos] = useState(() => new Animated.ValueXY());
  const top = cards[0];

  // The pan responder is created once, so it reads the latest card/handler through refs.
  const latest = useRef({ top, onSwipe, width });
  useLayoutEffect(() => {
    latest.current = { top, onSwipe, width };
  });

  // The ref is only read inside gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => createSwipeResponder(pos, latest));

  useImperativeHandle(ref, () => ({ swipe: responder.fling }), [responder]);

  const anim = useMemo(
    () => ({
      rotate: pos.x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-12deg', '0deg', '12deg'] }),
      like: pos.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' }),
      pass: pos.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' }),
    }),
    [pos, width],
  );

  if (!top) return null;

  return (
    <View style={styles.deck}>
      {cards[1] && (
        <View style={[styles.card, styles.behind]} pointerEvents="none">
          <CardBody c={cards[1]} />
        </View>
      )}
      <Animated.View
        key={top.id}
        {...responder.pan.panHandlers}
        style={[styles.card, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate: anim.rotate }] }]}
      >
        <CardBody c={top} onMore={onMore} />
        <Animated.View style={[styles.stamp, styles.stampLike, { opacity: anim.like }]} pointerEvents="none">
          <Text style={[styles.stampText, { color: C.good }]}>LIKE</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampPass, { opacity: anim.pass }]} pointerEvents="none">
          <Text style={[styles.stampText, { color: C.accent }]}>NOPE</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

type Latest = { current: { top: Candidate | undefined; onSwipe: (id: string, dir: 'like' | 'pass') => void; width: number } };

/** Built once per deck; reads the current card and handler from `latest` only inside gesture callbacks. */
function createSwipeResponder(pos: Animated.ValueXY, latest: Latest) {
  const reset = () => Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: nativeDriver }).start();
  const fling = (dir: 'like' | 'pass') => {
    const { top: card, width } = latest.current;
    if (!card) return;
    Animated.timing(pos, {
      toValue: { x: (dir === 'like' ? 1 : -1) * width * 1.3, y: 0 },
      duration: 220,
      useNativeDriver: nativeDriver,
    }).start(() => {
      pos.setValue({ x: 0, y: 0 });
      latest.current.onSwipe(card.id, dir);
    });
  };
  const pan = PanResponder.create({
    // Only claim clearly horizontal drags, so the card's content can still scroll.
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.2 }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) fling('like');
      else if (g.dx < -SWIPE_THRESHOLD) fling('pass');
      else reset();
    },
    onPanResponderTerminate: reset,
  });
  return { pan, fling };
}

function CardBody({ c, onMore }: { c: Candidate; onMore?: (c: Candidate) => void }) {
  const { t, loc, row } = useI18n();
  const name = loc(c.name);
  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={[row, { alignItems: 'center', gap: 14 }]}>
        <Avatar name={name} color={c.color} size={64} />
        <View style={{ flex: 1 }}>
          <T style={styles.name}>
            {name}
            {c.age ? `, ${c.age}` : ''}
          </T>
          <T style={styles.bio}>{loc(c.bio)}</T>
        </View>
        {onMore && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.moreOptions}
            hitSlop={12}
            onPress={() => onMore(c)}
            style={({ pressed }) => [styles.more, pressed && { opacity: 0.5 }]}
          >
            <Text style={styles.moreText}>⋯</Text>
          </Pressable>
        )}
      </View>

      <View style={[row, styles.score]}>
        <Text style={styles.percent}>{c.match.percent}%</Text>
        <T style={styles.scoreLabel}>{t.musicMatch}</T>
      </View>

      {c.music.lastPlayed && (
        <NowPlaying label={t.lastPlayed} song={c.music.lastPlayed.name} artist={c.music.lastPlayed.artist} />
      )}

      <View style={{ gap: 8 }}>
        <T style={styles.section}>{t.sharedArtists}</T>
        {c.match.sharedArtists.length ? <Chips items={c.match.sharedArtists} tone="accent" /> : <T style={styles.muted}>{t.noShared}</T>}
      </View>

      {c.match.sharedGenres.length > 0 && (
        <View style={{ gap: 8 }}>
          <T style={styles.section}>{t.sharedGenres}</T>
          <Chips items={c.match.sharedGenres} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  card: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  behind: { transform: [{ scale: 0.95 }, { translateY: 14 }], opacity: 0.6 },
  body: { padding: 20, gap: 18 },
  name: { fontSize: 26, fontWeight: '800' },
  bio: { color: C.muted, marginTop: 2 },
  score: { alignItems: 'baseline', gap: 8 },
  percent: { color: C.accent, fontSize: 44, fontWeight: '900' },
  scoreLabel: { color: C.muted, fontSize: 15 },
  section: { fontSize: 13, color: C.muted, fontWeight: '700', textTransform: 'uppercase' },
  muted: { color: C.muted },
  stamp: { position: 'absolute', top: 28, borderWidth: 3, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  stampLike: { left: 24, borderColor: C.good, transform: [{ rotate: '-14deg' }] },
  stampPass: { right: 24, borderColor: C.accent, transform: [{ rotate: '14deg' }] },
  stampText: { fontSize: 28, fontWeight: '900' },
  more: { alignSelf: 'flex-start', paddingHorizontal: 6 },
  moreText: { color: C.muted, fontSize: 26, fontWeight: '900', lineHeight: 26 },
});
