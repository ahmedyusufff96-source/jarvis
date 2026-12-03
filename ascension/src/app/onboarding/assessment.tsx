// One-concept-per-card assessment deck, driven entirely by ruleset.json.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { SafetyNotice } from '../../components/SafetyNotice';
import { Body, Button, Choice, Field, Label, ProgressBar, Row, Screen, Small, Title } from '../../components/ui';
import { ruleset } from '../../content';
import { checkText } from '../../engine/safety';
import { useApp } from '../../store';
import { colors, space } from '../../theme';

const NOTE_KEY = 'note';

export default function Assessment() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const retake = mode === 'retake';
  const answers = useApp((s) => s.answers);
  const setAnswer = useApp((s) => s.setAnswer);
  const questions = ruleset.questions;
  const total = questions.length + 1; // + free-text card
  const [i, setI] = useState(0);
  const [note, setNote] = useState(typeof answers[NOTE_KEY] === 'string' ? (answers[NOTE_KEY] as string) : '');
  const hit = useMemo(() => (note.trim() ? checkText(note) : null), [note]);

  const q = questions[i];
  const isNote = i === questions.length;
  const value = q ? answers[q.key] : undefined;
  const multi = q?.type === 'multi';
  const selected = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v);

  const next = () => {
    if (i < total - 1) setI(i + 1);
    else finish();
  };
  const back = () => (i > 0 ? setI(i - 1) : router.back());

  const finish = () => {
    setAnswer(NOTE_KEY, hit ? undefined : note.trim() || undefined);
    router.replace(retake ? '/onboarding/building?mode=retake' : '/onboarding/building');
  };

  const pick = (v: string) => {
    if (!q) return;
    if (multi) {
      const cur = Array.isArray(value) ? value : [];
      setAnswer(q.key, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
    } else {
      setAnswer(q.key, v);
      setTimeout(() => setI((n) => Math.min(n + 1, total - 1)), 220);
    }
  };

  const showSkip = isNote ? !note.trim() : !!q?.skippable && (multi ? !(Array.isArray(value) && value.length) : value === undefined);
  const canContinue = isNote ? !hit : multi || q?.skippable || value !== undefined;

  return (
    <Screen
      back={back}
      header={
        <View style={{ flex: 1, gap: 6, paddingRight: space.md }}>
          <ProgressBar value={(i + 1) / total} />
          <Small>
            {i + 1} of {total}
          </Small>
        </View>
      }
      footer={
        <Row gap={space.sm}>
          {showSkip ? (
            <Button title="Skip" variant="ghost" style={{ flex: 1 }} onPress={next} />
          ) : null}
          <Button title={isNote ? 'Build my plan' : 'Continue'} style={{ flex: 2 }} disabled={!canContinue} onPress={next} />
        </Row>
      }
    >
      <Animated.View key={i} entering={FadeInRight.duration(280)} exiting={FadeOutLeft.duration(160)} style={{ gap: space.xl, marginTop: space.lg }}>
        {isNote ? (
          <>
            <View style={{ gap: space.md }}>
              <Label>Last one · optional</Label>
              <Title>Anything else you’d like to work on?</Title>
              <Body>In your own words. It’s saved privately with your answers.</Body>
            </View>
            <Field
              value={note}
              onChangeText={setNote}
              placeholder="e.g. look less tired, feel better in photos"
              multiline
              style={{ height: 110, paddingTop: 16, textAlignVertical: 'top' }}
              maxLength={240}
            />
            {hit ? <SafetyNotice /> : null}
          </>
        ) : (
          <>
            <View style={{ gap: space.md }}>
              <Title>{q.prompt}</Title>
              <Row style={{ alignItems: 'flex-start' }} gap={space.sm}>
                <Small style={{ color: colors.gold }}>Why we ask</Small>
                <Small style={{ flex: 1 }}>{q.why}</Small>
              </Row>
            </View>
            <View style={{ gap: space.sm }}>
              {multi ? <Small>Choose any that apply.</Small> : null}
              {q.choices.map((c) => (
                <Choice key={c.value} label={c.label} selected={selected(c.value)} multi={multi} onPress={() => pick(c.value)} />
              ))}
            </View>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}
