/**
 * Internal visual & interaction state types for the Transparent Desktop Overlay (`src/desktop/`, v2.5).
 */

import type {
  AvatarId,
  BeeType,
  FlowerType,
  HiveType,
  NormalizedPos,
} from '../shared/types';

export type HitTarget =
  | { kind: 'invader'; id: string; x: number; y: number }
  | { kind: 'lostSouls'; id: string; x: number; y: number }
  | { kind: 'airdrop'; id: string; x: number; y: number }
  | { kind: 'bee'; id: string; beeType: BeeType; x: number; y: number }
  | { kind: 'avatar'; id: 'avatar'; x: number; y: number }
  | { kind: 'bonfire'; id: 'bonfire'; x: number; y: number }
  | { kind: 'hive'; id: string; hiveType: HiveType; x: number; y: number }
  | { kind: 'flower'; id: string; flowerType: FlowerType; x: number; y: number };

export interface DragState {
  kind: 'hive' | 'flower' | 'avatar' | 'bonfire';
  id: string;
  startClientX: number;
  startClientY: number;
  offsetX: number;
  offsetY: number;
  currentX: number;
  currentY: number;
  active: boolean;
}

export interface PendingCommitPos {
  kind: 'hive' | 'flower' | 'avatar' | 'bonfire';
  id: string;
  pos: NormalizedPos;
  expiresAt: number;
}

export interface BeeVisual {
  id: string;
  /** Smoothly interpolated trip progress in [0, 1). */
  visualProgress: number;
  /** Last snapshot progress for detecting wraparound. */
  lastSnapProgress: number;
  /** Last known flower id for smooth visual transitions. */
  targetFlowerId: string | null;
  /** Last rendered screen coordinates (used for hit-testing & frozen hold). */
  x: number;
  y: number;
  /** Smoothed movement velocity for crisp facing flip without flicker. */
  vx: number;
  vy: number;
  /** True when facing right (sprites natively face LEFT in manifest.json). */
  facingRight: boolean;
  /** Deterministic visual personality seeds per bee. */
  arcOffset: number;
  arcLift: number;
  bobPhase: number;
  slotJitterX: number;
  slotJitterY: number;
  /** Wing-flap timer accumulator. */
  wingTimer: number;
  /** Trail emission accumulator (for E1/E2, visualAura & chilled sparkles). */
  trailTimer: number;
  /** Happy bounce remaining (0..1) when petted. */
  petBounce: number;
  /** Hit shake remaining (0..1) when clicked while chilled/frozen. */
  hitShake: number;
  /** Golden celebration glow remaining (seconds) on E1/E2 promotion. */
  evolveGlow: number;
  /** Cached frozen anchor so frozen bees stay right where they froze. */
  frozenAnchorX: number | null;
  frozenAnchorY: number | null;
  initialized: boolean;
}

export interface HiveVisual {
  id: string;
  /** Wobble timer (0..1) when patted or clicked. */
  patShake: number;
  /** Beacon pulse remaining (seconds) when user clicks HUD freeze/fever alert. */
  beaconPulse: number;
  /** Ambient snow/sparkle emitter timer. */
  ambientTimer: number;
  /** Gothic note storm emitter timer when FEVER TIME is active. */
  feverNoteTimer: number;
}

export interface FlowerVisual {
  id: string;
  swayPhase: number;
  pollenTimer: number;
  bounce: number;
}

export interface AvatarVisual {
  bounce: number;
  cheerGlow: number;
  ambientTimer: number;
  lastAvatarId: AvatarId;
}

export interface BonfireVisual {
  kindleFlash: number;
  shake: number;
  emberTimer: number;
}

export interface InvaderVisual {
  id: string | null;
  x: number;
  y: number;
  vx: number;
  facingRight: boolean;
  orbitAngle: number;
  parryRecoil: number;
  parryFlash: number;
  wispTimer: number;
  initialized: boolean;
}

export interface SoulOrbVisual {
  wispTimer: number;
}

export type ParticleKind =
  | 'pixel'
  | 'heart'
  | 'sparkle'
  | 'ice-shard'
  | 'steam'
  | 'snow'
  | 'ring'
  | 'crosshair'
  | 'note'
  | 'laser'
  | 'rice'
  | 'ripple'
  | 'crate'
  | 'parry-clash'
  | 'flame';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  color: string;
  secondaryColor?: string;
  /** Optional target endpoint for beam particles like Radiant laser. */
  endX?: number;
  endY?: number;
  age: number;
  maxAge: number;
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subText?: string;
  color: string;
  strokeColor: string;
  scale: number;
  age: number;
  maxAge: number;
  isCrit: boolean;
}

export type BubbleSeverity = 'info' | 'warn' | 'alert' | 'celebrate' | 'gothic';

export interface SpeechBubble {
  id: string;
  text: string;
  severity: BubbleSeverity;
  anchorKind: 'bee' | 'hive' | 'avatar' | 'bonfire' | 'screen';
  anchorId?: string;
  fallbackX: number;
  fallbackY: number;
  age: number;
  maxAge: number;
}

export type SoulsBannerTone = 'gold' | 'crimson' | 'dark-crimson' | 'emerald' | 'amber';

export interface SoulsBanner {
  title: string;
  subtitle: string;
  tone: SoulsBannerTone;
  age: number;
  maxAge: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}
