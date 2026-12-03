import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '../../components/Icon';
import { Body, Button, Card, Empty, Heading, Label, Pill, Row, Screen, Section, Small, Strong, Title } from '../../components/ui';
import { categoryTitle, getModule, ruleset } from '../../content';
import { useApp } from '../../store';
import { categoryGlyph, colors, space } from '../../theme';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

export default function ModuleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const m = getModule(slug);
  const pm = useApp((s) => s.plan?.modules.find((x) => x.module_slug === slug));
  const read = useApp((s) => s.modulesRead.includes(slug));
  const markRead = useApp((s) => s.markModuleRead);

  if (!m) {
    return (
      <Screen back>
        <Empty icon="book" title="Module not found" body="It may have been removed from the content library." />
      </Screen>
    );
  }
  const phase = ruleset.phases.find((p) => p.key === m.phase)!;

  return (
    <Screen
      back
      footer={
        <Button
          title={read ? 'Read' : 'Mark as read'}
          icon={read ? 'check' : undefined}
          variant={read ? 'secondary' : 'primary'}
          disabled={read}
          onPress={() => markRead(m.slug)}
        />
      }
    >
      <Animated.View entering={FadeInDown.duration(450)} style={{ gap: space.md, marginTop: space.sm }}>
        <Row gap={6}>
          <Icon name={categoryGlyph[m.category]} size={14} color={colors.gold} />
          <Label style={{ color: colors.gold }}>{categoryTitle(m.category)}</Label>
        </Row>
        <Title>{m.title}</Title>
        <Row gap={space.sm}>
          <Pill tone="muted">{phase.title}</Pill>
          <Pill tone="muted">{m.difficulty}</Pill>
          <Pill tone="muted">{m.minutes} min</Pill>
        </Row>
        <Body style={{ fontSize: 16, lineHeight: 25, color: colors.text }}>{m.summary}</Body>
      </Animated.View>

      {pm ? (
        <Card accent style={{ marginTop: space.xl, gap: space.sm }}>
          <Label style={{ color: colors.gold }}>Why this is in your plan</Label>
          <Body style={{ color: colors.text }}>{pm.recommended_reason}</Body>
        </Card>
      ) : (
        <Card style={{ marginTop: space.xl }}>
          <Small>This module isn’t in your plan — it’s here to read if it’s useful.</Small>
        </Card>
      )}

      <View style={{ gap: space.xl, marginTop: space.xxl }}>
        {m.body.map((b, i) => (
          <View key={i} style={{ gap: space.sm }}>
            {b.h ? <Heading>{b.h}</Heading> : null}
            {b.p ? <Body style={{ fontSize: 16, lineHeight: 26 }}>{b.p}</Body> : null}
            {b.bullets ? (
              <View style={{ gap: space.sm }}>
                {b.bullets.map((t) => (
                  <Row key={t} style={{ alignItems: 'flex-start' }} gap={space.md}>
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold, marginTop: 10 }} />
                    <Body style={{ flex: 1, fontSize: 16, lineHeight: 25 }}>{t}</Body>
                  </Row>
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </View>

      <Section label="Actions from this module">
        {m.tasks.map((t) => (
          <Card key={t.key} style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Strong style={{ flex: 1 }}>{t.title}</Strong>
              <Small>{t.cadence === 'daily' ? 'Daily' : t.cadence === 'weekly' ? WEEKDAYS[t.weekday ?? 0] : 'Once'}</Small>
            </Row>
            <Body style={{ fontSize: 14 }}>{t.instructions}</Body>
            {t.carry ? <Small style={{ color: colors.gold }}>Keystone habit — stays in your plan after this phase.</Small> : null}
          </Card>
        ))}
      </Section>

      <Small style={{ marginTop: space.xxl }}>Source: {m.source}. General education, not medical advice.</Small>
    </Screen>
  );
}
