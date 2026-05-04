import Phaser from 'phaser';
import type { GameSelection } from '../types';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class BriefingScene extends Phaser.Scene {
  private selection?: GameSelection;

  constructor() {
    super('BriefingScene');
  }

  init(selection: GameSelection): void {
    this.selection = selection;
  }

  create(): void {
    if (!this.selection) {
      this.scene.start('MenuScene');
      return;
    }
    const phone = isPhone(this);
    const margin = phone ? 20 : 72;
    const width = phone ? fullWidth(this, margin) : 720;
    const top = safeTop() + (phone ? 34 : 86);
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x11181d).setOrigin(0);
    this.add.text(margin, top, 'Экзамен начался', { fontSize: phone ? '32px' : '44px', color: '#f3f0e8', wordWrap: { width } });
    this.add.text(margin, top + (phone ? 70 : 86), 'Окно эвакуации откроется через 2–5 дней. Точное место неизвестно. Известно только направление: восток. Двигайся, следи за водой, едой, усталостью и перегревом. Другие участники могут быть опаснее зверей.', {
      fontSize: phone ? '17px' : '21px',
      color: '#dce7ef',
      lineSpacing: phone ? 9 : 12,
      wordWrap: { width },
    });
    this.button(margin, Math.min(this.scale.height - 82, top + (phone ? 300 : 330)), phone ? width : 240, 'Начать', () => this.scene.start('GameScene', this.selection));
  }

  private button(x: number, y: number, width: number, text: string, action: () => void): void {
    const rect = this.add.rectangle(x, y, width, 52, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.22);
    const label = this.add.text(x + 18, y + 15, text, { fontSize: '18px', color: '#ffffff' });
    rect.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
  }
}
