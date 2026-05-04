import Phaser from 'phaser';
import { CHARACTERS, type CharacterId } from '../data/characters';
import { EQUIPMENT_BUDGET } from '../data/balance';
import { ITEMS, type ItemId } from '../data/items';
import { fullWidth, isPhone, safeTop } from '../ui/layout';

export class CharacterSelectScene extends Phaser.Scene {
  private selectedCharacter: CharacterId = 'enduring';
  private readonly selectedItems = new Set<ItemId>();
  private budgetText?: Phaser.GameObjects.Text;
  private startButton?: Phaser.GameObjects.Rectangle;
  private content?: Phaser.GameObjects.Container;
  private maxScrollY = 0;
  private pointerStartY = 0;
  private cameraStartY = 0;
  private dragging = false;
  private movedForTap = false;
  private scrollHandlersInstalled = false;

  constructor() {
    super('CharacterSelectScene');
  }

  init(data?: { reset?: boolean }): void {
    if (data?.reset) {
      this.selectedCharacter = 'enduring';
      this.selectedItems.clear();
    }
  }

  create(): void {
    this.installScrollHandlers();
    this.draw();
  }

  private draw(): void {
    this.content?.destroy(true);
    this.content = this.add.container(0, 0);
    const phone = isPhone(this);
    const previousScrollY = this.cameras.main.scrollY;
    if (phone) {
      this.createPhoneLayout();
      this.cameras.main.setScroll(0, Phaser.Math.Clamp(previousScrollY, 0, this.maxScrollY));
      return;
    }

    this.maxScrollY = 0;
    this.cameras.main.setBounds(0, 0, this.scale.width, this.scale.height).setScroll(0, 0);
    this.addToContent(this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x11181d).setOrigin(0));
    this.addToContent(this.add.text(44, 34, 'Выбор участника и снаряжения', { fontSize: '30px', color: '#f3f0e8' }));
    this.addToContent(this.add.text(46, 78, 'Чем ценнее снаряжение, тем выше шанс, что другие участники попробуют тебя ограбить.', { fontSize: '16px', color: '#aebac2', wordWrap: { width: 850 } }));

    CHARACTERS.forEach((character, index) => {
      const x = 46 + index * 350;
      const selected = character.id === this.selectedCharacter;
      const card = this.add.rectangle(x, 124, 318, 184, selected ? 0x274d45 : 0x1c252b).setOrigin(0).setStrokeStyle(selected ? 3 : 1, selected ? 0xffd166 : 0xffffff, selected ? 0.95 : 0.16);
      this.addToContent(card);
      this.addToContent(this.add.text(x + 16, 140, character.name, { fontSize: '22px', color: '#ffffff' }));
      this.addToContent(this.add.text(x + 16, 176, `Плюсы:\n${character.pluses.map((entry) => `+ ${entry}`).join('\n')}`, { fontSize: '14px', color: '#b8e986', lineSpacing: 4, wordWrap: { width: 280 } }));
      this.addToContent(this.add.text(x + 16, 246, `Минус: ${character.minuses[0]}`, { fontSize: '14px', color: '#ffb4a2', wordWrap: { width: 280 } }));
      this.bindTap(card, () => {
        this.selectedCharacter = character.id;
        this.draw();
      });
    });

