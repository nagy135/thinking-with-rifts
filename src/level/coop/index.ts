import type { CoopDef } from '../types';
// Chambers for two: every file next to this one that is named mNN-*.ts exports `default` a CoopDef (see coopLevel in ../types.ts). Played in the order of their names.
const files = import.meta.glob<{ default: CoopDef }>('./m*.ts', { eager: true });
export const COOP: CoopDef[] = Object.keys(files).sort().map((k, i) => { const d = files[k].default; d.index = i + 1; return d; });
