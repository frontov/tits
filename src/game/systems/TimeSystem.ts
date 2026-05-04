import Phaser from 'phaser';
import { EXAM } from '../data/balance';

export class TimeSystem {
  elapsedSeconds = 0;
  readonly evacuationWindowStartDay = Phaser.Math.Between(2, 5);

  update(deltaSeconds: number): void {
    this.elapsedSeconds += deltaSeconds;
  }

  get day(): number {
    return Math.floor(this.elapsedSeconds / EXAM.dayLengthSeconds) + 1;
  }

  get dayProgress(): number {
    return (this.elapsedSeconds % EXAM.dayLengthSeconds) / EXAM.dayLengthSeconds;
  }

  get hour(): number {
    return Math.floor(this.dayProgress * 24);
  }

  get isNight(): boolean {
    return this.hour < 6 || this.hour >= 19;
  }

  get isExtractionActive(): boolean {
    return this.day > this.evacuationWindowStartDay || (this.day === this.evacuationWindowStartDay && this.hour >= 8);
  }

  get missedExtraction(): boolean {
    return this.day > this.evacuationWindowStartDay + EXAM.graceDays;
  }

  label(): string {
    return `День ${this.day}, ${this.hour.toString().padStart(2, '0')}:00`;
  }
}
