import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../theme';

// Hand-drawn 24px line icons, 1.6 stroke. No icon dependency.
const P: Record<string, (c: string) => React.ReactNode> = {
  shield: (c) => <Path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" stroke={c} />,
  heart: (c) => <Path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" stroke={c} />,
  today: (c) => (
    <>
      <Circle cx="12" cy="12" r="4" stroke={c} />
      <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke={c} />
    </>
  ),
  map: (c) => <Path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" stroke={c} />,
  progress: (c) => (
    <>
      <Rect x="3" y="5" width="18" height="14" rx="2" stroke={c} />
      <Path d="M12 5v14" stroke={c} />
      <Path d="M3 15l4-3 3 2M14 14l3-3 4 3" stroke={c} />
    </>
  ),
  record: (c) => (
    <>
      <Circle cx="12" cy="9" r="5" stroke={c} />
      <Path d="M8.5 13l-1.5 8 5-2.5 5 2.5-1.5-8" stroke={c} />
    </>
  ),
  user: (c) => (
    <>
      <Circle cx="12" cy="8" r="4" stroke={c} />
      <Path d="M4 21c1-4 4-6 8-6s7 2 8 6" stroke={c} />
    </>
  ),
  check: (c) => <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={c} />,
  chevronRight: (c) => <Path d="M9 5l7 7-7 7" stroke={c} />,
  chevronLeft: (c) => <Path d="M15 5l-7 7 7 7" stroke={c} />,
  close: (c) => <Path d="M6 6l12 12M18 6L6 18" stroke={c} />,
  plus: (c) => <Path d="M12 5v14M5 12h14" stroke={c} />,
  camera: (c) => (
    <>
      <Path d="M4 8h3l2-3h6l2 3h3v11H4V8z" stroke={c} />
      <Circle cx="12" cy="13" r="3.5" stroke={c} />
    </>
  ),
  flame: (c) => <Path d="M12 21c-3.9 0-7-2.8-7-6.6C5 10 9 8 9 4c3 1.5 4 4 4 6 1-1 1.5-2.2 1.5-3.5C17 8.5 19 11.3 19 14.4 19 18.2 15.9 21 12 21z" stroke={c} />,
  snow: (c) => <Path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" stroke={c} />,
  lock: (c) => (
    <>
      <Rect x="5" y="11" width="14" height="10" rx="2" stroke={c} />
      <Path d="M8 11V8a4 4 0 018 0v3" stroke={c} />
    </>
  ),
  bell: (c) => <Path d="M6 16V11a6 6 0 1112 0v5l2 2H4l2-2zM10 21h4" stroke={c} />,
  download: (c) => <Path d="M12 4v11M7 10l5 5 5-5M5 20h14" stroke={c} />,
  trash: (c) => <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke={c} />,
  info: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Path d="M12 11v6M12 7.5v.5" stroke={c} />
    </>
  ),
  search: (c) => (
    <>
      <Circle cx="11" cy="11" r="6.5" stroke={c} />
      <Path d="M16 16l4.5 4.5" stroke={c} />
    </>
  ),
  spark: (c) => <Path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3z" stroke={c} />,
  flag: (c) => <Path d="M5 21V4M5 4h11l-2 4 2 4H5" stroke={c} />,
  crown: (c) => <Path d="M4 18h16M4 18L3 7l5 4 4-6 4 6 5-4-1 11" stroke={c} />,
  return: (c) => <Path d="M9 14l-5-5 5-5M4 9h10a6 6 0 010 12h-3" stroke={c} />,
  grid: (c) => (
    <>
      <Rect x="4" y="4" width="6" height="6" rx="1" stroke={c} />
      <Rect x="14" y="4" width="6" height="6" rx="1" stroke={c} />
      <Rect x="4" y="14" width="6" height="6" rx="1" stroke={c} />
      <Rect x="14" y="14" width="6" height="6" rx="1" stroke={c} />
    </>
  ),
  layers: (c) => <Path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" stroke={c} />,
  mountain: (c) => <Path d="M2 20l7-12 4 6 3-4 6 10H2zM9 8l1.5 2.5" stroke={c} />,
  pen: (c) => <Path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" stroke={c} />,
  book: (c) => <Path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13" stroke={c} />,
  compass: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" stroke={c} />
    </>
  ),
  mind: (c) => <Path d="M9 21v-3H7a2 2 0 01-2-2v-3l-2-1 2-3a7 7 0 0114 1c0 2.5-1 4-3 5v6" stroke={c} />,
  face: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.5v.5M15 9.5v.5" stroke={c} />
    </>
  ),
  dumbbell: (c) => <Path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" stroke={c} />,
  leaf: (c) => <Path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zM5 19l8-8" stroke={c} />,
  drop: (c) => <Path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z" stroke={c} />,
  shirt: (c) => <Path d="M8 4l-5 3 2 4 3-1v10h8V10l3 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z" stroke={c} />,
  phone: (c) => <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z" stroke={c} />,
  message: (c) => <Path d="M4 5h16v11H9l-5 4V5z" stroke={c} />,
  globe: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" stroke={c} />
    </>
  ),
  target: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Circle cx="12" cy="12" r="5" stroke={c} />
      <Circle cx="12" cy="12" r="1" stroke={c} />
    </>
  ),
  refresh: (c) => <Path d="M20 11a8 8 0 10-2.3 5.7M20 5v6h-6" stroke={c} />,
  cloud: (c) => <Path d="M7 18a4 4 0 01-.5-8A6 6 0 0118 9a4.5 4.5 0 01-.5 9H7z" stroke={c} />,
  device: (c) => (
    <>
      <Rect x="7" y="3" width="10" height="18" rx="2" stroke={c} />
      <Path d="M11 18h2" stroke={c} />
    </>
  ),
  eyeOff: (c) => <Path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0112 6c5 0 9 6 9 6a17 17 0 01-2.6 3.2M6.5 6.5C4.2 8 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1.1M9.9 9.9a3 3 0 004.2 4.2" stroke={c} />,
  clock: (c) => (
    <>
      <Circle cx="12" cy="12" r="9" stroke={c} />
      <Path d="M12 7v5l3 2" stroke={c} />
    </>
  ),
  sliders: (c) => <Path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4" stroke={c} />,
  logout: (c) => <Path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" stroke={c} />,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 22, color = colors.text, strokeWidth = 1.6 }: { name: IconName | string; size?: number; color?: string; strokeWidth?: number }) {
  const draw = P[name] ?? P.spark;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {draw(color)}
    </Svg>
  );
}
