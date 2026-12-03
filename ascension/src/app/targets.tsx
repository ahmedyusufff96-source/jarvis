// Safe-range nutrition targets. Every number goes through engine/nutrition,
// which enforces the calorie floor, the deficit cap, protein range and the
// underweight block. Also hosts the weekly deficit wellbeing check-in.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '../components/Icon';
import { Body, Button, Card, Chip, Choice, Field, Hero, Label, Row, Screen, Section, Small, Strong, Title } from '../components/ui';
import { ageOn, todayISO } from '../engine/dates';
import { ACTIVITY_FACTORS, computeTargets, DEFICIT_CHECK_QUESTIONS, RATES, type Activity, type Direction } from '../engine/nutrition';
import { useApp } from '../store';
import { colors, space } from '../theme';

function DeficitCheck({ onDone }: { onDone: (any: boolean) => void }) {
  const save = useApp((s) => s.saveDeficitCheck);
  const [a, setA] = useState<Record<string, boolean>>({});
  const anyYes = Object.values(a).some(Boolean);
  const [submitted, setSubmitted] = useState(false);
  if (submitted) {
    return anyYes ? (
      <Card accent style={{ gap: space.md }}>
        <Strong>Let’s ease off.</Strong>
        <Body style={{ fontSize: 14 }}>
          Those can be signs your body needs more fuel. We suggest switching to maintenance for now, and talking to a doctor or registered
          dietitian — especially if it’s persisted for a while.
        </Body>
        <Button title="Switch to maintenance" variant="secondary" onPress={() => onDone(true)} />
        <Button title="Support & resources" variant="ghost" onPress={() => router.push('/support')} />
      </Card>
    ) : (
      <Card style={{ gap: space.sm }}>
        <Strong>Thanks — sounds like you’re doing well.</Strong>
        <Small>We’ll ask again in a week.</Small>
      </Card>
    );
  }
  return (
    <Card style={{ gap: space.md }}>
      <Strong>Weekly energy check-in</Strong>
      <Small>Over the past week, have you been…</Small>
      {DEFICIT_CHECK_QUESTIONS.map((q) => (
        <Choice key={q.key} multi label={q.label} selected={!!a[q.key]} onPress={() => setA({ ...a, [q.key]: !a[q.key] })} />
      ))}
      <Button
        title={anyYes ? 'Submit' : 'None of these'}
        onPress={() => {
          save(a);
          setSubmitted(true);
          if (!anyYes) onDone(false);
        }}
      />
    </Card>
  );
}

