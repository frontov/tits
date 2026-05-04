import Phaser from 'phaser';
import { isShortViewport, safeBottom } from './layout';

export interface MobileInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  interact: boolean;
  attack: boolean;
  rest: boolean;
  sleep: boolean;
  fire: boolean;
}

export class MobileControls {
  readonly state: MobileInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    interact: false,
    attack: false,
    rest: false,
    sleep: false,
    fire: false,
  };

  private readonly buttons: Array<{
    key: keyof MobileInputState;
    anchorX: 'left' | 'right';
    x: number;
    y: number;
    button: Phaser.GameObjects.Arc;
    label: Phaser.GameObjects.Text;
  }> = [];

  constructor(private readonly scene: Phaser.Scene) {
    const controls = [
      { key: 'up', anchorX: 'left', x: 86, y: -154, text: '▲' },
      { key: 'left', anchorX: 'left', x: 38, y: -104, text: '◀' },
      { key: 'down', anchorX: 'left', x: 86, y: -104, text: '▼' },
      { key: 'right', anchorX: 'left', x: 134, y: -104, text: '▶' },
      { key: 'attack', anchorX: 'right', x: -126, y: -144, text: 'X' },
      { key: 'interact', anchorX: 'right', x: -62, y: -130, text: 'E' },
      { key: 'rest', anchorX: 'right', x: -86, y: -70, text: 'Ⅱ' },
      { key: 'sleep', anchorX: 'right', x: -150, y: -78, text: 'Zz' },
      { key: 'fire', anchorX: 'right', x: -28, y: -72, text: '🔥' },
    ] as const;

    controls.forEach((control) => {
      const button = scene.add.circle(control.x, control.y, 31, 0x101418, 0.72).setStrokeStyle(1, 0xffffff, 0.38).setScrollFactor(0).setDepth(1200);
      const label = scene.add.text(control.x, control.y, control.text, { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(1201);
      label.setPosition(button.x, button.y);
      button.setInteractive();
      button.on('pointerdown', () => {
        this.state[control.key] = true;
      });
      button.on('pointerup', () => {
        this.state[control.key] = false;
      });
      button.on('pointerout', () => {
        this.state[control.key] = false;
      });
      button.on('pointerupoutside', () => {
        this.state[control.key] = false;
      });
      this.buttons.push({ ...control, button, label });
    });
    scene.input.on('pointerup', () => this.releaseTransient());
    scene.scale.on('resize', this.layout, this);
    this.layout();
  }

  private layout(): void {
    const compact = this.scene.scale.width < 390;
    const short = isShortViewport(this.scene);
    const radius = short || compact ? 27 : 31;
    const fontSize = short || compact ? 18 : 20;
    const bottomPad = safeBottom() + (short ? 16 : compact ? 18 : 22);
    const scale = short ? 0.76 : compact ? 0.88 : 1;
    this.buttons.forEach((control) => {
      const offsetX = control.anchorX === 'right' ? control.x * scale : control.x * scale;
      const offsetY = control.y * scale;
      const x = control.anchorX === 'right' ? this.scene.scale.width + offsetX : offsetX;
      const y = this.scene.scale.height + offsetY - bottomPad;
      control.button.setRadius(radius);
      control.button.setPosition(x, y);
      control.label.setPosition(x, y).setFontSize(fontSize);
    });
  }

  private releaseTransient(): void {
    this.state.interact = false;
    this.state.attack = false;
    this.state.fire = false;
  }
}
