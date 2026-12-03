import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '../../components/Icon';
import { Body, Card, Label, ProgressBar, Row, Screen, Section, Small, Strong, Title } from '../../components/ui';
import { ACHIEVEMENTS, progressFor } from '../../engine/achievements';
import { formatShort } from '../../engine/dates';
import { factsOf } from '../../store/derived';
import { useApp } from '../../store';
import { colors, radius, space } from '../../theme';

export default function Record() {
  const s = useApp();
  const facts = useMemo(() => factsOf(s), [s]);
  const earned = ACHIEVEMENTS.filter((a) => s.achievements[a.key]).sort((a, b) => s.achievements[b.key].earnedAt.localeCompare(s.achievements[a.key].earnedAt));
  const upcoming = ACHIEVEMENTS.filter((a) => !s.achievements[a.key])
    .map((a) => ({ a, p: progressFor(a.criteria, facts) }))
    .sort((x, y) => y.p.value / y.p.target - x.p.value / x.p.target);

  return (
    <Screen header={<Label>Ascension Record</Label>}>
      <Title style={{ marginTop: space.sm }}>Your record</Title>
      <Body style={{ marginTop: space.xs }}>
        Earned through real days and real check-ins — {earned.length} of {ACHIEVEMENTS.length} so far.
      </Body>
      <ProgressBar value={earned.length / ACHIEVEMENTS.length} style={{ marginTop: space.lg }} />

      {earned.length ? (
        <Section label="Earned">
          <View style={st.grid}>
            {earned.map((a, i) => {
              const e = s.achievements[a.key];
              return (
                <Animated.View key={a.key} entering={FadeInDown.delay(i * 40).duration(400)} style={st.cell}>
                  <Card accent style={st.card}>
                    <View style={st.medal}>
                      <Icon name={a.icon} size={22} color={colors.goldHi} strokeWidth={1.5} />
                    </View>
                    <Strong style={{ textAlign: 'center' }}>{a.title}</Strong>
                    <Small style={{ textAlign: 'center' }}>{e.metadata.trigger}</Small>
                    <Small style={{ textAlign: 'center', color: colors.gold }}>{formatShort(e.earnedAt.slice(0, 10))}</Small>
                  </Card>
                </Animated.View>
              );
            })}
          </View>
        </Section>
      ) : (
        <Card style={{ marginTop: space.xl }}>
          <Body>Your first entry arrives with your first ticked action. No rush.</Body>
        </Card>
      )}

      <Section label="Ahead">
        {upcoming.map(({ a, p }) => (
          <Card key={a.key} style={{ gap: space.sm }}>
            <Row>
              <View style={[st.medal, st.locked]}>
                <Icon name={a.icon} size={18} color={colors.muted} strokeWidth={1.5} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{a.title}</Strong>
                <Small>{a.description}</Small>
              </View>
              {p.target > 1 ? (
                <Small>
                  {Math.min(p.value, p.target)}/{p.target}
                </Small>
              ) : null}
            </Row>
            {p.target > 1 ? <ProgressBar value={p.value / p.target} height={3} /> : null}
          </Card>
        ))}
      </Section>
      <Small style={{ marginTop: space.xl, textAlign: 'center' }}>Private to you. No leaderboards, no comparisons.</Small>
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { width: '47.5%' },
  card: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, minHeight: 190 },
  medal: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.goldLine, backgroundColor: colors.goldWash, alignItems: 'center', justifyContent: 'center' },
  locked: { width: 40, height: 40, borderRadius: radius.pill, borderColor: colors.border, backgroundColor: colors.bgRaised },
});
