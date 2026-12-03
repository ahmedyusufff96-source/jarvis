// "Building your plan" → the reveal. Descriptive profile, never a score.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Mark } from '../../components/brand';
import { Icon } from '../../components/Icon';
import { Body, Button, Card, Em, Hero, Label, Row, Screen, Small, Strong, Title } from '../../components/ui';
import { categoryTitle, getModule, ruleset } from '../../content';
import { profileLines } from '../../engine/ruleset';
import { useApp } from '../../store';
import { categoryGlyph, colors, space } from '../../theme';

const STEPS = ['Reading your answers', 'Matching modules to where you are', 'Shaping four phases', 'Keeping every day short'];

export default function Building() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const retake = mode === 'retake';
  const buildPlan = useApp((s) => s.buildPlan);
  const regenerate = useApp((s) => s.regeneratePlan);
  const plan = useApp((s) => s.plan);
  const evaluation = useApp((s) => s.evaluation);
  const photoMode = useApp((s) => s.profile?.photoMode ?? null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (retake) regenerate();
    else buildPlan();
    const timers = STEPS.map((_, i) => setTimeout(() => setStep(i + 1), 650 * (i + 1)));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = step >= STEPS.length && plan && evaluation;

  if (!done) {
    return (
      <Screen support={false} scroll={false} contentStyle={{ justifyContent: 'center', gap: space.xxl }}>
        <Animated.View entering={FadeIn.duration(600)} style={{ alignItems: 'center', gap: space.lg }}>
          <Mark size={72} />
          <Title style={{ textAlign: 'center' }}>Building your plan</Title>
        </Animated.View>
        <View style={{ gap: space.md, alignSelf: 'center' }}>
          {STEPS.map((label, i) => (
            <Row key={label} style={{ opacity: step >= i ? 1 : 0.25 }}>
              <View style={{ width: 20, alignItems: 'center' }}>
                {step > i ? <Icon name="check" size={16} color={colors.gold} strokeWidth={2.2} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: step === i ? colors.gold : colors.faint }} />}
              </View>
              <Body style={{ color: step > i ? colors.text : colors.textDim }}>{label}</Body>
            </Row>
          ))}
        </View>
      </Screen>
    );
  }

  const lines = profileLines(ruleset, evaluation);
  const distress = evaluation.flags.includes('appearance_distress');
  const cats = new Set(plan.modules.map((m) => getModule(m.module_slug)?.category));
  const highlights = plan.modules.filter((m) => /Because you/.test(m.recommended_reason)).slice(0, 3);

  return (
    <Screen
      support
      footer={
        <Button
          title={retake ? 'See my updated plan' : 'Continue'}
          onPress={() => router.replace(retake ? '/plan' : photoMode === null ? '/onboarding/consent' : '/today')}
        />
      }
    >
      <Animated.View entering={FadeInDown.duration(600)} style={{ gap: space.md, marginTop: space.lg }}>
        <Label style={{ color: colors.gold }}>Your plan is ready</Label>
        <Hero>
          {plan.modules.length} modules,{'\n'}
          <Em>{plan.arc_length_days} days.</Em>
        </Hero>
        <Body>
          Across {cats.size} areas and four phases — Foundation, Build, Refine and Peak. Most days are 4–6 small actions.
        </Body>
      </Animated.View>

      {distress ? (
        <Animated.View entering={FadeInDown.delay(150).duration(500)} style={{ marginTop: space.xl }}>
          <Card accent style={{ gap: space.sm }}>
            <Strong>Thank you for being honest.</Strong>
            <Body style={{ fontSize: 14 }}>
              When appearance worries get in the way, it helps to talk to someone. We’ve kept weight-change content out of your plan and put
              how your days feel first. Support is always one tap away — the shield, top right.
            </Body>
            <Button title="Support & resources" variant="secondary" icon="heart" onPress={() => router.push('/support')} />
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(200).duration(600)} style={{ marginTop: space.xxl, gap: space.md }}>
        <Label>Your starting point</Label>
        <Small>Descriptive, private, and just for tailoring. There’s no score.</Small>
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {lines.map((l, i) => (
            <Row key={l.dimension} style={{ justifyContent: 'space-between', paddingVertical: space.md, borderTopWidth: i ? 0.5 : 0, borderColor: colors.border }}>
              <Body style={{ color: colors.muted }}>{l.label}</Body>
              <Strong>{l.description}</Strong>
            </Row>
          ))}
        </Card>
      </Animated.View>

      {highlights.length ? (
        <Animated.View entering={FadeInDown.delay(320).duration(600)} style={{ marginTop: space.xxl, gap: space.md }}>
          <Label>Tailored to what you said</Label>
          {highlights.map((h) => {
            const m = getModule(h.module_slug)!;
            return (
              <Card key={h.module_slug} style={{ gap: space.sm }}>
                <Row gap={space.sm}>
                  <Icon name={categoryGlyph[m.category]} size={14} color={colors.gold} />
                  <Small style={{ color: colors.gold }}>{categoryTitle(m.category)}</Small>
                </Row>
                <Strong>{m.title}</Strong>
                <Body style={{ fontSize: 14 }}>{h.recommended_reason}</Body>
              </Card>
            );
          })}
        </Animated.View>
      ) : null}
    </Screen>
  );
}
