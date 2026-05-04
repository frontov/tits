import Phaser from 'phaser';
import type { SurvivalState } from '../types';
import { TimeSystem } from '../systems/TimeSystem';
import { isPhone, isShortViewport, safeBottom, safeTop } from './layout';

interface Bar {
  label: Phaser.GameObjects.Text;
  fill: Phaser.GameObjects.Rectangle;
}

export class Hud {
  private readonly bars = new Map<string, Bar>();
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly goalText: Phaser.GameObjects.Text;
  private readonly objectiveText: Phaser.GameObjects.Text;
  private readonly compassText: Phaser.GameObjects.Text;
  private readonly messageText: Phaser.GameObjects.Text;
  private readonly logTexts: Phaser.GameObjects.Text[] = [];
  private readonly panel: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly tracks: Phaser.GameObjects.Rectangle[] = [];
  private readonly log: string[] = [];
  private barWidth = 160;
  private messageUntil = 0;
  private currentTimeLabel = '00:00';

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = scene.add.container(16, 14).setScrollFactor(0).setDepth(1000);
    this.bg = scene.add.rectangle(0, 0, 310, 178, 0x101418, 0.74).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.16);
    this.panel.add(this.bg);

    const names = ['health', 'hunger', 'thirst', 'fatigue', 'heat'];
    const labels = ['Здоровье', 'Голод', 'Жажда', 'Усталость', 'Перегрев'];
    names.forEach((name, index) => {
      const y = 10 + index * 22;
      const label = scene.add.text(12, y - 3, labels[index], { fontSize: '12px', color: '#f3f0e8' });
      const track = scene.add.rectangle(118, y + 5, this.barWidth, 10, 0x26313a).setOrigin(0, 0.5);
      const fill = scene.add.rectangle(118, y + 5, this.barWidth, 10, 0x67e076).setOrigin(0, 0.5);
      this.panel.add([label, track, fill]);
      this.bars.set(name, { label, fill });
      this.labels.push(label);
      this.tracks.push(track);
    });

    this.timeText = scene.add.text(12, 124, '', { fontSize: '12px', color: '#dce7ef' });
    this.goalText = scene.add.text(12, 140, 'Цель: двигаться на восток до окна эвакуации', { fontSize: '12px', color: '#f3f0e8' });
    this.objectiveText = scene.add.text(12, 156, 'Эвакуация: восток', { fontSize: '12px', color: '#ffd166' });
    this.compassText = scene.add.text(12, 172, 'Восток →', { fontSize: '13px', color: '#b8e986', fontStyle: '700' });
    this.panel.add([this.timeText, this.goalText, this.objectiveText, this.compassText]);
    this.messageText = scene.add.text(16, 210, 'E — взаимодействовать рядом. X — атака или защита.', {
      fontSize: '16px',
      color: '#ffffff',
      backgroundColor: 'rgba(16,20,24,0.72)',
      padding: { x: 10, y: 8 },
    }).setScrollFactor(0).setDepth(1000);
    for (let i = 0; i < 4; i += 1) {
      const entry = scene.add.text(16, 0, '', { fontSize: '12px', color: '#b9c6ce', backgroundColor: 'rgba(16,20,24,0.58)', padding: { x: 7, y: 4 } }).setScrollFactor(0).setDepth(999).setAlpha(0.88);
      this.logTexts.push(entry);
    }
    this.layout();
    scene.scale.on('resize', this.layout, this);
  }

  update(state: SurvivalState, time: TimeSystem, extractionActive: boolean): void {
    this.currentTimeLabel = time.label();
    this.setBar('health', state.health / state.maxHealth, this.goodBadColor(state.health / state.maxHealth));
    this.setBar('hunger', state.hunger / 100, this.goodBadColor(state.hunger / 100));
    this.setBar('thirst', state.thirst / 100, this.goodBadColor(state.thirst / 100));
    this.setBar('fatigue', state.fatigue / 100, this.badHighColor(state.fatigue / 100));
    this.setBar('heat', state.heat / 100, this.badHighColor(state.heat / 100));
    this.timeText.setText(time.label());
    this.objectiveText.setText(extractionActive ? 'Эвакуация: окно открыто. Ищи точку на востоке.' : 'Эвакуация: восток. Окно ещё закрыто.');

    if (this.scene.time.now > this.messageUntil) {
      this.messageText.setAlpha(0);
    }
  }

  showMessage(message: string, duration = 3200): void {
    this.messageText.setText(message).setAlpha(1);
    this.pushLog(message);
    this.messageUntil = this.scene.time.now + duration;
  }

  setWestWarning(active: boolean): void {
    this.compassText.setText(active ? 'Ты удаляешься от предполагаемой зоны эвакуации.' : 'Восток →');
    this.compassText.setColor(active ? '#ffb4a2' : '#b8e986');
  }

  private setBar(name: string, ratio: number, color: number): void {
    const bar = this.bars.get(name);
    if (!bar) {
      return;
    }
    bar.fill.width = this.barWidth * Phaser.Math.Clamp(ratio, 0, 1);
    bar.fill.setFillStyle(color);
  }

  private goodBadColor(ratio: number): number {
    if (ratio <= 0.3) {
      return 0xff5d5d;
    }
    if (ratio <= 0.7) {
      return 0xffc857;
    }
    return 0x67e076;
  }

  private badHighColor(ratio: number): number {
    if (ratio >= 0.7) {
      return 0xff5d5d;
    }
    if (ratio >= 0.3) {
      return 0xffc857;
    }
    return 0x67e076;
  }

  private pushLog(message: string): void {
    const entry = `${this.currentTimeLabel.replace('День ', 'Д')} — ${message}`;
    if (this.log[0] === entry) {
      return;
    }
    this.log.unshift(entry);
    this.log.splice(4);
    this.logTexts.forEach((text, index) => text.setText(this.log[index] ?? '').setAlpha(this.log[index] ? 0.88 : 0));
  }

  private layout(): void {
    const phone = isPhone(this.scene);
    const short = phone && isShortViewport(this.scene);
    const x = phone ? 10 : 16;
    const y = phone ? safeTop() : 14;
    const panelWidth = short ? Math.min(236, this.scene.scale.width - 20) : phone ? Math.min(292, this.scene.scale.width - 20) : 310;
    this.barWidth = short ? Math.max(80, panelWidth - 128) : phone ? Math.max(112, panelWidth - 138) : 160;
    this.panel.setPosition(x, y);
    this.bg.setSize(panelWidth, short ? 174 : phone ? 194 : 204);
    this.labels.forEach((label) => label.setFontSize(short ? 12 : 13));
    this.tracks.forEach((track) => {
      track.x = short ? 106 : 118;
    });
    this.bars.forEach((bar) => {
      bar.fill.x = short ? 106 : 118;
    });
    this.timeText.setPosition(12, short ? 118 : 124).setFontSize(12);
    this.goalText.setPosition(12, short ? 134 : 140).setFontSize(short ? 11 : 12).setWordWrapWidth(panelWidth - 24);
    this.objectiveText.setPosition(12, short ? 150 : 156).setFontSize(short ? 11 : 12).setWordWrapWidth(panelWidth - 24);
    this.compassText.setPosition(12, short ? 166 : 174).setFontSize(short ? 12 : 13).setWordWrapWidth(panelWidth - 24);

    const messageWidth = short
      ? Math.max(210, this.scene.scale.width - panelWidth - x * 3)
      : Math.max(240, this.scene.scale.width - x * 2);
    const messageX = short ? x * 2 + panelWidth : x;
    const messageY = short ? y : phone ? y + this.bg.height + 10 : 204;
    this.messageText.setPosition(messageX, Math.min(messageY, this.scene.scale.height - safeBottom() - 58));
    this.messageText.setWordWrapWidth(messageWidth);
    this.messageText.setFontSize(short ? 13 : 16);
    this.logTexts.forEach((text, index) => {
      text.setPosition(x, this.messageText.y + 56 + index * (short ? 22 : 25));
      text.setWordWrapWidth(Math.min(panelWidth + 30, this.scene.scale.width - x * 2));
      text.setFontSize(short ? 10 : 12);
    });
  }
}
