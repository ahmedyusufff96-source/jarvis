// Milestone check-in (Day 0/30/60/90): self-ratings, optional measurements,
// reflection, encouraged photo → celebratory summary vs the previous one.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Confetti } from '../../components/Confetti';
import { Icon } from '../../components/Icon';
import { PhotoThumb } from '../../components/PhotoView';
import { SafetyNotice } from '../../components/SafetyNotice';
import { Body, Button, Card, Em, Empty, Field, Hero, Label, Row, Screen, Section, Small, Stepper, Strong, Title } from '../../components/ui';
import { checkText } from '../../engine/safety';
import { MILESTONE_DAYS } from '../../engine/schedule';
import { effectiveToday, programDay, streakOf } from '../../store/derived';
import { useApp, type Checkin, type SelfRatings } from '../../store';
import { colors, space } from '../../theme';

const RATINGS: { key: keyof SelfRatings; label: string; low: string; high: string }[] = [
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Energised' },
  { key: 'sleep', label: 'Sleep', low: 'Poor', high: 'Restful' },
  { key: 'confidence', label: 'Confidence day to day', low: 'Low', high: 'Steady' },
  { key: 'routine', label: 'Sticking to routines', low: 'Rarely', high: 'Most days' },
  { key: 'skin', label: 'Skin comfort', low: 'Irritated', high: 'Comfortable' },
  { key: 'fitness', label: 'Physical fitness', low: 'Unfit', high: 'Fit' },
];

const PROMPTS: Record<number, string> = {
  0: 'Why are you starting? Write it for the version of you who reads this on Day 30.',
  30: 'What’s felt easier than you expected? What’s still hard?',
  60: 'Which habits would you miss if you stopped them tomorrow?',
  90: 'What would you tell yourself on Day 0?',
};

function Summary({ c, prev, celebrate }: { c: Checkin; prev?: Checkin; celebrate: boolean }) {
  const state = useApp();
  const photos = useMemo(() => state.photos.filter((p) => c.photoIds.includes(p.id)), [state.photos, c.photoIds]);
  const streak = useMemo(() => streakOf(state), [state]);
  const ups = prev ? RATINGS.filter((r) => c.selfRatings[r.key] > prev.selfRatings[r.key]) : [];
  return (
    <>
      {celebrate ? <Confetti /> : null}
      <Animated.View entering={FadeInDown.duration(600)} style={{ gap: space.md, marginTop: space.lg }}>
        <Label style={{ color: colors.gold }}>Day {c.day} check-in</Label>
        <Hero>
          {c.day === 0 ? 'Your starting\npoint is set.' : c.day === 90 ? 'Ninety days.\n' : 'Look how far\n'}
          {c.day === 90 ? <Em>You did it.</Em> : c.day === 0 ? null : <Em>you’ve come.</Em>}
        </Hero>
        <Body>
          {c.day === 0
            ? 'This is your private reference. On Day 30 you’ll see how things have moved — on your terms.'
            : ups.length
              ? `${ups.map((u) => u.label.toLowerCase()).join(', ')} ${ups.length === 1 ? 'is' : 'are'} up since Day ${prev!.day}.`
              : 'Progress isn’t always a straight line. Showing up to reflect is part of it.'}
        </Body>
      </Animated.View>
      {prev ? (
        <Section label={`Since Day ${prev.day}`}>
          <Card style={{ gap: space.md }}>
            {RATINGS.map((r) => {
              const a = prev.selfRatings[r.key];
              const b = c.selfRatings[r.key];
              return (
                <Row key={r.key} style={{ justifyContent: 'space-between' }}>
                  <Body style={{ flex: 1 }}>{r.label}</Body>
                  <Row gap={space.sm}>
                    <Small>{a}</Small>
                    <Icon name="chevronRight" size={12} color={colors.faint} />
                    <Strong style={{ color: b > a ? colors.goldHi : colors.text }}>{b}</Strong>
                  </Row>
                </Row>
              );
            })}
          </Card>
          {RATINGS.some((r) => c.selfRatings[r.key] < prev.selfRatings[r.key]) ? (
            <Small>Something dipped? That’s normal. Revisit the related module in your plan, or adjust the load — no pressure.</Small>
          ) : null}
        </Section>
      ) : (
        <Section label="Your ratings">
          <Card style={{ gap: space.md }}>
            {RATINGS.map((r) => (
              <Row key={r.key} style={{ justifyContent: 'space-between' }}>
                <Body>{r.label}</Body>
                <Strong>{c.selfRatings[r.key]} / 5</Strong>
              </Row>
            ))}
          </Card>
        </Section>
      )}
      {c.day > 0 ? (
        <Section label="So far">
          <Row gap={space.md}>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Title>{streak.showUpDays}</Title>
              <Small>days shown up</Small>
            </Card>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Title>{streak.longest}</Title>
              <Small>longest streak</Small>
            </Card>
          </Row>
        </Section>
      ) : null}
      {c.reflection ? (
        <Section label="Your reflection">
          <Card>
            <Body style={{ fontStyle: 'italic', color: colors.text }}>“{c.reflection}”</Body>
          </Card>
        </Section>
      ) : null}
      {photos.length ? (
        <Section label="Photo">
          <Row>
            {photos.map((p) => (
              <PhotoThumb key={p.id} photo={p} style={{ width: 96, height: 128 }} />
            ))}
          </Row>
        </Section>
      ) : null}
    </>
  );
}

