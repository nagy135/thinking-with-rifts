// Shared contract between level authors, the simulation and the renderer.
// Units are metres. The world grid has 1 m cells. +y is "up" at level start.

export type Vec3 = [number, number, number];
/** An axis direction. For mounted things it is the direction the thing FACES (surface normal). */
export type Dir = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

/**
 * Surface materials. Bright = rifts stick. Dark = they do not. Players must be able to tell at a glance.
 *  Rift-friendly:   ceramic (clean white panels), tile (small white tiles), plaster (aged, cracked, still white)
 *  Rift-proof:      graphite (dark ribbed metal), concrete (dark stained), brass (warm metal trim), hull (void-act black)
 *  Special:         spring (glowing bouncy membrane, rift-proof), glow (light panel, rift-proof, emissive),
 *                   void (rift-proof "window": draws the act's infinite sky/void behind the wall, still solid)
 */
export type Mat =
  | 'ceramic' | 'tile' | 'plaster'
  | 'graphite' | 'concrete' | 'brass' | 'hull'
  | 'spring' | 'glow' | 'void';
export const RIFTABLE: Record<Mat, boolean> = {
  ceramic: true, tile: true, plaster: true,
  graphite: false, concrete: false, brass: false, hull: false, spring: false, glow: false, void: false,
};

export type RiftId = 'a' | 'b';

/** Boolean expression over entity ids: "btn1 & !(rx2 | ped1)". Missing = always true. */
export type Expr = string;

interface Base { id: string; }
/** Box volume in world metres. */
export interface Box { min: Vec3; max: Vec3; }

export interface CubeDef extends Base {
  type: 'cube';
  /** weighted = plain companion weight, lens = redirects lasers along its forward axis */
  kind: 'weighted' | 'lens';
  /** centre of the cube (cubes are 0.8 m). Rest height on a floor at y=0 is 0.4 */
  pos: Vec3;
  yaw?: number;
  /** initial gravity, default '-y' */
  down?: Dir;
}
/** Tube that holds/spawns a cube. Drops one when `when` rises, and replaces it if the old one is destroyed. */
export interface DropperDef extends Base {
  type: 'dropper'; pos: Vec3; dir: Dir; kind: 'weighted' | 'lens';
  /** id given to the spawned cube */
  cube: string; when?: Expr;
}
/** Big pressure plate, 1.6 m wide. Signal true while a player or cube presses it (gravity must push them INTO it). */
export interface ButtonDef extends Base { type: 'button'; pos: Vec3; dir: Dir; accepts?: 'any' | 'cube' | 'player'; }
/** Waist-high pedestal pressed with E. hold = seconds the signal stays true (0/undefined = toggles permanently on). */
export interface PedestalDef extends Base { type: 'pedestal'; pos: Vec3; dir: Dir; hold?: number; }
/** Laser. pos is on the wall surface; beam leaves along dir. Passes glass, grates and rifts. */
export interface LaserDef extends Base { type: 'laser'; pos: Vec3; dir: Dir; when?: Expr; }
/** Laser receiver on a wall. Signal true while lit (0.15 s debounce). */
export interface ReceiverDef extends Base { type: 'receiver'; pos: Vec3; dir: Dir; }
/** Free-standing relay: true while a beam passes through it; does not stop the beam. */
export interface RelayDef extends Base { type: 'relay'; pos: Vec3; }
/** Hard-light bridge. 1.4 m wide. Solid. Passes through rifts. `side` = axis of its width. */
export interface BridgeDef extends Base { type: 'bridge'; pos: Vec3; dir: Dir; side: 'x' | 'y' | 'z'; when?: Expr; }
/** Tractor funnel, 1.0 m radius: carries players/cubes along dir at 4 m/s, cancels gravity. Passes through rifts. reverse flips flow. */
export interface FunnelDef extends Base { type: 'funnel'; pos: Vec3; dir: Dir; when?: Expr; reverse?: Expr; }
/** Launch pad (1.6 m). Throws whatever touches it so that it lands at `target`; apex = metres above the higher of start/target. */
export interface PadDef extends Base { type: 'pad'; pos: Vec3; dir: Dir; target: Vec3; apex: number; when?: Expr; }
/**
 * Null-field curtain. A thin box volume.
 *  rifts:  closes the player's rifts when they cross; shots cannot pass
 *  cubes:  dissolves cubes
 *  solid:  true => blocks players/cubes physically (a hard energy wall) but lets shots and lasers pass if rifts=false
 */
