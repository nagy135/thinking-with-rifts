// What goes over the wire. The relay (server/) knows only the control frames; everything between the two players is opaque to it.
import type { RiftId, Slot, Vec3 } from '../level/types';

/** raise it when old and new pages cannot play together any more */
export const PROTOCOL = 2;

/** Control frames are JSON text starting with "{". Client to relay: */
export type ToRelay =
  | { t: 'create'; v: number }
  | { t: 'join'; v: number; code: string }
  /** after a broken line, or after the relay was restarted: the same place in the same room. An unknown room is opened again under its old code */
  | { t: 'back'; v: number; code: string; slot: Slot; key: string }
  /** for good: the place is free for whoever opens the link next */
  | { t: 'leave' }
  | { t: 'ping'; n: number };
/** helps two browsers to find a way to each other for their voices, see src/net/voice.ts. Laid out like RTCIceServer */
export interface IceServer { urls: string[]; username?: string; credential?: string }
/** Relay to client: */
export type FromRelay =
  | { t: 'room'; code: string; slot: Slot; /** secret of this place, for `back` */ key: string; /** missing where none are set up; good for some hours */ ice?: IceServer[] }
  | { t: 'no'; why: 'unknown' | 'full' | 'version' | 'busy' }
  /** the other place was taken or left; also sent right after `room` */
  | { t: 'peer'; on: boolean; /** it left for good */ left?: boolean }
  | { t: 'pong'; n: number };

/** Frames that start with this character are handed to the other player as they are */
export const RELAYED = '~';
/** Player to player (JSON after RELAYED). `e` = number of the chamber's run, at least the clock's milliseconds when it began, so that it never comes twice: words from an older run are dropped */
export type ToMate =
  /** first word after every (re)connection: the run this page is in, 0 = none. `build` = the code it runs, both must be the same. `me` = who sits here, another one if somebody new took the place. `reply` = answers one */
  | { k: 'hello'; e: number; level?: string; build: string; me?: string; reply?: boolean }
  /** `by` = who chose it; missing when a page that has lost its memory is the reason */
  | { k: 'start'; level: string; e: number; by?: Slot }
  /** in the chamber. `w` tells one world from the next: after a reload it is another one that knows nothing */
  | { k: 'ready'; e: number; w: string }
  /** slot 1 wants this chamber. `e` = the run it was in: slot 0 ignores a wish that a new run has overtaken */
  | { k: 'ask'; level: string; e: number }
  /** from slot 0: both are in the lobby, and this is the number to go on from. From slot 1: a wish */
  | { k: 'lobby'; e: number }
  | { k: 'echo'; n: number; back?: boolean }
  /** voice: who can be heard and who listens. `id` = this page, another one after a reload. `hi` = first word after every (re)connection, `reply` = answers one. `lost` = this call broke down */
  | { k: 'voice'; id: string; mic: boolean; ears: boolean; hi?: boolean; reply?: boolean; lost?: number }
  /** sets up call number `n` between two pages */
  | { k: 'call'; id: string; to: string; n: number; sdp?: { type: string; sdp: string }; ice?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null; usernameFragment?: string | null } }
  | { k: 'w'; e: number; w: string; f: Frame };

/** One player's part of a chamber, about 30 times a second. Numbers are rounded, positions in metres. */
export interface Frame {
  /** sender's chamber time, seconds */ t: number;
  p: [x: number, y: number, z: number, vx: number, vy: number, vz: number, down: number, yaw: number, pitch: number, qx: number, qy: number, qz: number, qw: number, flags: number, h: number, hops: number];
  /** standing on this mover: p's position is relative to its centre */ on?: string;
  hold?: string;
  /** counted so far in this world: rifts, falls, seconds, hints read in the first and in the second half (those of both players) */ n: number[];
  /** rifts whose state changed (all of them now and then): [id, seq, slot, open, pos, normal, up, host] */
  r?: [RiftId, number, Slot, 0 | 1, Vec3, Vec3, Vec3, string | null][];
  /** cubes this player answers for: [index, seq, alive, held, x, y, z, qx, qy, qz, qw, vx, vy, vz, down, hops] */
  c?: number[][];
  /** slot 0 only: every sensor and memory of the chamber, see SENSORS in src/sim/coop.ts, then position, direction and pause of every mover */ s?: number[];
  /** slot 1 only: pedestals pressed and the like */ u?: string[];
  /** things to see and hear */ v?: unknown[];
  /** slot 0 only: the chamber is finished. The result for both, laid out like `n` */ done?: number[];
}