export default function CheckinScreen() {
  const params = useLocalSearchParams<{ day: string; view?: string }>();
  const day = Number(params.day) as 0 | 30 | 60 | 90;
  const s = useApp();
  const save = useApp((x) => x.saveCheckin);
  const existing = s.checkins[day];
  const prevDay = [...MILESTONE_DAYS].reverse().find((m) => m < day && s.checkins[m]);
  const prev = prevDay !== undefined ? s.checkins[prevDay] : undefined;
  const [ratings, setRatings] = useState<SelfRatings>(existing?.selfRatings ?? prev?.selfRatings ?? { energy: 3, sleep: 3, confidence: 3, routine: 3, skin: 3, fitness: 3 });
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const [showMetrics, setShowMetrics] = useState(false);
  const [reflection, setReflection] = useState(existing?.reflection ?? '');
  const [saved, setSaved] = useState<Checkin | null>(params.view && existing ? existing : null);
  const today = effectiveToday(s);
  const distress = s.evaluation?.flags.includes('appearance_distress');

  if (!(MILESTONE_DAYS as readonly number[]).includes(day)) {
    return (
      <Screen back>
        <Empty icon="flag" title="No such check-in" body="Check-ins happen on Day 0, 30, 60 and 90." />
      </Screen>
    );
  }
  if (programDay(s, today) < day) {
    return (
      <Screen back>
        <Empty icon="lock" title={`Day ${day} isn’t here yet`} body="It opens on the day. No rush." />
      </Screen>
    );
  }
  if (saved) {
    return (
      <Screen back={() => router.replace('/today')} footer={<Button title="Done" onPress={() => router.replace('/today')} />}>
        <Summary c={saved} prev={prev} celebrate={!params.view} />
      </Screen>
    );
  }

  const milestonePhotos = s.photos.filter((p) => p.milestoneDay === day || (p.takenOn === today && day === 0));
  const photosOn = s.profile?.photoMode && s.profile.photoMode !== 'none';
  const hit = reflection.trim() ? checkText(reflection) : null;
  const num = (k: string) => {
    const v = parseFloat(metrics[k] ?? '');
    return Number.isFinite(v) && v > 0 ? v : undefined;
  };

  return (
    <Screen
      back
      footer={
        <Button
          title="Save check-in"
          onPress={() => {
            const c = save({
              day,
              selfRatings: ratings,
              metrics: { weightKg: num('weightKg'), waistCm: num('waistCm'), pushups: num('pushups'), sleepHours: num('sleepHours') },
              reflection: reflection.trim(),
              photoIds: milestonePhotos.map((p) => p.id),
            });
            setSaved(c);
          }}
        />
      }
    >
      <View style={{ gap: space.md, marginTop: space.sm }}>
        <Label style={{ color: colors.gold }}>Day {day} check-in</Label>
        <Title>{day === 0 ? 'How are things, honestly?' : 'How do things feel now?'}</Title>
        <Body>Rate how you feel — not how you look. There are no right answers and nothing is scored.</Body>
      </View>

      <View style={{ gap: space.xl, marginTop: space.xxl }}>
        {RATINGS.map((r) => (
          <View key={r.key} style={{ gap: space.sm }}>
            <Strong>{r.label}</Strong>
            <Stepper value={ratings[r.key]} onChange={(n) => setRatings({ ...ratings, [r.key]: n })} labels={[r.low, r.high]} />
          </View>
        ))}
      </View>

      <Section label="Reflection">
        <Body style={{ fontSize: 14 }}>{PROMPTS[day]}</Body>
        <Field value={reflection} onChangeText={setReflection} multiline placeholder="A sentence or two" style={{ height: 110, paddingTop: 16, textAlignVertical: 'top' }} maxLength={600} />
        {hit ? <SafetyNotice /> : null}
      </Section>

      <Section label="Measurements · optional">
        {!showMetrics ? (
          <Card onPress={() => setShowMetrics(true)}>
            <Row>
              <Icon name="plus" size={18} color={colors.gold} />
              <Body style={{ flex: 1 }}>Add measurements</Body>
            </Row>
            <Small style={{ marginTop: space.xs }}>
              {distress ? 'Totally optional. Many people find tracking actions more helpful than tracking numbers.' : 'Skip these if numbers don’t help you. Actions matter more than outcomes.'}
            </Small>
          </Card>
        ) : (
          <View style={{ gap: space.md }}>
            <Row gap={space.md}>
              <View style={{ flex: 1 }}>
                <Field label="Sleep (hrs/night)" keyboardType="decimal-pad" value={metrics.sleepHours ?? ''} onChangeText={(v) => setMetrics({ ...metrics, sleepHours: v })} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Push-ups (max)" keyboardType="number-pad" value={metrics.pushups ?? ''} onChangeText={(v) => setMetrics({ ...metrics, pushups: v })} />
              </View>
            </Row>
            <Row gap={space.md}>
              <View style={{ flex: 1 }}>
                <Field label="Weight (kg)" keyboardType="decimal-pad" value={metrics.weightKg ?? ''} onChangeText={(v) => setMetrics({ ...metrics, weightKg: v })} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Waist (cm)" keyboardType="decimal-pad" value={metrics.waistCm ?? ''} onChangeText={(v) => setMetrics({ ...metrics, waistCm: v })} />
              </View>
            </Row>
          </View>
        )}
      </Section>

      {photosOn ? (
        <Section label="Milestone photo · encouraged">
          {milestonePhotos.length ? (
            <Row>
              {milestonePhotos.map((p) => (
                <PhotoThumb key={p.id} photo={p} style={{ width: 72, height: 96 }} />
              ))}
              <Button title="Add another" variant="ghost" onPress={() => router.push(`/capture?milestone=${day}`)} />
            </Row>
          ) : (
            <Card onPress={() => router.push(`/capture?milestone=${day}`)}>
              <Row>
                <Icon name="camera" size={18} color={colors.gold} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Strong>Take your Day {day} photo</Strong>
                  <Small>Private. Becomes a point on your timeline.</Small>
                </View>
              </Row>
            </Card>
          )}
        </Section>
      ) : null}
    </Screen>
  );
}
