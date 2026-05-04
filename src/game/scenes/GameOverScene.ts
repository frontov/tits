import Phaser from 'phaser';
import type { RunResult } from '../types';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class GameOverScene extends Phaser.Scene {
  private result?: RunResult;

  constructor() {
    super('GameOverScene');
  }

  init(result: RunResult): void {
    this.result = result;
  }

  create(): void {
    const phone = isPhone(this);
    const margin = phone ? 20 : 72;
    const width = phone ? fullWidth(this, margin) : 760;
    const top = phone ? safeTop() + 34 : 92;
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x21161a).setOrigin(0);
    this.add.text(margin, top, 'Экзамен провален', { fontSize: phone ? '34px' : '44px', color: '#ffb4a2', wordWrap: { width } });
    this.add.text(margin + 4, top + (phone ? 68 : 74), this.result?.reason ?? 'Ты не пережил испытание.', { fontSize: phone ? '18px' : '22px', color: '#f3f0e8', wordWrap: { width } });
    this.add.text(margin + 4, top + (phone ? 126 : 128), `День: ${this.result?.day ?? 1}\nСобрано ресурсов: ${this.result?.stats.resourcesCollected ?? 0}\nДобыто животных: ${this.result?.stats.animalsKilled ?? 0}\nКостров: ${this.result?.stats.campfiresBuilt ?? 0}\nСтолкновений: ${this.result?.stats.attacks ?? 0}`, {
      fontSize: phone ? '16px' : '18px',
      color: '#dce7ef',
      lineSpacing: 8,
    });
    this.add.text(margin + 4, top + (phone ? 292 : 292), 'Режим сбоя — полная версия: окно эвакуации не открывается, участники остаются на планете, появляются группы, лагеря, обмен, конфликты и строительство общины.', {
      fontSize: phone ? '13px' : '15px',
      color: '#ffcf99',
      lineSpacing: 6,
      wordWrap: { width },
    });
    this.button(margin, top + (phone ? 410 : 402), phone ? width : 260, 'Попробовать снова', () => this.scene.start('CharacterSelectScene', { reset: true }));
    this.button(margin, top + (phone ? 474 : 466), phone ? width : 260, 'В меню', () => this.scene.start('MenuScene'));
  }

  private button(x: number, y: number, width: number, text: string, action: () => void): void {
    const rect = this.add.rectangle(x, y, width, 52, 0x7d3f35).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.2);
    const label = this.add.text(x + 18, y + 15, text, { fontSize: '18px', color: '#ffffff' });
    rect.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
  }
}