    this.addToContent(this.add.text(46, 338, 'Снаряжение', { fontSize: '24px', color: '#f3f0e8' }));
    ITEMS.forEach((item, index) => {
      const row = Math.floor(index / 2);
      const col = index % 2;
      const x = 46 + col * 540;
      const y = 384 + row * 76;
      const selected = this.selectedItems.has(item.id);
      const rect = this.add.rectangle(x, y, 500, 58, selected ? 0x2d584d : 0x1b242a).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.14);
      this.addToContent(rect);
      this.addToContent(this.add.text(x + 14, y + 9, `${selected ? '✓ ' : ''}${item.name} (${item.cost})`, { fontSize: '17px', color: '#ffffff' }));
      this.addToContent(this.add.text(x + 224, y + 9, `Риск ${item.risk > 0 ? '+' : ''}${item.risk}`, { fontSize: '15px', color: item.risk > 0 ? '#ffb4a2' : '#b8e986' }));
      this.addToContent(this.add.text(x + 14, y + 32, item.effect, { fontSize: '14px', color: '#b9c6ce' }));
      this.bindTap(rect, () => this.toggleItem(item.id));
    });

    this.budgetText = this.add.text(46, 632, '', { fontSize: '18px', color: '#ffd166' });
    this.addToContent(this.budgetText);
    this.startButton = this.add.rectangle(890, 622, 250, 52, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.2);
    const startLabel = this.add.text(918, 638, 'Начать экзамен', { fontSize: '18px', color: '#ffffff' });
    this.addToContent(this.startButton);
    this.addToContent(startLabel);
    this.bindTap(this.startButton, () => this.startBriefing());
    this.bindTap(startLabel, () => this.startBriefing());
    this.addToContent(this.add.text(46, 696, 'Окно эвакуации откроется не сразу. Восток — главное направление.', { fontSize: '14px', color: '#8fa0ab' }));
    this.refreshBudget();
  }

  private createPhoneLayout(): void {
    const compact = this.scale.height < 640;
    const margin = compact ? 14 : 16;
    const width = fullWidth(this, margin);
    const top = safeTop() + (compact ? 4 : 10);
    const characterStep = compact ? 88 : 96;
    const characterHeight = compact ? 80 : 88;
    const itemStep = compact ? 48 : 52;
    const itemHeight = compact ? 42 : 46;
    const itemsTop = top + (compact ? 326 : 370);

    const contentHeight = Math.max(this.scale.height, itemsTop + (compact ? 412 : 454));
    this.maxScrollY = Math.max(0, contentHeight - this.scale.height);
    this.cameras.main.setBounds(0, 0, this.scale.width, contentHeight);

    this.addToContent(this.add.rectangle(0, 0, this.scale.width, contentHeight, 0x11181d).setOrigin(0));
    this.addToContent(this.add.text(margin, top, 'Участник', { fontSize: compact ? '22px' : '24px', color: '#f3f0e8' }));
    this.addToContent(this.add.text(margin, top + (compact ? 27 : 31), 'Ценное снаряжение повышает риск ограбления.', {
      fontSize: compact ? '12px' : '13px',
      color: '#aebac2',
      wordWrap: { width },
    }));

    CHARACTERS.forEach((character, index) => {
      const y = top + (compact ? 54 : 64) + index * characterStep;
      const selected = character.id === this.selectedCharacter;
      const card = this.add.rectangle(margin, y, width, characterHeight, selected ? 0x274d45 : 0x1c252b).setOrigin(0).setStrokeStyle(selected ? 3 : 1, selected ? 0xffd166 : 0xffffff, selected ? 0.9 : 0.14);
      this.addToContent(card);
      this.addToContent(this.add.text(margin + 12, y + 7, character.name, { fontSize: compact ? '16px' : '17px', color: '#ffffff' }));
      this.addToContent(this.add.text(margin + 12, y + 31, `+ ${character.pluses.join('\n+ ')}`, {
        fontSize: compact ? '11px' : '12px',
        color: '#b8e986',
        lineSpacing: 3,
        wordWrap: { width: Math.floor(width * 0.56) },
      }));
      this.addToContent(this.add.text(margin + Math.floor(width * 0.58), y + 31, `- ${character.minuses.join('\n- ')}`, {
        fontSize: compact ? '11px' : '12px',
        color: '#ffb4a2',
        lineSpacing: 3,
        wordWrap: { width: Math.floor(width * 0.38) },
      }));
      this.bindTap(card, () => {
        this.selectedCharacter = character.id;
        this.draw();
      });
    });

    this.addToContent(this.add.text(margin, itemsTop, 'Снаряжение', { fontSize: compact ? '18px' : '20px', color: '#f3f0e8' }));
    ITEMS.forEach((item, index) => {
      const y = itemsTop + (compact ? 28 : 34) + index * itemStep;
      const selected = this.selectedItems.has(item.id);
      const rect = this.add.rectangle(margin, y, width, itemHeight, selected ? 0x2d584d : 0x1b242a).setOrigin(0).setStrokeStyle(1, 0xffffff, selected ? 0.26 : 0.12);
      this.addToContent(rect);
      this.addToContent(this.add.text(margin + 12, y + 5, `${selected ? '✓ ' : ''}${item.name} (${item.cost})`, { fontSize: compact ? '12px' : '14px', color: '#ffffff' }));
      this.addToContent(this.add.text(margin + width - (compact ? 70 : 78), y + 6, `Риск ${item.risk > 0 ? '+' : ''}${item.risk}`, { fontSize: compact ? '11px' : '12px', color: item.risk > 0 ? '#ffb4a2' : '#b8e986' }));
      this.addToContent(this.add.text(margin + 12, y + (compact ? 22 : 25), item.effect, { fontSize: compact ? '10px' : '11px', color: '#b9c6ce', wordWrap: { width: width - 24 } }));
      this.bindTap(rect, () => this.toggleItem(item.id));
    });

    const bottomY = itemsTop + (compact ? 326 : 360);
    this.budgetText = this.add.text(margin, bottomY, '', { fontSize: compact ? '12px' : '14px', color: '#ffd166' });
    this.startButton = this.add.rectangle(margin, bottomY + (compact ? 24 : 34), width, compact ? 46 : 52, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.2);
    const startLabel = this.add.text(margin + 18, bottomY + (compact ? 38 : 50), 'Начать экзамен', { fontSize: compact ? '15px' : '17px', color: '#ffffff' });
    this.addToContent(this.budgetText);
    this.addToContent(this.startButton);
    this.addToContent(startLabel);
    const start = () => this.startBriefing();
    this.bindTap(this.startButton, start);
    this.bindTap(startLabel, start);
    this.addToContent(this.add.text(margin, bottomY + (compact ? 78 : 94), 'Прокрути экран, если кнопка ниже края Safari.', {
      fontSize: compact ? '10px' : '11px',
      color: '#8fa0ab',
      wordWrap: { width },
    }));
    this.refreshBudget();
  }

  private toggleItem(id: ItemId): void {
    if (this.selectedItems.has(id)) {
      this.selectedItems.delete(id);
      this.draw();
      return;
    }
    const item = ITEMS.find((entry) => entry.id === id);
    if (!item || this.spent() + item.cost > EQUIPMENT_BUDGET) {
      return;
    }
    this.selectedItems.add(id);
    this.draw();
  }

  private spent(): number {
    return ITEMS.filter((item) => this.selectedItems.has(item.id)).reduce((sum, item) => sum + item.cost, 0);
  }

  private risk(): number {
    return ITEMS.filter((item) => this.selectedItems.has(item.id)).reduce((sum, item) => sum + item.risk, 0);
  }

  private refreshBudget(): void {
    this.budgetText?.setText(`Потрачено: ${this.spent()} / ${EQUIPMENT_BUDGET}    Риск ограбления: ${this.risk()}`);
  }

  private startBriefing(): void {
    this.scene.start('BriefingScene', { characterId: this.selectedCharacter, items: [...this.selectedItems] });
  }

  private addToContent<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.content?.add(object);
    return object;
  }

  private bindTap<T extends Phaser.GameObjects.GameObject>(object: T, action: () => void): T {
    object.setInteractive({ useHandCursor: true }).on('pointerup', () => {
      if (!this.movedForTap) {
        action();
      }
    });
    return object;
  }

  private installScrollHandlers(): void {
    if (this.scrollHandlersInstalled) {
      return;
    }
    this.scrollHandlersInstalled = true;
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!isPhone(this)) {
        return;
      }
      this.dragging = true;
      this.movedForTap = false;
      this.pointerStartY = pointer.y;
      this.cameraStartY = this.cameras.main.scrollY;
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragging || this.maxScrollY <= 0 || !isPhone(this)) {
        return;
      }
      const dy = pointer.y - this.pointerStartY;
      if (Math.abs(dy) > 6) {
        this.movedForTap = true;
      }
      this.cameras.main.setScroll(0, Phaser.Math.Clamp(this.cameraStartY - dy, 0, this.maxScrollY));
    });
    this.input.on('pointerup', () => {
      this.dragging = false;
    });
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objects: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      if (this.maxScrollY <= 0 || !isPhone(this)) {
        return;
      }
      this.movedForTap = true;
      this.cameras.main.setScroll(0, Phaser.Math.Clamp(this.cameras.main.scrollY + dy * 0.6, 0, this.maxScrollY));
    });
  }
}
