// Line icons, 24×24, stroke = currentColor.

type P = { size?: number };
const S = ({ size = 22, children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const I = {
  led: (p: P) => (
    <S {...p}>
      <path d="M8 14V9a4 4 0 0 1 8 0v5" />
      <path d="M6 14h12M10 14v6M14 14v4" />
    </S>
  ),
  buzzer: (p: P) => (
    <S {...p}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="1.5" />
    </S>
  ),
  servo: (p: P) => (
    <S {...p}>
      <rect x="4" y="9" width="12" height="10" rx="1.5" />
      <circle cx="13" cy="9" r="2" />
      <path d="M13 9l6-4" />
    </S>
  ),
  pad: (p: P) => (
    <S {...p}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3.5" />
    </S>
  ),
  button: (p: P) => (
    <S {...p}>
      <rect x="5" y="9" width="14" height="10" rx="2" />
      <path d="M9 9V7h6v2" />
    </S>
  ),
  onboard: (p: P) => (
    <S {...p}>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M13 10h4M7 15h10" />
    </S>
  ),
  blink: (p: P) => (
    <S {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </S>
  ),
  breathe: (p: P) => (
    <S {...p}>
      <path d="M3 12c2.5 0 2.5-6 5-6s2.5 12 5 12 2.5-6 5-6h3" />
    </S>
  ),
  heartbeat: (p: P) => (
    <S {...p}>
      <path d="M3 12h4l2-5 3 10 2-5h7" />
    </S>
  ),
  candle: (p: P) => (
    <S {...p}>
      <path d="M12 3c2 2.5 2 4.5 0 6-2-1.5-2-3.5 0-6z" />
      <rect x="9" y="11" width="6" height="10" rx="1" />
    </S>
  ),
  morse: (p: P) => (
    <S {...p}>
      <circle cx="5" cy="12" r="1.5" />
      <path d="M9 12h5" />
      <circle cx="18" cy="12" r="1.5" />
    </S>
  ),
  glitch: (p: P) => (
    <S {...p}>
      <path d="M4 7h7M14 7h6M4 12h4M11 12h9M4 17h10M17 17h3" />
    </S>
  ),
  siren: (p: P) => (
    <S {...p}>
      <path d="M7 18v-6a5 5 0 0 1 10 0v6M5 18h14M12 3v2M4.5 6.5l1.5 1.5M19.5 6.5 18 8" />
    </S>
  ),
  wave: (p: P) => (
    <S {...p}>
      <path d="M4 18a8 8 0 0 1 16 0" />
      <path d="M12 18l4-6" />
    </S>
  ),
  near: (p: P) => (
    <S {...p}>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5A5.5 5.5 0 0 1 6 16.5V12a1.5 1.5 0 0 1 2 0" />
    </S>
  ),
  alarm: (p: P) => (
    <S {...p}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />
    </S>
  ),
  toggle: (p: P) => (
    <S {...p}>
      <rect x="3" y="8" width="18" height="8" rx="4" />
      <circle cx="16" cy="12" r="2.5" />
    </S>
  ),
  rainbow: (p: P) => (
    <S {...p}>
      <path d="M3 17a9 9 0 0 1 18 0M6.5 17a5.5 5.5 0 0 1 11 0M10 17a2 2 0 0 1 4 0" />
    </S>
  ),
  colour: (p: P) => (
    <S {...p}>
      <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7" r="1" />
    </S>
  ),
  play: (p: P) => (
    <S {...p}>
      <path d="M7 5l12 7-12 7z" />
    </S>
  ),
  stop: (p: P) => (
    <S {...p}>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </S>
  ),
  upload: (p: P) => (
    <S {...p}>
      <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
    </S>
  ),
  share: (p: P) => (
    <S {...p}>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.8 15.8 6.2M8.2 13.2l7.6 4.6" />
    </S>
  ),
  reset: (p: P) => (
    <S {...p}>
      <path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" />
    </S>
  ),
  top: (p: P) => (
    <S {...p}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10h16" />
    </S>
  ),
  plus: (p: P) => (
    <S {...p}>
      <path d="M12 5v14M5 12h14" />
    </S>
  ),
  minus: (p: P) => (
    <S {...p}>
      <path d="M5 12h14" />
    </S>
  ),
  hand: (p: P) => (
    <S {...p}>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5A5.5 5.5 0 0 1 6 16.5V12a1.5 1.5 0 0 1 2 0" />
    </S>
  ),
  press: (p: P) => (
    <S {...p}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </S>
  ),
  check: (p: P) => (
    <S {...p}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </S>
  ),
  cross: (p: P) => (
    <S {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </S>
  ),
  sparkle: (p: P) => (
    <S {...p}>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
    </S>
  ),
  expand: (p: P) => (
    <S {...p}>
      <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
    </S>
  ),
  shrink: (p: P) => (
    <S {...p}>
      <path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" />
    </S>
  ),
  music: (p: P) => (
    <S {...p}>
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </S>
  ),
  musicOff: (p: P) => (
    <S {...p}>
      <path d="M9 18V6l11-2v12M3 3l18 18" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </S>
  ),
  trash: (p: P) => (
    <S {...p}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </S>
  ),
};
