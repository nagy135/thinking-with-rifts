// Seams between LIGHT (static/), PROPS (props/), VIEW (view/) and the game glue.
import type { Object3D, PerspectiveCamera, SphericalHarmonics3, Texture, Vector3, WebGLRenderer } from 'three';
import type { LevelBuilder } from '../level/builder';
import type { CoopDef, LevelDef, RiftId, Slot } from '../level/types';
import type { RiftState, SimEvent, WorldView } from '../sim/state';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

/** Layers. Default camera sees 0. Views through rifts additionally see 1 (the player's own body). */
export const LAYER_WORLD = 0, LAYER_AVATAR = 1;

/** src/render/static/index.ts exports: createStatic(level, def, quality): Promise<StaticWorld> */
export interface StaticWorld {
  /** all grid surfaces and static brushes, lit by baked lightmaps, few draw calls */
  group: Object3D;
  /** cuts the elliptical rift openings (RIFT_W x RIFT_H) out of the walls when BOTH rifts are open, animates glow panels etc. */
  update(time: number, rifts: Record<RiftId, RiftState>): void;
  /** ambient light at a point for dynamic objects (radiance SH, linear, same scale as the lightmaps) */
  probe(pos: Vector3, out: SphericalHarmonics3): void;
  setEnvironment(env: Texture | null): void;
  dispose(): void;
}
export type CreateStatic = (level: LevelBuilder, def: LevelDef, quality: Quality) => Promise<StaticWorld>;

/** src/render/props/index.ts exports: preloadProps(): Promise<void> and createProps(world, stat, quality): PropsWorld */
export interface PropsWorld {
  /** every entity visual incl. cubes and their second halves when they straddle a rift, player avatar on LAYER_AVATAR */
  group: Object3D;
  /** the Bodkin in the player's hands, in camera space; VIEW draws it last on top of the scene */
  viewmodel: Object3D;
  update(dt: number, camera: PerspectiveCamera): void;
  onEvents(ev: SimEvent[]): void;
  setEnvironment(env: Texture | null): void;
  dispose(): void;
}
export type CreateProps = (world: WorldView, stat: StaticWorld, quality: Quality) => PropsWorld;

/** src/render/view/index.ts exports: class GameView implements View { constructor(canvas) } */
export interface View {
  readonly renderer: WebGLRenderer;
  load(world: WorldView, onProgress?: (f: number, what: string) => void): Promise<void>;
  /** call once per animation frame after the sim stepped; world.alpha is set */
  render(dt: number): void;
  onEvents(ev: SimEvent[]): void;
  setQuality(q: Quality): void;
  /** vertical field of view in degrees */
  setFov(deg: number): void;
  /** 0..1 camera shake/bob strength for motion-sensitive players */
  setMotion(amount: number): void;
  /** 0..1 how much the edges of the picture calm down while the view turns fast */
  setComfort(amount: number): void;
  resize(): void;
  unload(): void;
}

/** src/audio/index.ts */
export interface AudioApi {
  /** must be called from a user gesture */
  unlock(): Promise<void>;
  setVolumes(v: { master: number; music: number; sfx: number; voice: number }): void;
  startLevel(world: WorldView): void; stopLevel(): void;
  /** per frame: listener, loops (lasers, funnels, wind while flying), positional through-rift paths */
  update(dt: number): void;
  onEvents(ev: SimEvent[]): void;
  /** plays public/voice/<line>.mp3; resolves when finished; calls onStart with its duration for subtitles */
  say(line: string, onStart?: (seconds: number) => void): Promise<void>;
  stopVoice(): void;
  ui(sound: 'hover' | 'click' | 'back' | 'hint' | 'results' | 'intro'): void;
  menuMusic(on: boolean): void;
}

/** src/story/index.ts: LINES maps line id -> subtitle text + speaker; the audio file is public/voice/<id>.mp3 */
export interface StoryLine { text: string; speaker: 'PLUMB' | 'SYSTEM' }

