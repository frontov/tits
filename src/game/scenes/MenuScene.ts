import Phaser from 'phaser';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create(): void {
    const phone = isPhone(this);
    const margin = phone ? 22 : 72;
    const buttonWidth = phone ? fullWidth(this, margin) : 300;
    const top = phone ? safeTop() + 34 : 78;
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x182026).setOrigin(0);
    this.add.text(margin, top, 'Туннель в небе', { fontSize: phone ? '36px' : '48px', color: '#f3f0e8', fontStyle: '700', wordWrap: { width: buttonWidth } });
    this.add.text(margin + 2, top + (phone ? 52 : 62), 'Экзамен на выживание: демо', { fontSize: phone ? '17px' : '20px', color: '#9fb0bd' });
    const introY = top + (phone ? 88 : 104);
    this.add.text(margin, introY, 'Ты участник экзамена на выживание. Эвакуация будет где-то на востоке через несколько дней. Нужно выжить, не потеряться и добраться до окна эвакуации.', {
      fontSize: phone ? '15px' : '17px',
      color: '#dce7ef',
      lineSpacing: 7,
      wordWrap: { width: phone ? buttonWidth : 560 },
    });
    const buttonTop = top + (phone ? 214 : 230);
    this.addButton(margin, buttonTop, buttonWidth, 'Новая игра', () => this.scene.start('CharacterSelectScene', { reset: true }));
    this.addButton(margin, buttonTop + 66, buttonWidth, 'Режим сбоя — скоро', () => undefined, false);
    this.add.text(margin + 4, buttonTop + 123, 'Полный режим с долгим выживанием и общиной появится позже.', {
      fontSize: phone ? '12px' : '13px',
      color: '#8fa0ab',
      wordWrap: { width: buttonWidth },
    });
    this.addButton(margin, buttonTop + 150, buttonWidth, 'Управление', () => this.scene.start('ControlsScene'));
  }

  private addButton(x: number, y: number, width: number, text: string, action: () => void, enabled = true): void {
    const color = enabled ? 0x2d7d66 : 0x3a4147;
    const button = this.add.rectangle(x, y, width, 52, color).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.18);
    const label = this.add.text(x + 18, y + 15, text, { fontSize: '18px', color: enabled ? '#ffffff' : '#9aa4aa' });
    if (enabled) {
      button.setInteractive({ useHandCursor: true }).on('pointerdown', action);
      label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    }
  }
}