export interface FieldDef extends Base { type: 'field'; box: Box; rifts?: boolean; cubes?: boolean; solid?: boolean; when?: Expr; }
/** Resets gravity of everything inside to `down`. Drawn as falling plumb-line motes. */
export interface PlumbDef extends Base { type: 'plumb'; box: Box; down: Dir; when?: Expr; }
/** Sliding door in an opening. box = the opening it fills (thin on the axis `through`). Open while `when` is true. */
export interface DoorDef extends Base { type: 'door'; box: Box; through: 'x' | 'z' | 'y'; when: Expr; }
/**
 * Moving solid box. Travels `from` -> `to` (offsets of its min corner) while `when` is true, back when false.
 * mode 'loop' ping-pongs while true and stops when false. Rifts on it close when it starts to move.
 */
export interface MoverDef extends Base {
  type: 'mover'; size: Vec3; from: Vec3; to: Vec3; speed: number; mode?: 'signal' | 'loop'; pause?: number;
  mat: Mat; when?: Expr;
}
/** Kills on touch. kind decides the look: acid = glowing liquid surface at box top, void = invisible kill plane, press = none. */
export interface HazardDef extends Base { type: 'hazard'; box: Box; kind: 'acid' | 'void'; }
/** Sentry: sees 100 deg cone, 28 m. ~1.1 s of continuous sight kills. Toppled by a cube, laser, or by being grabbed & dropped. */
export interface SentryDef extends Base { type: 'sentry'; pos: Vec3; yaw: number; }
/** Level exit lift. Touching the inside (2x3x2 m) finishes the level when `when` is true. dir = way the doorway faces. */
export interface ExitDef extends Base { type: 'exit'; pos: Vec3; dir: Dir; when?: Expr; }
/** Respawn point, activated by entering the box. `repeat`: every time the box is entered, not only the first. */
export interface CheckpointDef extends Base { type: 'checkpoint'; box: Box; pos: Vec3; yaw: number; repeat?: boolean; }
/** Memory cell: becomes true when `set` is true, false when `reset` is true. */
export interface LatchDef extends Base { type: 'latch'; set: Expr; reset?: Expr; }
/** speed = fires instead when the player or a cube passes the box at least this fast. */
/** Fires once when the player is in the box and `when` holds. say = voice line id. toast = a line on the screen; {use}, {restart} and the like become the player's keys. Signal stays true afterwards. */
export interface TriggerDef extends Base { type: 'trigger'; box?: Box; when?: Expr; speed?: number; say?: string; toast?: string; /** goes off again when nobody is in here any more; without it a trigger stays on */ stay?: Box; }
/** Pure decoration, no collision unless a brush is added too. model = name from public/models. when = the model `clockhand` runs only while this holds. */
export interface PropDef extends Base { type: 'prop'; model: string; pos: Vec3; yaw?: number; scale?: number; dir?: Dir; when?: Expr; }
/** Wall sign/pictogram: icon name drawn by the renderer. */
export interface SignDef extends Base { type: 'sign'; pos: Vec3; dir: Dir; icon: string; size?: number; text?: string; }

export type EntityDef =
  | CubeDef | DropperDef | ButtonDef | PedestalDef | LaserDef | ReceiverDef | RelayDef | BridgeDef | FunnelDef
  | PadDef | FieldDef | PlumbDef | DoorDef | MoverDef | HazardDef | SentryDef | ExitDef | CheckpointDef
  | LatchDef | TriggerDef | PropDef | SignDef;
export type EntityType = EntityDef['type'];
export type DefOf<T extends EntityType> = Extract<EntityDef, { type: T }>;

/** Extra non-grid solids. */
export type BrushDef =
  /** axis-aligned box at any size (half steps, trims, ledges) */
  | { kind: 'box'; min: Vec3; max: Vec3; mat: Mat }
  /** see-through box: blocks movement and rifts, passes lasers and sight */
  | { kind: 'glass'; min: Vec3; max: Vec3 }
  /** metal grating: blocks movement, lets rift shots, lasers and sight through */
  | { kind: 'grate'; min: Vec3; max: Vec3 }
  /**
   * Tilted slab: a w x h panel, `thick` deep, whose front face centre is `pos` and whose normal is given by
   * yaw (deg, 0 = +z, 90 = +x) and pitch (deg, 0 = vertical wall, 45 = tilted to face up, 90 = floor).
   */
  | { kind: 'panel'; pos: Vec3; yaw: number; pitch: number; w: number; h: number; thick?: number; mat: Mat };

