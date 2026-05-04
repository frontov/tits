import Phaser from 'phaser';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class ControlsScene extends Phaser.Scene {
  constructor() {
    super('ControlsScene');
  }

  create(): void {
    const phone = isPhone(this);
    const margin = phone ? 20 : 72;
    const width = phone ? fullWidth(this, margin) : 620;
    const top = safeTop() + (phone ? 26 : 62);

    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x142027).setOrigin(0);
    this.add.text(margin, top, 'Управление', { fontSize: phone ? '30px' : '40px', color: '#f3f0e8', wordWrap: { width } });
    this.add.text(margin, top + (phone ? 56 : 72), [
      'Стрелки / джойстик — движение',
      'X / F — атака / защита от ближайшей угрозы',
      'E — взаимодействие с объектами рядом',
      'Zz / Z — сон',
      'Огонь / C — развести костёр',
      'II / Esc — пауза',
    ].join('\n'), {
      fontSize: phone ? '17px' : '20px',
      color: '#dce7ef',
      lineSpacing: phone ? 12 : 14,
      wordWrap: { width },
    });
    this.add.text(margin, top + (phone ? 250 : 302), 'Цель демо: выжить до окна эвакуации и двигаться на восток.', {
      fontSize: phone ? '15px' : '17px',
      color: '#ffd166',
      lineSpacing: 8,
      wordWrap: { width },
    });
    this.button(margin, Math.min(this.scale.height - 78, top + (phone ? 360 : 420)), phone ? width : 240, 'Назад', () => this.scene.start('MenuScene'));
  }

  private button(x: number, y: number, width: number, text: string, action: () => void): void {
    const rect = this.add.rectangle(x, y, width, 52, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.2);
    const label = this.add.text(x + 18, y + 15, text, { fontSize: '18px', color: '#ffffff' });
    rect.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
  }
}
