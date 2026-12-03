// Always reachable from the shield on every screen. Content is a data file
// (src/content/resources.json) so it can be localised.
import { Linking, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Body, Button, Card, Label, Row, Screen, Section, Small, Strong, Title } from '../components/ui';
import { resources } from '../content';
import { colors, space } from '../theme';

const iconFor = (url: string) => (url.startsWith('tel:') ? 'phone' : url.startsWith('sms:') ? 'message' : 'globe');

export default function Support() {
  return (
    <Screen back support={false}>
      <View style={{ gap: space.md, marginTop: space.sm }}>
        <Label style={{ color: colors.gold }}>Support</Label>
        <Title>You don’t have to figure it out alone</Title>
        <Body>Free, confidential people to talk to about how you feel — about your body, food, mood, or anything else.</Body>
      </View>

      <Card accent style={{ marginTop: space.xl, gap: space.sm }}>
        <Row>
          <Icon name="heart" size={18} color={colors.gold} />
          <Strong style={{ flex: 1 }}>In an emergency</Strong>
        </Row>
        <Body style={{ fontSize: 14 }}>{resources.emergency}</Body>
      </Card>

      <Section label="Talk to someone">
        {resources.resources.map((r) => (
          <Card key={r.name} style={{ gap: space.sm }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Strong style={{ flex: 1 }}>{r.name}</Strong>
              <Small>{r.region}</Small>
            </Row>
            <Body style={{ fontSize: 14 }}>{r.description}</Body>
            <Row gap={space.sm} style={{ flexWrap: 'wrap', marginTop: space.xs }}>
              {r.actions.map((a) => (
                <Button key={a.url} title={a.label} variant="secondary" icon={iconFor(a.url) as never} style={{ height: 42 }} onPress={() => void Linking.openURL(a.url)} />
              ))}
            </Row>
          </Card>
        ))}
      </Section>

      <Section label="Worth talking to someone if…">
        <Card style={{ gap: space.md }}>
          {resources.signs.map((t) => (
            <Row key={t} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold, marginTop: 9 }} />
              <Body style={{ flex: 1, fontSize: 14 }}>{t}</Body>
            </Row>
          ))}
        </Card>
      </Section>

      <Small style={{ marginTop: space.xl }}>{resources.disclaimer}</Small>
    </Screen>
  );
}
