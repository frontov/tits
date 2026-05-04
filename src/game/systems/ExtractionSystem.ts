import Phaser from 'phaser';
import { WORLD } from '../data/balance';
import { TimeSystem } from './TimeSystem';

export class ExtractionSystem {
  isInside(x: number, y: number): boolean {
    return Phaser.Math.Distance.Between(x, y, WORLD.extractionX, WORLD.extractionY) <= WORLD.extractionRadius;
  }

  status(time: TimeSystem): 'inactive' | 'active' | 'missed' {
    if (time.missedExtraction) {
      return 'missed';
    }
    return time.isExtractionActive ? 'active' : 'inactive';
  }
}
