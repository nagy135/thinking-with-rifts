import { inOrder } from '../order';
import type { LevelDef } from '../types';
// Every file next to this one that is named lNN-*.ts exports `default` a LevelDef. Play order: ../order.ts
const files = import.meta.glob<{ default: LevelDef }>('./l*.ts', { eager: true });
export const LEVELS: LevelDef[] = inOrder(Object.values(files).map((m) => m.default));
