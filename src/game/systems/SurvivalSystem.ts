import Phaser from 'phaser';
import { SURVIVAL } from '../data/balance';
import type { CharacterDefinition } from '../data/characters';
import type { SurvivalState } from '../types';
import { InventorySystem } from './InventorySystem';
import { TimeSystem } from './TimeSystem';

export class SurvivalSystem {
  readonly state: SurvivalState;

  constructor(
    private readonly character: CharacterDefinition,
    private readonly inventory: InventorySystem,
  ) {
    this.state = {
      health: character.maxHealth,
      maxHealth: character.maxHealth,
      hunger: 100,
      thirst: 100,
      fatigue: 0,
      heat: 0,
    };

  }

  update(deltaSeconds: number, moving: boolean, resting: boolean, sleeping: boolean, inShade: boolean, time: TimeSystem): string | undefined {
    const canteenFactor = this.inventory.has('canteen') ? 0.8 : 1;
    const multitoolFactor = this.inventory.has('multitool') ? 0.9 : 1;
    const thirstDrain = (time.isNight ? SURVIVAL.thirstNightDrain : SURVIVAL.thirstDayDrain) * this.character.thirstMultiplier * canteenFactor;
    this.state.thirst = this.clamp(this.state.thirst - thirstDrain * deltaSeconds * multitoolFactor);
    this.state.hunger = this.clamp(this.state.hunger - SURVIVAL.hungerDrain * this.character.hungerMultiplier * deltaSeconds * multitoolFactor);

    if (sleeping) {
      this.state.fatigue = this.clamp(this.state.fatigue - SURVIVAL.fatigueSleepRecovery * deltaSeconds);
    } else if (resting) {
      this.state.fatigue = this.clamp(this.state.fatigue - SURVIVAL.fatigueRestRecovery * deltaSeconds);
    } else if (moving) {
      this.state.fatigue = this.clamp(this.state.fatigue + SURVIVAL.fatigueMoveGain * this.character.fatigueMultiplier * deltaSeconds);
    } else {
      this.state.fatigue = this.clamp(this.state.fatigue - SURVIVAL.fatigueIdleRecovery * deltaSeconds);
    }

    if (inShade) {
      this.state.heat = this.clamp(this.state.heat - SURVIVAL.heatShadeRecovery * deltaSeconds);
    } else if (time.isNight) {
      this.state.heat = this.clamp(this.state.heat - SURVIVAL.heatNightRecovery * deltaSeconds);
    } else {
      this.state.heat = this.clamp(this.state.heat + SURVIVAL.heatDayOpenGain * deltaSeconds);
    }

    let warning: string | undefined;
    if (this.state.thirst <= 0) {
      this.state.health = this.clamp(this.state.health - SURVIVAL.healthDehydrationLoss * deltaSeconds, this.state.maxHealth);
      warning = 'Жажда истощает тебя';
    }
    if (this.state.hunger <= 0) {
      this.state.health = this.clamp(this.state.health - SURVIVAL.healthStarvingLoss * deltaSeconds, this.state.maxHealth);
      warning = 'Голод забирает силы';
    }
    if (this.state.heat >= 100) {
      this.state.health = this.clamp(this.state.health - SURVIVAL.healthOverheatLoss * deltaSeconds, this.state.maxHealth);
      warning = 'Перегрев становится опасным';
    }

    return warning;
  }

  applyWater(): void {
    this.state.thirst = this.clamp(this.state.thirst + (this.inventory.has('backpack') ? 42 : 34));
  }

  spendWater(amount: number): void {
    this.state.thirst = this.clamp(this.state.thirst - amount);
  }

  applyFood(): void {
    this.state.hunger = this.clamp(this.state.hunger + (this.inventory.has('backpack') ? 34 : 26));
  }

  applyCarriedFood(): void {
    this.state.hunger = this.clamp(this.state.hunger + 30);
  }

  applyHeal(): void {
    this.state.health = this.clamp(this.state.health + 30, this.state.maxHealth);
  }

  applyMedkit(): void {
    this.state.health = this.clamp(this.state.health + 35, this.state.maxHealth);
  }

  damage(amount: number): void {
    this.state.health = this.clamp(this.state.health - amount, this.state.maxHealth);
  }

  private clamp(value: number, max = 100): number {
    return Phaser.Math.Clamp(value, 0, max);
  }
}
