// Progress photos. Two storage modes chosen at consent time:
//  - local: copied into the app's private document directory; never uploaded.
//  - cloud: uploaded to the PRIVATE `progress-photos` bucket at
//    `<user_id>/<file>`; read back only through short-lived signed URLs.
// No public URL is ever created or stored. Photos are never analysed.

import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { Photo, PhotoMode } from '../store/types';
import { PHOTO_BUCKET, SIGNED_URL_TTL_SECONDS, supabase } from './supabase';

export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [3, 4],
    quality: Platform.OS === 'web' ? 0.5 : 0.8,
    exif: false, // strip location and device metadata
  };
  if (source === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is off. You can turn it on in your phone’s Settings.');
    const res = await ImagePicker.launchCameraAsync({ ...opts, cameraType: ImagePicker.CameraType.front });
    return res.canceled ? null : res.assets[0].uri;
  }
  const res = await ImagePicker.launchImageLibraryAsync(opts);
  return res.canceled ? null : res.assets[0].uri;
}

function photoDir(): Directory {
  const dir = new Directory(Paths.document, 'progress-photos');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

async function toDataUri(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const blob = await (await fetch(uri)).blob();
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export async function storePhoto(
  uri: string,
  mode: PhotoMode,
  userId: string | null,
): Promise<{ storage: Photo['storage']; path: string; fellBackToLocal: boolean }> {
  const name = `${Crypto.randomUUID()}.jpg`;
  if (mode === 'cloud' && supabase && userId) {
    const body = await (await fetch(uri)).arrayBuffer();
    const path = `${userId}/${name}`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return { storage: 'cloud', path, fellBackToLocal: false };
  }
  const fellBackToLocal = mode === 'cloud';
  if (Platform.OS === 'web') {
    // Web has no private file system; keep it in this browser's storage only.
    return { storage: 'local', path: await toDataUri(uri), fellBackToLocal };
  }
  const dest = new File(photoDir(), name);
  await new File(uri).copy(dest);
  return { storage: 'local', path: dest.uri, fellBackToLocal };
}

const signed = new Map<string, { url: string; expires: number }>();

export async function resolvePhotoUri(p: Photo): Promise<string | null> {
  if (p.storage === 'local') return p.path;
  if (!supabase) return null;
  const hit = signed.get(p.path);
  if (hit && hit.expires > Date.now() + 10_000) return hit.url;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(p.path, SIGNED_URL_TTL_SECONDS);
  if (error || !data) return null;
  signed.set(p.path, { url: data.signedUrl, expires: Date.now() + SIGNED_URL_TTL_SECONDS * 1000 });
  return data.signedUrl;
}

export async function deletePhotoFile(p: Photo) {
  if (p.storage === 'cloud') {
    await supabase?.storage.from(PHOTO_BUCKET).remove([p.path]);
    signed.delete(p.path);
    return;
  }
  if (Platform.OS === 'web' || p.path.startsWith('data:')) return;
  try {
    const f = new File(p.path);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}

export function purgeLocalPhotos() {
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.document, 'progress-photos');
    if (dir.exists) dir.delete();
  } catch {
    // Nothing to purge.
  }
}

/** Base64 of a photo for export. */
export async function photoBase64(p: Photo): Promise<string | null> {
  try {
    if (p.storage === 'local') {
      if (p.path.startsWith('data:')) return p.path.split(',')[1] ?? null;
      return await new File(p.path).base64();
    }
    if (!supabase) return null;
    const { data } = await supabase.storage.from(PHOTO_BUCKET).download(p.path);
    if (!data) return null;
    return (await toDataUri(URL.createObjectURL(data))).split(',')[1] ?? null;
  } catch {
    return null;
  }
}
