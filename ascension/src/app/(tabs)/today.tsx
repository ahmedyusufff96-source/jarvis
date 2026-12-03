import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Icon } from '../../components/Icon';
import { TaskRow } from '../../components/TaskRow';
import { Body, Button, Card, Em, Label, Pill, Ring, Row, Screen, Section, Small, Strong, Title } from '../../components/ui';
import { ruleset } from '../../content';
import { addDays, formatLong } from '../../engine/dates';
import { dayCompletion, isPhotoDay, MILESTONE_DAYS, nextMilestone, phaseForDay } from '../../engine/schedule';
import { streakMessage } from '../../engine/streaks';
import { effectiveToday, programDay, recordsOf, streakOf, tasksOn } from '../../store/derived';
import { useApp } from '../../store';
import { colors, space } from '../../theme';

function greeting(name: string) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}

export default function Today() {
  const s = useApp();
  const toggle = useApp((x) => x.toggleTask);
  const today = effectiveToday(s);
  const day = programDay(s, today);
  const { tasks, yTasks, streak, completion, yCompletion } = useMemo(() => {
    const records = recordsOf(s);
    const tasks = tasksOn(s, today);
    const yTasks = day > 0 ? tasksOn(s, addDays(today, -1)) : [];
    return {
      tasks,
      yTasks,
      streak: streakOf(s, today),
      completion: dayCompletion(tasks, records),
      yCompletion: dayCompletion(yTasks, records),
    };
  }, [s, today, day]);

  if (!s.plan || !s.profile?.startDate) return null;
  const finished = day > s.plan.arc_length_days;
  const phase = phaseForDay(ruleset, Math.min(Math.max(day, 0), 90));
  const nextM = nextMilestone(day);
  const dueCheckin = (MILESTONE_DAYS as readonly number[]).filter((m) => m <= day && !s.checkins[m as 0]).pop();
  const photoToday = s.profile.photoMode && s.profile.photoMode !== 'none' && isPhotoDay(day) && !s.photos.some((p) => p.takenOn === today);
  const lastDeficit = s.deficitChecks[s.deficitChecks.length - 1];
  const deficitDue = s.targets?.input.direction === 'lose' && (!lastDeficit || lastDeficit.date <= addDays(today, -7));

  return (
    <Screen
      header={
        <View>
          <Label>{formatLong(today)}</Label>
        </View>
      }
    >
      <Animated.View entering={FadeInDown.duration(500)} style={{ gap: space.xs, marginTop: space.sm }}>
        <Title>{greeting(s.profile.displayName)}</Title>
        <Row gap={space.sm}>
          <Body>
            {finished ? 'Program complete' : `Day ${day} of ${s.plan.arc_length_days}`} · <Em>{phase.title}</Em>
          </Body>
        </Row>
      </Animated.View>

      {/* Hero: today's ring + streak */}
      <Animated.View entering={FadeInDown.delay(80).duration(500)}>
        <Card style={{ marginTop: space.xl, padding: space.xl }}>
          <Row gap={space.xl}>
            <Ring value={completion.ratio} size={104}>
              <Title style={{ fontSize: 30, lineHeight: 34 }}>
                {completion.done}
                <Body style={{ fontSize: 16 }}>/{completion.total}</Body>
              </Title>
              <Small>today</Small>
            </Ring>
            <View style={{ flex: 1, gap: space.sm }}>
              <Strong>{completion.counts ? 'Today counts.' : completion.done ? 'Good start.' : 'Ready when you are.'}</Strong>
              <Small style={{ color: colors.textDim }}>{completion.counts ? 'Anything more is a bonus.' : streakMessage(streak)}</Small>
            </View>
          </Row>
          <View style={{ flexDirection: 'row', marginTop: space.xl, paddingTop: space.lg, borderTopWidth: 0.5, borderColor: colors.border }}>
            {[
              { icon: 'flame', value: streak.current, label: 'day streak', tint: colors.gold },
              { icon: 'snow', value: streak.freezesRemaining, label: 'freezes', tint: colors.textDim },
              { icon: 'check', value: streak.showUpDays, label: 'days shown up', tint: colors.textDim },
            ].map((x) => (
              <View key={x.label} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Row gap={6}>
                  <Icon name={x.icon} size={15} color={x.tint} />
                  <Strong style={{ fontSize: 20 }}>{x.value}</Strong>
                </Row>
                <Small>{x.label}</Small>
              </View>
            ))}
          </View>
        </Card>
      </Animated.View>

      {dueCheckin !== undefined ? (
        <Card accent style={{ marginTop: space.lg, gap: space.md }} onPress={() => router.push(`/checkin/${dueCheckin}`)}>
          <Row>
            <Icon name="flag" size={20} color={colors.gold} />
            <View style={{ flex: 1, gap: 2 }}>
              <Strong>Your Day {dueCheckin} check-in is ready</Strong>
              <Small>{dueCheckin === 0 ? 'Record your starting point — about five minutes.' : 'A few minutes to look back at how far you’ve come.'}</Small>
            </View>
            <Icon name="chevronRight" size={16} color={colors.gold} />
          </Row>
        </Card>
      ) : null}

      {streak.yesterdayAtRisk && yTasks.length ? (
        <Section label="Yesterday · still open until midnight">
          <Small>Missed a few? You can still tick off yesterday — no penalty.</Small>
          {yTasks.map((t) => (
            <TaskRow key={t.id} task={t} done={s.tasks[t.id]?.status === 'done'} onToggle={() => toggle(t)} />
          ))}
          {yCompletion.counts ? <Pill>Yesterday counts</Pill> : null}
        </Section>
      ) : null}

      {finished ? (
        <Card accent style={{ marginTop: space.xl, gap: space.md }}>
          <Title>You did the ninety.</Title>
          <Body>
            Your plan has ended, but the habits don’t have to. Keep the ones that earned a place, revisit modules any time, or start a fresh
            plan from Settings.
          </Body>
          <Button title="Retake the assessment" variant="secondary" onPress={() => router.push('/onboarding/assessment?mode=retake')} />
        </Card>
      ) : (
        <Section label="Today’s actions" right={<Small>{tasks.reduce((n, t) => n + t.est_minutes, 0)} min total</Small>}>
          {tasks.map((t, i) => (
            <Animated.View key={t.id} entering={FadeInDown.delay(120 + i * 50).duration(400)} layout={LinearTransition}>
              <TaskRow task={t} done={s.tasks[t.id]?.status === 'done'} onToggle={() => toggle(t)} />
            </Animated.View>
          ))}
          <Small style={{ textAlign: 'center', marginTop: space.xs }}>
            {completion.counts ? 'Done enough for today. Rest is part of the plan.' : 'Around 60% counts as showing up. Tap an action to read why it’s here.'}
          </Small>
        </Section>
      )}

      {photoToday ? (
        <Card style={{ marginTop: space.xl }} onPress={() => router.push('/capture')}>
          <Row>
            <Icon name="camera" size={20} color={colors.gold} />
            <View style={{ flex: 1, gap: 2 }}>
              <Strong>Photo day (optional)</Strong>
              <Small>Same spot, same light. Private to you.</Small>
            </View>
            <Icon name="chevronRight" size={16} color={colors.faint} />
          </Row>
        </Card>
      ) : null}

      {deficitDue ? (
        <Card style={{ marginTop: space.lg }} onPress={() => router.push('/targets?check=1')}>
          <Row>
            <Icon name="heart" size={20} color={colors.gold} />
            <View style={{ flex: 1, gap: 2 }}>
              <Strong>Weekly energy check-in</Strong>
              <Small>Four quick questions while you’re eating in a deficit.</Small>
            </View>
            <Icon name="chevronRight" size={16} color={colors.faint} />
          </Row>
        </Card>
      ) : null}

      {nextM !== null && !finished ? (
        <Section label="Next milestone">
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ gap: 2 }}>
                <Strong>Day {nextM} check-in</Strong>
                <Small>{nextM - day === 1 ? 'Tomorrow' : `In ${nextM - day} days`} · {phaseForDay(ruleset, nextM).title} phase</Small>
              </View>
              <Ring value={Math.max(0, day - (nextM === 30 ? 0 : nextM - 30)) / 30} size={44} stroke={3} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <Section label="Phase">
        <Card style={{ gap: space.sm }}>
          <Strong>{phase.title}</Strong>
          <Body style={{ fontSize: 14 }}>{phase.intent}</Body>
        </Card>
      </Section>
    </Screen>
  );
}
