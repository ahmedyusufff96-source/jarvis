// Plan map: 4 phases → modules → daily actions. Library search is
// safety-filtered: excluded topics get a support note, never content.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '../../components/Icon';
import { SafetyNotice } from '../../components/SafetyNotice';
import { Body, Card, Chip, Label, Row, Screen, Section, Small, Strong, Title } from '../../components/ui';
import { categoryTitle, getModule, library, ruleset } from '../../content';
import { checkText } from '../../engine/safety';
import { phaseForDay } from '../../engine/schedule';
import type { Module, PhaseKey } from '../../engine/types';
import { effectiveToday, programDay } from '../../store/derived';
import { useApp } from '../../store';
import { categoryGlyph, colors, fonts, radius, space } from '../../theme';

function ModuleCard({ m, reason, read, inPlan = true }: { m: Module; reason?: string; read: boolean; inPlan?: boolean }) {
  return (
    <Card onPress={() => router.push(`/module/${m.slug}`)} style={{ gap: space.sm }} accessibilityLabel={m.title}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Icon name={categoryGlyph[m.category]} size={13} color={colors.gold} />
          <Small style={{ color: colors.gold }}>{categoryTitle(m.category)}</Small>
          <Small>· {m.minutes} min read</Small>
        </Row>
        {read ? <Icon name="check" size={16} color={colors.gold} /> : !inPlan ? <Small numberOfLines={1}>Optional</Small> : null}
      </Row>
      <Strong>{m.title}</Strong>
      <Body style={{ fontSize: 14 }} numberOfLines={2}>
        {reason ?? m.summary}
      </Body>
    </Card>
  );
}

export default function PlanScreen() {
  const s = useApp();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'plan' | 'library'>('plan');
  const day = programDay(s, effectiveToday(s));
  const current = phaseForDay(ruleset, Math.max(0, Math.min(day, 90))).key;
  const [openPhase, setOpenPhase] = useState<PhaseKey>(current);

  const hit = query.trim().length > 2 ? checkText(query) : null;
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || hit) return [];
    return library.modules.filter((m) =>
      [m.title, m.summary, categoryTitle(m.category), ...m.tags, ...m.body.map((b) => `${b.h ?? ''} ${b.p ?? ''} ${(b.bullets ?? []).join(' ')}`)]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [query, hit]);

  if (!s.plan) return null;
  const inPlan = new Map(s.plan.modules.map((pm) => [pm.module_slug, pm]));
  const read = new Set(s.modulesRead);

  return (
    <Screen header={<Label>Your 90-day plan</Label>}>
      <Title style={{ marginTop: space.sm }}>The map</Title>
      <Body style={{ marginTop: space.xs }}>
        {s.plan.modules.length} modules chosen for you. Each says why it’s here.
      </Body>

      <View style={st.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search the library"
          placeholderTextColor={colors.faint}
          selectionColor={colors.gold}
          style={st.searchInput}
          returnKeyType="search"
          accessibilityLabel="Search the library"
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
            <Icon name="close" size={16} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {query.trim() ? (
        <View style={{ gap: space.md, marginTop: space.lg }}>
          {hit ? (
            <SafetyNotice />
          ) : results.length ? (
            results.map((m) => <ModuleCard key={m.slug} m={m} reason={inPlan.get(m.slug)?.recommended_reason} read={read.has(m.slug)} inPlan={inPlan.has(m.slug)} />)
          ) : (
            <Body style={{ textAlign: 'center', marginTop: space.lg }}>Nothing matches “{query}”.</Body>
          )}
        </View>
      ) : (
        <>
          <Row gap={space.sm} style={{ marginTop: space.lg }}>
            <Chip label="My plan" selected={view === 'plan'} onPress={() => setView('plan')} />
            <Chip label="Full library" selected={view === 'library'} onPress={() => setView('library')} />
            <Chip label="Targets" icon="target" onPress={() => router.push('/targets')} />
          </Row>

          {view === 'plan' ? (
            <>
              {/* Phase timeline */}
              <View style={st.timeline}>
                {ruleset.phases.map((ph) => {
                  const isOpen = ph.key === openPhase;
                  const isCurrent = ph.key === current;
                  const past = ph.end_day < day;
                  const width = ph.end_day - ph.start_day + 1;
                  return (
                    <Pressable
                      key={ph.key}
                      onPress={() => setOpenPhase(ph.key)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isOpen }}
                      style={{ flex: width, gap: 6 }}
                    >
                      <View style={[st.seg, (past || isCurrent) && { backgroundColor: colors.goldLo }, isOpen && { backgroundColor: colors.gold }]}>
                        {isCurrent ? (
                          <View style={[st.nowDot, { left: `${Math.min(100, Math.max(0, ((day - ph.start_day) / width) * 100))}%` }]} />
                        ) : null}
                      </View>
                      <Small style={[{ fontFamily: fonts.bodyMedium }, isOpen && { color: colors.text }]}>{ph.title}</Small>
                      <Small style={{ fontSize: 11 }}>
                        Day {ph.start_day}–{ph.end_day}
                      </Small>
                    </Pressable>
                  );
                })}
              </View>
              {ruleset.phases
                .filter((ph) => ph.key === openPhase)
                .map((ph) => {
                  const mods = s.plan!.modules.filter((pm) => pm.phase === ph.key);
                  return (
                    <Animated.View key={ph.key} entering={FadeIn.duration(250)}>
                      <Card accent={ph.key === current} style={{ marginTop: space.lg, gap: 4 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <Strong>{ph.title}</Strong>
                          {ph.key === current ? <Small style={{ color: colors.gold }}>You are here · Day {day}</Small> : null}
                        </Row>
                        <Body style={{ fontSize: 14 }}>{ph.intent}</Body>
                      </Card>
                      <View style={{ gap: space.md, marginTop: space.md }}>
                        {mods.map((pm) => {
                          const m = getModule(pm.module_slug);
                          return m ? <ModuleCard key={pm.module_slug} m={m} reason={pm.recommended_reason} read={read.has(m.slug)} /> : null;
                        })}
                      </View>
                    </Animated.View>
                  );
                })}
            </>
          ) : (
            library.categories.map((c) => (
              <Section key={c.key} label={c.title}>
                <Small style={{ marginTop: -6 }}>{c.blurb}</Small>
                {library.modules
                  .filter((m) => m.category === c.key)
                  .map((m) => (
                    <ModuleCard key={m.slug} m={m} reason={inPlan.get(m.slug)?.recommended_reason} read={read.has(m.slug)} inPlan={inPlan.has(m.slug)} />
                  ))}
              </Section>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xl,
    height: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 15, color: colors.text, height: 48 },
  timeline: { flexDirection: 'row', gap: 6, marginTop: space.xl },
  seg: { height: 6, borderRadius: 3, backgroundColor: colors.border, justifyContent: 'center' },
  nowDot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6, backgroundColor: colors.goldHi, borderWidth: 2, borderColor: colors.bg },
});
