import rootsFile from '../../../content/roots.json';
import type { Root } from './types';

/** All roots and affixes (content/roots.json), in the file's order. Small, so bundled. */
export const ROOTS = rootsFile as unknown as Root[];

export const rootById = new Map(ROOTS.map((r) => [r.id, r]));
