import Phaser from 'phaser';
import { ITEMS } from '../data/items';
import type { RunResult } from '../types';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class VictoryScene extends Phaser.Scene {
  private result?: RunResult;

  constructor() {
    super('VictoryScene');
  }

  init(result: RunResult): void {
    this.result = result;
  }

  create(): void {
    const remaining = this.result?.items.map((id) => ITEMS.find((item) => item.id === id)?.name).filter(Boolean).join(', ') || 'ничего';
    const phone = isPhone(this);
    const margin = phone ? 20 : 72;
    const width = phone ? fullWidth(this, margin) : 780;
    const top = phone ? safeTop() + 34 : 92;
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x10221c).setOrigin(0);
    this.add.text(margin, top, 'Ты добрался до окна эвакуации', { fontSize: phone ? '30px' : '42px', color: '#b8e986', wordWrap: { width } });
    this.add.text(margin + 4, top + (phone ? 72 : 70), `Ты выжил, но экзамен только начинается. В полной версии сбой системы оставит участников здесь надолго.`, { fontSize: phone ? '16px' : '21px', color: '#f3f0e8', lineSpacing: 8, wordWrap: { width } });
    this.add.text(margin + 4, top + (phone ? 128 : 128), `Персонаж: ${this.result?.character.name ?? 'студент'}\nСобрано ресурсов: ${this.result?.stats.resourcesCollected ?? 0}\nДобыто животных: ${this.result?.stats.animalsKilled ?? 0}\nКостров: ${this.result?.stats.campfiresBuilt ?? 0}\nСтолкновений: ${this.result?.stats.attacks ?? 0}\nОсталось снаряжение: ${remaining}`, {
      fontSize: phone ? '15px' : '18px',
      color: '#dce7ef',
      lineSpacing: 8,
      wordWrap: { width },
    });
    this.add.text(margin + 4, top + (phone ? 344 : 338), 'Режим сбоя — полная версия: окно эвакуации не открывается, участники остаются на планете, появляются группы, лагеря, обмен, конфликты и строительство общины.', {
      fontSize: phone ? '13px' : '15px',
      color: '#ffcf99',
      lineSpacing: 6,
      wordWrap: { width },
    });
    this.button(margin, top + (phone ? 462 : 454), phone ? width : 230, 'Играть снова', () => this.scene.start('CharacterSelectScene', { reset: true }));
    this.button(margin, top + (phone ? 526 : 518), phone ? width : 230, 'В меню', () => this.scene.start('MenuScene'));
  }

  private button(x: number, y: number, width: number, text: string, action: () => void): void {
    const rect = this.add.rectangle(x, y, width, 52, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.2);
    const label = this.add.text(x + 18, y + 15, text, { fontSize: '18px', color: '#ffffff' });
    rect.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
  }
}
