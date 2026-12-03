import { StyleSheet, View } from 'react-native';

import { DISCLAIMER_POINTS } from '../content/copy';
import { colors, space } from '../theme';
import { Icon } from './Icon';
import { Body, Card, Row } from './ui';

export function Mark({ size = 56 }: { size?: number }) {
  return (
    <View style={[s.mark, { width: size, height: size, borderRadius: size / 2 }]}>
      <Icon name="mountain" size={size * 0.48} color={colors.goldHi} strokeWidth={1.3} />
    </View>
  );
}

export function DisclaimerBody() {
  return (
    <Card style={{ gap: space.lg }}>
      {DISCLAIMER_POINTS.map((p) => (
        <Row key={p} style={{ alignItems: 'flex-start' }}>
          <View style={{ paddingTop: 3 }}>
            <Icon name="info" size={16} color={colors.gold} />
          </View>
          <Body style={{ flex: 1, fontSize: 14 }}>{p}</Body>
        </Row>
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  mark: { borderWidth: 1, borderColor: colors.goldLine, backgroundColor: colors.goldWash, alignItems: 'center', justifyContent: 'center' },
});
