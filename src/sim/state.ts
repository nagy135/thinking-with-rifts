// What the simulation exposes to rendering, audio and UI. Read-only for them.
import type { Quaternion, Vector3 } from 'three';
import type { EntityDef, EntityType, Gun, RiftId, Slot } from '../level/types';
import type { LevelBuilder } from '../level/builder';
import type { LevelDef } from '../level/types';

export const RIFT_W = 1.4, RIFT_H = 2.4, CUBE = 0.8, PLAYER_R = 0.3, PLAYER_H = 1.75, EYE = 1.6, TICK = 1 / 120;

export interface RiftState {
  id: RiftId;
  open: boolean;          // placed in the world
  pos: Vector3;           // centre, on the surface
  normal: Vector3;        // out of the surface
  up: Vector3;            // long axis
  right: Vector3;         // = up x normal (points right when you look AT the rift from the front)
  bornAt: number;         // world.time when placed (for the opening animation)
}
/** Straight piece of a laser, bridge or funnel, already split at rifts. */
export interface BeamSeg { from: Vector3; to: Vector3; dir: Vector3; /** width axis for bridges */ side: Vector3; /** why it ended */ end: 'solid' | 'rift' | 'cube' | 'receiver' | 'player' | 'field' | 'range' }

export interface EntityState<D extends EntityDef = EntityDef> {
  def: D; id: string; type: EntityType;
  /** cubes, sentries, movers: live transform (centre). others: mount position / orientation: +z = facing dir, +y = up-ish */
  pos: Vector3; quat: Quaternion;
  prevPos: Vector3; prevQuat: Quaternion;     // previous tick, for interpolation (equal to pos right after a rift jump)
  vel: Vector3;
  /** cubes: unit gravity direction */
  down: Vector3;
  /** main boolean: pressed / lit / powered / open / alive ... = the signal other entities read */
  on: boolean;
  /** 0..1 eased companion of `on` (door opening, button travel, bridge extension) */
  t: number;
  /** cubes: false while destroyed. sentries: false once toppled */
  alive: boolean;
  /** cubes: held by the player. */
  held: boolean;
  /** laser / bridge / funnel */
  beams: BeamSeg[];
  /** pedestal: seconds left. sentry: 0..1 lock-on. funnel: flow sign +1/-1 */
  value: number;
}

export interface PlayerState {
  pos: Vector3;            // hull centre (feet + 0.875 along -down)
  prevPos: Vector3;
  vel: Vector3;
  down: Vector3;           // current gravity direction (axis aligned)
  yaw: number; pitch: number;       // radians, in the gravity frame
  /** full view orientation incl. smoothing after rift jumps and gravity turns: camera looks along -z of this quaternion */
  view: Quaternion;
  /** eye position incl. smoothing; may be across a rift plane: use `eyeThroughRift` */
  eye: Vector3;
  /** if set, the eye is still on the other side of this rift: draw from the transformed viewpoint (already applied in `camera()`) */
  onGround: boolean;
  health: number;          // 0..1
  dead: boolean;
  holding: string | null;  // cube/sentry id
  /** id of the entity that E would act on now, if any */
  useTarget: string | null;
  inFunnel: boolean;
  /** what the crosshair shot would do for each rift: riftable surface in reach? */
  aimOk: boolean;
  /** the same for each rift: `wall` = this surface takes none, `room` = it does, but there is no space for one here */
  aim: Record<RiftId, Aim>;
}

/** `glass` includes windows, `field` is a barrier */
export type Aim = 'ok' | 'wall' | 'room' | 'glass' | 'field';

/** The other player of a co-op chamber, as this machine knows them: about a tenth of a second late, and smooth */
export interface MateState extends PlayerState {
  /** in the menu, or their tab is not in front: they do not see the chamber */ away?: boolean;
  slot: Slot;
  /** false until the first word from them arrives, and while their line is down */
  here: boolean;
  /** height of the hull, metres (they duck in some rifts) */
  h: number;
}

