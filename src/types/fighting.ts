export type FighterArchetype = 'baron' | 'kai';

export type GameMode = 'vs_ai' | 'local_2p' | 'studio';
export type AiDifficulty = 'novice' | 'sparring' | 'master';
export type MatchPhase = 'title' | 'intro' | 'fighting' | 'round_over' | 'match_over';

export type FighterActionState =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'dash_fwd'
  | 'dash_back'
  | 'jump'
  | 'block'
  | 'block_stun'
  | 'parry'
  | 'attack'
  | 'hit_stun'
  | 'knockdown'
  | 'wakeup'
  | 'victory';

export type MoveId =
  | 'jab'
  | 'cross'
  | 'heavy_hook'
  | 'low_strike'
  | 'special'
  | 'throw';

export type HitHeight = 'high' | 'mid' | 'low' | 'throw';
export type HitReactionType = 'head_snap' | 'gut_stagger' | 'heavy_launch' | 'sweep_trip';

export type BoneName =
  | 'root'
  | 'pelvis'
  | 'spineLower'
  | 'spineUpper'
  | 'chest'
  | 'neck'
  | 'head'
  | 'clavicleL'
  | 'upperArmL'
  | 'forearmL'
  | 'handL'
  | 'clavicleR'
  | 'upperArmR'
  | 'forearmR'
  | 'handR'
  | 'thighL'
  | 'shinL'
  | 'footL'
  | 'thighR'
  | 'shinR'
  | 'footR';

export interface BonePose {
  /** Euler rotation in radians [x, y, z] */
  rot?: [number, number, number];
  /** Optional local position offset */
  pos?: [number, number, number];
}

export type RigPose = Partial<Record<BoneName, BonePose>> & {
  /** 0 = tight clenched fist, 1 = splayed open grappler palm */
  handLOpen?: number;
  handROpen?: number;
};

export interface MoveDefinition {
  id: MoveId;
  name: string;
  debugLabel: string;
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  damage: number;
  guardDamage: number;
  hitstunFrames: number;
  blockstunFrames: number;
  hitstopFrames: number;
  knockback: number;
  selfLunge: number;
  reach: number;
  hitHeight: HitHeight;
  reaction: HitReactionType;
  impactBone: 'handL' | 'handR' | 'footL' | 'footR' | 'chest';
  targetBone: 'head' | 'chest' | 'pelvis';
  cameraSwing: number;
  cameraPush: number;
  armor?: boolean;
  canCancelInto?: MoveId[];
  poses: {
    windup: RigPose;
    active: RigPose;
    followThrough: RigPose;
    recovery: RigPose;
  };
}

export interface FighterProfile {
  id: FighterArchetype;
  name: string;
  title: string;
  maxHp: number;
  maxGuard: number;
  walkSpeedFwd: number;
  walkSpeedBack: number;
  dashDistance: number;
  pushRadius: number;
  scale: number;
  moves: Record<MoveId, MoveDefinition>;
}

export interface FighterRuntime {
  slot: 1 | 2;
  profile: FighterProfile;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1; // 1 = facing right (+X), -1 = facing left (-X)
  hp: number;
  maxHp: number;
  guardMeter: number;
  maxGuard: number;
  state: FighterActionState;
  stateFrame: number;
  stunTotalFrames: number;
  hitReaction: HitReactionType;
  hitDirection: 1 | -1;
  currentMove: MoveDefinition | null;
  moveHitConnected: boolean;
  moveBlocked: boolean;
  comboCount: number;
  comboDisplayTimer: number;
  bufferedInput: MoveId | null;
  lastMoveInput: MoveId | null;
  parryWindowFrames: number;
  invulnFrames: number;
  armorFlash: number;
  roundsWon: number;
  lastFrameAdvantage: number;
}

export interface DebugLogEntry {
  id: number;
  text: string;
  category: 'action' | 'hit' | 'block' | 'system';
  ttl: number;
}

export interface ImpactEvent {
  id: number;
  x: number;
  y: number;
  z: number;
  type: 'hit_light' | 'hit_heavy' | 'block' | 'parry';
  dir: 1 | -1;
  intensity: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  mode: GameMode;
  difficulty: AiDifficulty;
  p1Archetype: FighterArchetype;
  p2Archetype: FighterArchetype;
  roundNumber: number;
  timerSeconds: number;
  bannerText: string | null;
  bannerSubtext: string | null;
  winnerSlot: 1 | 2 | 'draw' | null;
  p1: {
    name: string;
    hp: number;
    maxHp: number;
    guard: number;
    maxGuard: number;
    roundsWon: number;
    combo: number;
    state: string;
    frameAdv: number;
  };
  p2: {
    name: string;
    hp: number;
    maxHp: number;
    guard: number;
    maxGuard: number;
    roundsWon: number;
    combo: number;
    state: string;
    frameAdv: number;
  };
  debugLogs: DebugLogEntry[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  block: boolean;
  dash: boolean;
  jab: boolean;
  cross: boolean;
  heavy: boolean;
  low: boolean;
  special: boolean;
  throwBtn: boolean;
}