/** src/ui/index.ts */
export interface UiCallbacks {
  onPlay(levelIndex: number): void; onResume(): void; onRestart(): void; onQuitToMenu(): void; onNext(): void;
  onSettings(s: Settings): void;
  /** shows the opening flight again */
  onArrival?(): void;
  /** plays the ghost demonstration of the solution inside the level */
  onDemo(): void;
  /** co-op: open a room; join one by its code; play a chamber (both go there); leave the room */
  onCoopOpen(): void; onCoopJoin(code: string): void; onCoopPlay(id: string): void; onCoopLeave(): void;
  /** co-op: the invited player has read the invitation and comes in */
  onCoopEnter(): void;
  /** co-op: this player's microphone, or the partner's voice, on or off */
  onVoice(what: 'mic' | 'ears'): void;
}
/** co-op: the two talk to each other, see src/net/voice.ts */
export interface VoiceState {
  /** this player's microphone. asking = the browser waits for an answer; blocked = the answer was no; missing = there is none */
  mic: 'on' | 'off' | 'asking' | 'blocked' | 'missing';
  /** the partner's voice is on */ ears: boolean;
  /** failed = still trying, but it takes long */ line: 'connecting' | 'on' | 'failed';
  /** can the partner be heard, and do they listen; null = nothing known */ mate: { mic: boolean; ears: boolean } | null;
  /** the partner is speaking */ talks: boolean;
  /** the browser makes no sound before the first click */ silent: boolean;
}
/** co-op: what the lobby and the HUD show. The glue hands over a new object whenever something changes */
export interface CoopState {
  phase: 'invited' | 'connecting' | 'waiting' | 'together' | 'lost' | 'failed';   // invited = came by a link, has not said yes; waiting = room open, nobody else yet; lost = we are reconnecting; failed = see `why`
  slot: Slot; code: string; /** the invite link */ link: string;
  /** is the other one connected */ mate: boolean;
  /** round trip to the other one, ms; 0 = unknown */ ping: number;
  /** replaced = this place was opened in another tab */ why?: 'unknown' | 'full' | 'version' | 'busy' | 'offline' | 'replaced';
  levels: CoopDef[]; /** ids of chambers finished together, on this machine */ done: string[];
  /** the other one left for good */ left?: boolean;
  /** the other one is still loading, or has not come back: the chamber waits */ holding?: 'loading' | 'away';
  /** missing = this browser cannot do it */ voice?: VoiceState;
}
export interface Settings {
  /** what the Institute looks like, see level/style.ts */
  style: 'station' | 'acts';
  sensitivity: number; invertY: boolean; fov: number; motion: number; comfort: number; quality: Quality;
  master: number; music: number; sfx: number; /** PLUMB */ voice: number; /** the partner */ mate: number; subtitles: boolean; hintsAuto: boolean;
  /** keyboard layout independent codes, remappable */
  keys: Record<'forward' | 'back' | 'left' | 'right' | 'jump' | 'sprint' | 'use' | 'clear' | 'hint' | 'restart' | 'mark' | 'mic' | 'ears', string>;
}
export interface UiApi {
  readonly settings: Settings;
  showMenu(levels: LevelDef[], progress: Progress): void;
  showLoading(def: LevelDef, f: number, what: string): void;
  /** intro card over the running game, then HUD */
  startLevel(world: WorldView): void;
  update(dt: number): void;
  onEvents(ev: SimEvent[]): void;
  subtitle(line: StoryLine, seconds: number): void;
  pause(on: boolean): void;
  /** H key: reveal hints tier by tier; after the last tier offer the ghost demo */
  hint(): void;
  results(world: WorldView, best: LevelBest | null, hasNext: boolean): void;
  ending(progress: Progress): void;
  /** the last scene: nothing on screen but subtitles and, if given, one line of instruction */
  finale(prompt: string | null): void;
  toast(text: string, /** without waiting for the chamber's card */ now?: boolean): void;
  /** co-op: how long the restart key has been held, 0..1 of what it takes */
  restartHold(part: number): void;
  /** co-op: the key for the microphone or for the partner's voice was pressed in the chamber */
  voice(what: 'mic' | 'ears'): void;
  /** co-op: null = playing alone. Outside a chamber this shows the lobby; inside one it only updates HUD and pause menu */
  coop(state: CoopState | null): void;
  readonly visible: 'menu' | 'loading' | 'game' | 'pause' | 'results' | 'ending';
}
export interface LevelBest { time: number; rifts: number; hints: number; deaths: number }
/** saved in localStorage 'twr.progress' */
export interface Progress { unlocked: number; best: Record<string, LevelBest>; /** has seen the ending */ done?: boolean }
export type CreateUi = (root: HTMLElement, cb: UiCallbacks) => UiApi;
