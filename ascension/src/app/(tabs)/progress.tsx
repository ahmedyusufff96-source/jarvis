// Progress & Photos. Guarded by the biometric lock when it's on.
import { useFocusEffect, router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { CompareSlider } from '../../components/CompareSlider';
import { Icon } from '../../components/Icon';
import { PhotoThumb, usePhotoUri } from '../../components/PhotoView';
import { Body, Button, Card, Chip, Empty, Label, ProgressBar, Row, Screen, Section, Small, Strong, Title } from '../../components/ui';
import { categoryTitle, library } from '../../content';
import { formatShort } from '../../engine/dates';
import { MILESTONE_DAYS } from '../../engine/schedule';
import type { CategoryKey } from '../../engine/types';
import { authenticate, biometricAvailable, useLock } from '../../lib/biometric';
import { categoryActivity, effectiveToday, history, programDay, streakOf } from '../../store/derived';
import { useApp, type Photo, type Pose } from '../../store';
import { categoryGlyph, colors, radius, space } from '../../theme';

const POSES: { key: Pose; label: string }[] = [
  { key: 'front', label: 'Front' },
  { key: 'side', label: 'Side' },
  { key: 'face', label: 'Face' },
];

function Locked({ onUnlock }: { onUnlock: () => void }) {
  return (
    <Screen header={<Label>Progress</Label>}>
      <Empty
        icon="lock"
        title="Progress is locked"
        body="Your photos and check-ins are protected. Unlock to continue."
        action={<Button title="Unlock" icon="lock" onPress={onUnlock} />}
      />
    </Screen>
  );
}

function Hero({ photos }: { photos: Photo[] }) {
  const sorted = [...photos].sort((a, b) => a.takenOn.localeCompare(b.takenOn) || a.createdAt.localeCompare(b.createdAt));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const a = usePhotoUri(first);
  const b = usePhotoUri(last);
  if (!first || first === last) return null;
  if (!a || !b) return <View style={{ height: 300, borderRadius: radius.lg, backgroundColor: colors.surface }} />;
  return <CompareSlider before={a} after={b} beforeLabel={first.milestoneDay === 0 ? 'Day 0' : formatShort(first.takenOn)} afterLabel={formatShort(last.takenOn)} />;
}

function Heatmap({ cells }: { cells: { date: string; ratio: number; counts: boolean; future: boolean }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {cells.map((c) => (
        <View
          key={c.date}
          accessibilityLabel={`${formatShort(c.date)}: ${Math.round(c.ratio * 100)}%`}
          style={{
            width: 14,
            height: 14,
            borderRadius: 3.5,
            backgroundColor: c.future ? colors.bgRaised : c.counts ? colors.gold : c.ratio > 0 ? colors.goldLo : colors.surfaceHi,
            opacity: c.future ? 0.6 : c.counts ? 0.5 + 0.5 * c.ratio : 1,
            borderWidth: c.future ? StyleSheet.hairlineWidth : 0,
            borderColor: colors.border,
          }}
        />
      ))}
    </View>
  );
}

export default function Progress() {
  const s = useApp();
  const unlocked = useLock((l) => l.unlocked);
  const setUnlocked = useLock((l) => l.set);
  const [tab, setTab] = useState<'photos' | 'checkins' | 'activity'>('photos');
  const [pose, setPose] = useState<Pose>('front');
  const needsLock = s.settings.biometricLock && !unlocked;

  const unlock = useCallback(async () => {
    const avail = await biometricAvailable();
    if (!avail.ok) return setUnlocked(true);
    if (await authenticate('Unlock your progress')) setUnlocked(true);
  }, [setUnlocked]);

  useFocusEffect(
    useCallback(() => {
      if (needsLock) void unlock();
    }, [needsLock, unlock]),
  );

  const today = effectiveToday(s);
  const day = programDay(s, today);
  const stats = useMemo(() => ({ streak: streakOf(s, today), cells: history(s, today), cats: categoryActivity(s, 14, today) }), [s, today]);

  if (needsLock) return <Locked onUnlock={unlock} />;

  const photosOn = s.profile?.photoMode && s.profile.photoMode !== 'none';
  const posePhotos = s.photos.filter((p) => p.pose === pose).sort((a, b) => b.takenOn.localeCompare(a.takenOn));
  const doneTasks = Object.values(s.tasks).filter((t) => t.status === 'done').length;

  return (
    <Screen header={<Label>Progress</Label>}>
      <Title style={{ marginTop: space.sm }}>You vs. Day 0</Title>
      <Body style={{ marginTop: space.xs }}>The only comparison that counts.</Body>

      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        <Chip label="Photos" icon="camera" selected={tab === 'photos'} onPress={() => setTab('photos')} />
        <Chip label="Check-ins" icon="flag" selected={tab === 'checkins'} onPress={() => setTab('checkins')} />
        <Chip label="Activity" icon="grid" selected={tab === 'activity'} onPress={() => setTab('activity')} />
      </Row>

      {tab === 'photos' ? (
        <Animated.View entering={FadeIn.duration(250)}>
          {!photosOn ? (
            <Empty
              icon="eyeOff"
              title="Photos are off"
              body="That’s completely fine — check-ins track how you feel. If you change your mind, photos can stay on this phone only."
              action={<Button title="Photo settings" variant="secondary" onPress={() => router.push('/onboarding/consent?from=settings')} />}
            />
          ) : (
            <>
              <Row gap={space.sm} style={{ marginTop: space.xl }}>
                {POSES.map((p) => (
                  <Chip key={p.key} label={`${p.label} · ${s.photos.filter((x) => x.pose === p.key).length}`} selected={pose === p.key} onPress={() => setPose(p.key)} />
                ))}
              </Row>
              <View style={{ marginTop: space.lg, gap: space.md }}>
                {posePhotos.length >= 2 ? (
                  <>
                    <Hero photos={posePhotos} />
                    <Small style={{ textAlign: 'center' }}>Drag to compare your first and latest {pose} photos.</Small>
                  </>
                ) : (
                  <Card style={{ gap: space.sm }}>
                    <Strong>{posePhotos.length ? 'One more to compare' : 'No photos yet'}</Strong>
                    <Body style={{ fontSize: 14 }}>
                      {posePhotos.length
                        ? 'Take another on your next photo day — same spot, same light — and your before/after appears here.'
                        : 'Your first photo becomes your private Day 0 reference.'}
                    </Body>
                  </Card>
                )}
                <Row gap={space.sm}>
                  <Button title="Add photo" icon="camera" style={{ flex: 1 }} onPress={() => router.push(`/capture?pose=${pose}`)} />
                  {s.photos.length >= 2 ? <Button title="Compare" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/compare?pose=${pose}`)} /> : null}
                </Row>
              </View>
              {posePhotos.length ? (
                <Section label="Timeline">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
                    {posePhotos.map((p) => (
                      <Pressable key={p.id} onPress={() => router.push(`/compare?pose=${pose}&a=${p.id}`)} style={{ gap: 6 }} accessibilityLabel={`Photo from ${formatShort(p.takenOn)}`}>
                        <PhotoThumb photo={p} style={{ width: 96, height: 128 }} />
                        <Small style={{ textAlign: 'center' }}>{p.milestoneDay !== null ? `Day ${p.milestoneDay}` : formatShort(p.takenOn)}</Small>
                      </Pressable>
                    ))}
                  </ScrollView>
                </Section>
              ) : null}
              <Row gap={space.sm} style={{ marginTop: space.xl }}>
                <Icon name={s.profile?.photoMode === 'cloud' ? 'cloud' : 'device'} size={14} color={colors.muted} />
                <Small style={{ flex: 1 }}>
                  {s.profile?.photoMode === 'cloud' ? 'Stored in your private cloud folder. Viewed through links that expire in minutes.' : 'Stored on this phone only. Never uploaded.'}
                </Small>
              </Row>
            </>
          )}
        </Animated.View>
      ) : null}

      {tab === 'checkins' ? (
        <Animated.View entering={FadeIn.duration(250)} style={{ gap: space.md, marginTop: space.xl }}>
          {MILESTONE_DAYS.map((m) => {
            const c = s.checkins[m];
            const open = m <= day;
            return (
              <Card key={m} accent={open && !c} onPress={open ? () => router.push(c ? `/checkin/${m}?view=1` : `/checkin/${m}`) : undefined}>
                <Row>
                  <View style={[st.dayBadge, c && { backgroundColor: colors.gold, borderColor: colors.gold }]}>
                    {c ? <Icon name="check" size={16} color="#17130C" strokeWidth={2.4} /> : <Strong style={{ fontSize: 13, color: open ? colors.goldHi : colors.muted }}>{m}</Strong>}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Strong>Day {m} check-in</Strong>
                    <Small>{c ? `Completed ${formatShort(c.completedAt.slice(0, 10))}` : open ? 'Ready now' : `Opens in ${m - day} day${m - day === 1 ? '' : 's'}`}</Small>
                  </View>
                  {open ? <Icon name="chevronRight" size={16} color={colors.faint} /> : <Icon name="lock" size={16} color={colors.faint} />}
                </Row>
              </Card>
            );
          })}
        </Animated.View>
      ) : null}

      {tab === 'activity' ? (
        <Animated.View entering={FadeIn.duration(250)}>
          <Row style={{ marginTop: space.xl }} gap={space.md}>
            {[
              { v: stats.streak.showUpDays, l: 'days shown up' },
              { v: stats.streak.longest, l: 'longest streak' },
              { v: doneTasks, l: 'actions done' },
            ].map((x) => (
              <Card key={x.l} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.lg }}>
                <Title>{x.v}</Title>
                <Small style={{ textAlign: 'center' }}>{x.l}</Small>
              </Card>
            ))}
          </Row>
          <Section label="91 days">
            <Heatmap cells={stats.cells} />
            <Row gap={space.lg}>
              <Row gap={6}>
                <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colors.gold }} />
                <Small>Showed up</Small>
              </Row>
              <Row gap={6}>
                <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colors.goldLo }} />
                <Small>Some done</Small>
              </Row>
            </Row>
          </Section>
          <Section label="Last 14 days by area">
            <Card style={{ gap: space.lg }}>
              {library.categories
                .filter((c) => stats.cats[c.key])
                .map((c) => {
                  const v = stats.cats[c.key as CategoryKey];
                  return (
                    <View key={c.key} style={{ gap: 6 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Row gap={6}>
                          <Icon name={categoryGlyph[c.key]} size={14} color={colors.textDim} />
                          <Small style={{ color: colors.textDim }}>{categoryTitle(c.key)}</Small>
                        </Row>
                        <Small>
                          {v.done}/{v.total}
                        </Small>
                      </Row>
                      <ProgressBar value={v.total ? v.done / v.total : 0} />
                    </View>
                  );
                })}
            </Card>
          </Section>
        </Animated.View>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  dayBadge: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.goldLine, alignItems: 'center', justifyContent: 'center' },
});