export interface LightDef {
  /** point: soft bulb. spot: cone along dir. Both are baked into lightmaps only (no runtime cost). */
  kind: 'point' | 'spot'; pos: Vec3; color: string; intensity: number; dir?: Vec3; angle?: number; radius?: number;
}

/** what the world, the tool and the picture are made of. See docs/LOOKS.md */
export type Look = 'bureau' | 'tidal' | 'ink' | 'meridian';
/** what the windows of the station (look `meridian`) look out on */
export type Outside = 'earth' | 'moon' | 'comet' | 'ring' | 'saturn' | 'shipyard' | 'nebula' | 'pulsar' | 'dyson' | 'aurora' | 'ice' | 'belt' | 'protostar' | 'storm'
  | 'galaxy' | 'binary' | 'remnant' | 'collision' | 'wheel' | 'edge' | 'hole';

export interface ThemeDef {
  act: 1 | 2 | 3 | 4;
  look: Look;
  outside?: Outside;
  /** direct sun through skylights and windows: where it travels to, colour, strength. None = no sun */
  sun?: { dir: Vec3; color: string; intensity: number };
  fog: { color: string; density: number };
  /** flat ambient used by the baker for rays that escape, and by the skybox */
  sky: { top: string; bottom: string; intensity: number };
  /** colour of `glow` faces and the light they bake (hex, HDR multiplier) */
  glow: { color: string; intensity: number };
  exposure?: number;
}

export interface LevelDef {
  id: string;               // 'l01'
  index: number;            // 1-based
  title: string;
  /** one dry line under the title on the intro card */
  tagline: string;
  theme: ThemeDef;
  /** grid size in cells; everything outside is solid */
  size: Vec3;
  /** passing a rift also carries your gravity (snapped to the nearest axis) */
  riftGravity?: boolean;
  /** which rifts the player can fire at the start: 'none' | 'a' | 'both' */
  gun?: 'none' | 'a' | 'both';
  /** permanently placed rifts (tutorial) */
  fixedRifts?: Partial<Record<RiftId, { pos: Vec3; dir: Dir; up: Dir }>>;
  spawn: { pos: Vec3; yaw: number; pitch?: number };   // pos = feet; yaw deg: 0 looks to -z, 90 looks to -x (counter-clockwise from above); pitch deg, up positive
  /** void levels: the grid starts EMPTY instead of solid (author with b.fill), and outside the grid is empty too. Keep a 1-cell margin. */
  openWorld?: boolean;
  build(b: import('./builder').LevelBuilder): void;
  /** three tiers: nudge, method, near-solution */
  hints: [string, string, string] | string[]; // {mark} = the key the player points with
  /** the second half of a chamber: while the entity `when` is on, the hint card answers with these instead */
  hintsLater?: { when: string; hints: [string, string, string] };
  /** legit input-only playthrough, used by tests and by the in-game ghost demo */
  solution(bot: import('../sim/bot').Bot): Generator<void, void, void>;
  /** par time in seconds, par rifts for the results card */
  par: { time: number; rifts: number };
}

/** what one of the two may fire in a co-op chamber: 'a' = mint only (both mouse buttons), 'b' = coral only, 'both' = the whole Bodkin, 'none' = nothing */
export type Gun = 'none' | 'a' | 'b' | 'both';
export type Slot = 0 | 1;
type Spawn = LevelDef['spawn'];
/** `pane`: `from` is looked through, from the side `dir` points to, like the opening of a cell seen from above. The mark then stands in `to` only, not where the look ends */
export interface Echo { from: Box; to: Box; dir: Dir; pane?: boolean }
type Solution = (bot: import('../sim/bot').Bot) => Generator<void, void, void>;
/** A chamber for two. Slot 0 made the room, slot 1 came by the link. See docs/COOP.md */
export interface CoopDef extends LevelDef {
  coop: { spawns: [Spawn, Spawn]; guns: [Gun, Gun]; /** one scripted playthrough each; they run at the same time in two worlds joined by a slow line */ solutions: [Solution, Solution];
    /** pictures of a place that is somewhere else: whoever points into `from` (a socket on a board) marks the same spot of `to` (the plate it stands for) as well, lying flat towards `dir`. Axis by axis, `to` may be flat; the first one that fits counts */ echoes?: Echo[] };
}
/** fills in what a chamber for two does not need to say twice */
export function coopLevel(d: Omit<CoopDef, 'spawn' | 'solution' | 'gun'>): CoopDef {
  return { ...d, spawn: d.coop.spawns[0], solution: (b) => d.coop.solutions[b.world.slot](b) };
}
