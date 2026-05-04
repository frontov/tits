import type { CharacterDefinition, CharacterId } from './data/characters';
import type { ItemId } from './data/items';

export interface GameStats {
  resourcesCollected: number;
  attacks: number;
  animalsKilled: number;
  campfiresBuilt: number;
}

export interface GameSelection {
  characterId: CharacterId;
  items: ItemId[];
}

export interface RunResult {
  character: CharacterDefinition;
  items: ItemId[];
  stats: GameStats;
  day: number;
  reason?: string;
}

export interface SurvivalState {
  health: number;
  maxHealth: number;
  hunger: number;
  thirst: number;
  fatigue: number;
  heat: number;
}

export type ResourceKind = 'water' | 'food' | 'heal' | 'shade';