export default function Targets() {
  const params = useLocalSearchParams<{ check?: string }>();
  const s = useApp();
  const saveTargets = useApp((x) => x.saveTargets);
  const saved = s.targets?.input;
  const age = s.profile?.dob ? ageOn(s.profile.dob, todayISO()) : 30;
  const [weight, setWeight] = useState(saved ? String(saved.weightKg) : '');
  const [height, setHeight] = useState(saved ? String(saved.heightCm) : '');
  const [goal, setGoal] = useState(saved?.goalWeightKg ? String(saved.goalWeightKg) : '');
  const [activity, setActivity] = useState<Activity>(saved?.activity ?? 'light');
  const [direction, setDirection] = useState<Direction>(saved?.direction ?? 'maintain');
  const [rate, setRate] = useState<number>(saved?.ratePerWeekLb ?? 0.5);
  const distress = s.evaluation?.flags.includes('appearance_distress');

  const input = useMemo(() => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    const g = parseFloat(goal);
    return {
      weightKg: w,
      heightCm: h,
      age,
      activity,
      direction,
      ratePerWeekLb: direction === 'maintain' ? 0 : rate,
      goalWeightKg: direction !== 'maintain' && Number.isFinite(g) ? g : undefined,
    };
  }, [weight, height, goal, activity, direction, rate, age]);
  const result = input ? computeTargets(input) : null;

  return (
    <Screen back header={<Label>Nutrition targets</Label>}>
      {params.check ? (
        <View style={{ marginTop: space.sm, marginBottom: space.xl }}>
          <DeficitCheck
            onDone={(ease) => {
              if (ease && s.targets) {
                setDirection('maintain');
                const r = computeTargets({ ...s.targets.input, direction: 'maintain', ratePerWeekLb: 0, goalWeightKg: undefined });
                saveTargets({ input: { ...s.targets.input, direction: 'maintain', ratePerWeekLb: 0, goalWeightKg: undefined }, result: r });
              }
            }}
          />
        </View>
      ) : null}

      <Title style={{ marginTop: space.sm }}>Rough, safe-range targets</Title>
      <Body style={{ marginTop: space.xs }}>
        Estimates with built-in floors — not prescriptions. A doctor or registered dietitian can give you individual numbers.
      </Body>

      <Row gap={space.md} style={{ marginTop: space.xl }}>
        <View style={{ flex: 1 }}>
          <Field label="Weight (kg)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} placeholder="78" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Height (cm)" keyboardType="decimal-pad" value={height} onChangeText={setHeight} placeholder="178" />
        </View>
      </Row>

      <Section label="Activity">
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {(Object.keys(ACTIVITY_FACTORS) as Activity[]).map((k) => (
            <Chip key={k} label={ACTIVITY_FACTORS[k].label} selected={activity === k} onPress={() => setActivity(k)} />
          ))}
        </Row>
      </Section>

      <Section label="Goal">
        <Row gap={space.sm}>
          <Chip label="Maintain" selected={direction === 'maintain'} onPress={() => setDirection('maintain')} />
          {!distress ? (
            <>
              <Chip
                label="Lose slowly"
                selected={direction === 'lose'}
                onPress={() => {
                  setDirection('lose');
                  setRate(RATES.lose[0]);
                }}
              />
              <Chip
                label="Gain slowly"
                selected={direction === 'gain'}
                onPress={() => {
                  setDirection('gain');
                  setRate(RATES.gain[0]);
                }}
              />
            </>
          ) : null}
        </Row>
        {distress ? <Small>Weight-change goals are switched off for your plan. Maintenance plus habits is a great place to be.</Small> : null}
        {direction !== 'maintain' ? (
          <View style={{ gap: space.md }}>
            <Row gap={space.sm}>
              {RATES[direction].map((r) => (
                <Chip key={r} label={`${r} lb / week`} selected={rate === r} onPress={() => setRate(r)} />
              ))}
            </Row>
            <Field label="Goal weight (kg, optional)" keyboardType="decimal-pad" value={goal} onChangeText={setGoal} />
          </View>
        ) : null}
      </Section>

      {result ? (
        <Animated.View entering={FadeIn.duration(250)} style={{ marginTop: space.xxl }}>
          {result.ok ? (
            <Card accent style={{ gap: space.lg }}>
              <View style={{ gap: 2 }}>
                <Label>Daily energy</Label>
                <Row style={{ alignItems: 'flex-end' }} gap={space.sm}>
                  <Hero>{result.targetKcal.toLocaleString()}</Hero>
                  <Body style={{ marginBottom: 8 }}>kcal</Body>
                </Row>
                {direction !== 'maintain' ? (
                  <Small>
                    Maintenance ≈ {result.maintenanceKcal.toLocaleString()} kcal · {direction === 'lose' ? '−' : '+'}
                    {result.dailyChangeKcal} kcal/day ≈ {result.ratePerWeekLb} lb/week
                    {result.weeksToGoal ? ` · about ${result.weeksToGoal} weeks to goal` : ''}
                  </Small>
                ) : null}
              </View>
              <View style={{ gap: 2 }}>
                <Label>Protein</Label>
                <Title>
                  {result.proteinG[0]}–{result.proteinG[1]} g
                </Title>
              </View>
              <View style={{ gap: space.sm }}>
                {result.notes.map((n) => (
                  <Row key={n} style={{ alignItems: 'flex-start' }}>
                    <View style={{ paddingTop: 3 }}>
                      <Icon name="info" size={14} color={colors.gold} />
                    </View>
                    <Small style={{ flex: 1, color: colors.textDim }}>{n}</Small>
                  </Row>
                ))}
              </View>
              <Button
                title={s.targets ? 'Update my targets' : 'Save targets'}
                onPress={() => {
                  saveTargets({ input: input!, result });
                  router.back();
                }}
              />
            </Card>
          ) : (
            <Card style={{ gap: space.md, borderColor: colors.goldLine }}>
              <Row>
                <Icon name="shield" size={18} color={colors.gold} />
                <Strong style={{ flex: 1 }}>We can’t set that one</Strong>
              </Row>
              <Body style={{ fontSize: 14 }}>{result.blocked}</Body>
              <Button title="Support & resources" variant="secondary" onPress={() => router.push('/support')} />
            </Card>
          )}
        </Animated.View>
      ) : null}

      {s.targets ? (
        <Button title="Clear saved targets" variant="ghost" style={{ marginTop: space.lg }} onPress={() => saveTargets(null)} />
      ) : null}
    </Screen>
  );
}