export type SimEvent =
  | { t: 'shoot'; rift: RiftId; from: Vector3; to: Vector3; ok: boolean; why?: Aim }   // fired; ok=false → fizzled on a rift-proof surface
  | { t: 'riftOpen'; rift: RiftId; pos: Vector3; normal: Vector3 }
  | { t: 'riftClose'; rift: RiftId; pos: Vector3; moved?: boolean }                // moved: the surface under it set off
  | { t: 'riftPass'; who: string; from: RiftId; speed: number; pos: Vector3 }     // who = 'player' | entity id
  | { t: 'jump' } | { t: 'land'; speed: number } | { t: 'step'; mat: string }
  | { t: 'gravity'; down: Vector3; by?: 'field' }                                   // the player's down changed (by a plumb field or a rift)
  | { t: 'grab'; id: string } | { t: 'drop'; id: string } | { t: 'useFail' }
  | { t: 'signal'; id: string; type: EntityType; on: boolean; pos: Vector3 }       // any entity's `on` flipped
  | { t: 'impact'; id: string; speed: number; pos: Vector3 }                       // cube hit something
  | { t: 'dissolve'; id: string; pos: Vector3 } | { t: 'spawn'; id: string; pos: Vector3 }
  | { t: 'launch'; pad: string; who: string; pos: Vector3 } | { t: 'bounce'; who: string; pos: Vector3; speed: number }
  | { t: 'shot'; sentry: string; from: Vector3; to: Vector3; /** where it seems to come from for the player, when it came through a rift */ via?: Vector3 } | { t: 'topple'; id: string; pos: Vector3 }
  | { t: 'hurt'; by: string } | { t: 'death'; by: string } | { t: 'respawn' } | { t: 'checkpoint'; id: string }
  | { t: 'say'; line: string } | { t: 'toast'; text: string } | { t: 'complete' }
  /** co-op: something the other player did (shoot, jump, land, step, grab, drop, launch, bounce, riftPass, gravity, death, respawn), at `pos` */
  | { t: 'mate'; e: SimEvent; pos: Vector3 }
  /** co-op: one of the two points at something. by = slot */
  | { t: 'mark'; by: Slot; pos: Vector3; normal: Vector3; /** the same mark once more, at the place the board stands for (`coop.echoes`) */ echo?: boolean };

/** Per-frame/tick input. yaw/pitch deltas are applied immediately. */
export interface PlayerInput {
  forward: number; right: number;          // -1..1
  jump: boolean; use: boolean;             // edge-triggered inside the sim
  sprint: boolean;                         // held; counts on the ground only
  fireA: boolean; fireB: boolean; closeRifts: boolean;
  /** co-op: point at what the crosshair is on */ mark: boolean;
  dyaw: number; dpitch: number;            // radians since last step
}

export interface WorldView {
  def: LevelDef; level: LevelBuilder;
  time: number;
  /** 0..1 position between the previous and current tick, set by the game loop for interpolation */
  alpha: number;
  player: PlayerState;
  /** co-op: which of the two this machine plays (0 when alone), and the other one (null when alone) */
  slot: Slot; mate: MateState | null;
  /** co-op: what this player may fire; alone it is the level's `gun` */
  gun: Gun;
  rifts: Record<RiftId, RiftState>;
  entities: Map<string, EntityState>;
  /** events since the last drain; the game loop hands them to render, audio and ui once per frame */
  events: SimEvent[];
  complete: boolean;
  /** co-op: does the lift count this player as inside? The chamber ends when it does for both. (Mock worlds have no lift) */
  inLift?(who: 'me' | 'mate'): boolean;
  /** ending: 0 = as always, 1 = nobody holds Down and everything drifts, 2 = the player has chosen a new Down */
  adrift?: 0 | 1 | 2;
  /** co-op: this player's own until the chamber is finished, then the one result for both. `hints`: read by either of them, in each half of the chamber */
  stats: { time: number; rifts: number; deaths: number; hints?: number[] };
  /** interpolated camera for this frame (handles the eye lagging behind a rift jump) */
  camera(outPos: Vector3, outQuat: Quaternion): void;
  /** maps a point/direction/orientation entering rift `from` to where it leaves the other one */
  mapPoint(from: RiftId, p: Vector3): Vector3;
  mapDir(from: RiftId, d: Vector3): Vector3;
}
