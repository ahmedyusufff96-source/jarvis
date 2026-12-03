// Pick any two dates and compare them with the draggable slider.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { CompareSlider } from '../components/CompareSlider';
import { Icon } from '../components/Icon';
import { PhotoThumb, usePhotoUri } from '../components/PhotoView';
import { Body, Button, Chip, Empty, Label, Row, Screen, Small, Title } from '../components/ui';
import { formatShort } from '../engine/dates';
import { deletePhotoFile } from '../lib/photos';
import { useApp, type Pose } from '../store';
import { colors, radius, space } from '../theme';

export default function Compare() {
  const params = useLocalSearchParams<{ pose?: Pose; a?: string }>();
  const photos = useApp((s) => s.photos);
  const removePhoto = useApp((s) => s.removePhoto);
  const [pose, setPose] = useState<Pose | 'all'>(params.pose ?? 'all');
  const list = photos.filter((p) => pose === 'all' || p.pose === pose).sort((a, b) => a.takenOn.localeCompare(b.takenOn) || a.createdAt.localeCompare(b.createdAt));
  const [sel, setSel] = useState<string[]>(() => {
    const first = list[0]?.id;
    const chosen = params.a && list.some((p) => p.id === params.a) ? params.a : list[list.length - 1]?.id;
    return [first, chosen].filter((x, i, arr): x is string => !!x && arr.indexOf(x) === i);
  });
  const [a, b] = sel.map((id) => photos.find((p) => p.id === id)).sort((x, y) => (x && y ? x.takenOn.localeCompare(y.takenOn) : 0));
  const ua = usePhotoUri(a);
  const ub = usePhotoUri(b);

  const toggle = (id: string) => setSel((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur.slice(-1), id]));

  const remove = (id: string) => {
    const go = async () => {
      const p = photos.find((x) => x.id === id);
      if (p) await deletePhotoFile(p);
      removePhoto(id);
      setSel((cur) => cur.filter((x) => x !== id));
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this photo permanently?')) void go();
    } else Alert.alert('Delete photo?', 'This permanently removes it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void go() }]);
  };

  if (photos.length < 2) {
    return (
      <Screen back>
        <Empty icon="camera" title="Two photos needed" body="Add another progress photo to compare." action={<Button title="Add photo" onPress={() => router.replace('/capture')} />} />
      </Screen>
    );
  }

  return (
    <Screen back header={<Label>Compare</Label>}>
      <Title style={{ marginTop: space.sm }}>Before & after</Title>
      <Body style={{ marginTop: space.xs }}>Tap two photos below, then drag the divider.</Body>
      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        {(['all', 'front', 'side', 'face'] as const).map((p) => (
          <Chip key={p} label={p === 'all' ? 'All' : p[0].toUpperCase() + p.slice(1)} selected={pose === p} onPress={() => setPose(p)} />
        ))}
      </Row>
      <View style={{ marginTop: space.lg }}>
        {a && b && ua && ub ? (
          <CompareSlider before={ua} after={ub} beforeLabel={formatShort(a.takenOn)} afterLabel={formatShort(b.takenOn)} />
        ) : (
          <View style={[st.placeholder]}>
            <Small>{sel.length < 2 ? 'Select two photos' : 'Loading…'}</Small>
          </View>
        )}
      </View>
      <View style={st.grid}>
        {list.map((p) => {
          const i = sel.indexOf(p.id);
          return (
            <Pressable key={p.id} onPress={() => toggle(p.id)} onLongPress={() => remove(p.id)} style={st.cell} accessibilityLabel={`${p.pose} photo, ${formatShort(p.takenOn)}`} accessibilityState={{ selected: i >= 0 }}>
              <PhotoThumb photo={p} style={[st.thumb, i >= 0 && { borderColor: colors.gold, borderWidth: 2 }]} />
              {i >= 0 ? (
                <View style={st.badge}>
                  <Icon name="check" size={12} color="#17130C" strokeWidth={2.6} />
                </View>
              ) : null}
              <Small style={{ textAlign: 'center' }}>{formatShort(p.takenOn)}</Small>
            </Pressable>
          );
        })}
      </View>
      <Small style={{ marginTop: space.lg, textAlign: 'center' }}>Long-press a photo to delete it.</Small>
    </Screen>
  );
}

const st = StyleSheet.create({
  placeholder: { aspectRatio: 3 / 4, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xl },
  cell: { width: '30%', gap: 6 },
  thumb: { width: '100%', aspectRatio: 3 / 4 },
  badge: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
