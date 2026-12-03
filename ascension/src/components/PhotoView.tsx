import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { resolvePhotoUri } from '../lib/photos';
import type { Photo } from '../store/types';
import { colors, radius } from '../theme';
import { Icon } from './Icon';

/** Resolves a local path or a short-lived signed URL, then renders. */
export function usePhotoUri(photo: Photo | undefined) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUri(null);
    if (photo) void resolvePhotoUri(photo).then((u) => alive && setUri(u));
    return () => {
      alive = false;
    };
  }, [photo]);
  return uri;
}

export function PhotoThumb({ photo, style }: { photo: Photo; style?: StyleProp<ViewStyle> }) {
  const uri = usePhotoUri(photo);
  return (
    <View style={[s.thumb, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      ) : photo.storage === 'cloud' ? (
        <ActivityIndicator color={colors.gold} />
      ) : (
        <Icon name="camera" size={18} color={colors.faint} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  thumb: { backgroundColor: colors.surfaceHi, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
