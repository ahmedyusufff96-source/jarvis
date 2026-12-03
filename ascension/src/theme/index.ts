type FontVariant = 'lining-nums';
// "Quiet luxury": near-black, off-white, one warm metallic accent.
export const colors = {
  bg: '#0A0A0B',
  bgRaised: '#111113',
  surface: '#151517',
  surfaceHi: '#1C1C1F',
  border: '#26262A',
  borderHi: '#34343A',
  text: '#F3EFE7',
  textDim: '#B9B4AA',
  muted: '#7E7A73',
  faint: '#4A4843',
  gold: '#C9A96E',
  goldHi: '#E2C793',
  goldLo: '#8C7246',
  goldWash: 'rgba(201,169,110,0.10)',
  goldLine: 'rgba(201,169,110,0.28)',
  danger: '#C46A5A',
  dangerWash: 'rgba(196,106,90,0.12)',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 18, xl: 26, pill: 999 } as const;

export const fonts = {
  display: 'CormorantGaramond_500Medium',
  displayItalic: 'CormorantGaramond_500Medium_Italic',
  displayBold: 'CormorantGaramond_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const type = {
  hero: { fontFamily: fonts.display, fontVariant: ['lining-nums'] as FontVariant[], fontSize: 44, lineHeight: 48, letterSpacing: -0.5, color: colors.text },
  title: { fontFamily: fonts.display, fontVariant: ['lining-nums'] as FontVariant[], fontSize: 32, lineHeight: 36, letterSpacing: -0.3, color: colors.text },
  heading: { fontFamily: fonts.display, fontVariant: ['lining-nums'] as FontVariant[], fontSize: 24, lineHeight: 28, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.textDim },
  bodyStrong: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
    color: colors.muted,
  },
  number: { fontFamily: fonts.display, fontVariant: ['lining-nums'] as FontVariant[], fontSize: 56, lineHeight: 58, color: colors.text },
} as const;

export const categoryGlyph: Record<string, string> = {
  starting_point: 'compass',
  mindset: 'mind',
  facial: 'face',
  body: 'dumbbell',
  diet: 'leaf',
  skin_hair: 'drop',
  style: 'shirt',
};
