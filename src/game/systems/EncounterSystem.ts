import Phaser from 'phaser';
import type { CharacterDefinition } from '../data/characters';
import { InventorySystem } from './InventorySystem';

export type StudentOutcome = 'ignore' | 'flee' | 'attack';

export class EncounterSystem {
  constructor(
    private readonly character: CharacterDefinition,
    private readonly inventory: InventorySystem,
  ) {}

  studentOutcome(): StudentOutcome {
    const risk = Math.max(0, this.inventory.totalRisk());
    const attackChance = Phaser.Math.Clamp(0.16 + risk * 0.055 - this.character.cautionBonus - (this.inventory.has('camouflage') ? 0.14 : 0), 0.04, 0.68);
    const roll = Math.random();
    if (roll < attackChance) {
      return 'attack';
    }
    if (roll < attackChance + 0.28) {
      return 'flee';
    }
    return 'ignore';
  }

  defenseChance(): number {
    return Phaser.Math.Clamp(0.34 + this.character.combatBonus + (this.inventory.has('knife') ? 0.24 : 0), 0.1, 0.86);
  }
}
