import type { LevelDef } from '../types';
// Every file next to this one that is named lNN-*.ts exports `default` a LevelDef.
const files = import.meta.glob<{ default: LevelDef }>('./l*.ts', { eager: true });
export const LEVELS: LevelDef[] = Object.values(files).map((m) => m.default).sort((a, b) => a.index - b.index);
