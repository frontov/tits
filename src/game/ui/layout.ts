import Phaser from 'phaser';

export function isPhone(scene: Phaser.Scene): boolean {
  return scene.scale.width < 700 || scene.scale.height < 520;
}

export function isShortViewport(scene: Phaser.Scene): boolean {
  return scene.scale.height < 430;
}

export function safeTop(): number {
  return Math.max(12, cssPixel('--safe-area-top'));
}

export function safeBottom(): number {
  return Math.max(16, cssPixel('--safe-area-bottom'));
}

export function fullWidth(scene: Phaser.Scene, margin = 18): number {
  return Math.max(0, scene.scale.width - margin * 2);
}

export function fitTextSize(scene: Phaser.Scene, desktop: number, phone: number): string {
  return `${isPhone(scene) ? phone : desktop}px`;
}

function cssPixel(name: string): number {
  if (typeof window === 'undefined') {
    return 0;
  }
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
