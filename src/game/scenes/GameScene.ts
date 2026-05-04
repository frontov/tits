import Phaser from 'phaser';
import { WORLD, PLAYER, SURVIVAL } from '../data/balance';
import { getCharacter } from '../data/characters';
import type { ItemId } from '../data/items';
import type { GameSelection, GameStats, ResourceKind, RunResult } from '../types';
import { Animal, type AnimalTemperament } from '../entities/Animal';
import { Player } from '../entities/Player';
import { ResourceNode } from '../entities/ResourceNode';
import { StudentNpc } from '../entities/StudentNpc';
import { EncounterSystem } from '../systems/EncounterSystem';
import { ExtractionSystem } from '../systems/ExtractionSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { SurvivalSystem } from '../systems/SurvivalSystem';
import { TimeSystem } from '../systems/TimeSystem';
import { Hud } from '../ui/Hud';
import { isPhone } from '../ui/layout';
import { MobileControls } from '../ui/MobileControls';

export class GameScene extends Phaser.Scene {
  private player?: Player;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private keyE?: Phaser.Input.Keyboard.Key;
  private keyF?: Phaser.Input.Keyboard.Key;
  private keyC?: Phaser.Input.Keyboard.Key;
  private keyZ?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyEsc?: Phaser.Input.Keyboard.Key;
  private hud?: Hud;
  private mobile?: MobileControls;
  private timeSystem = new TimeSystem();
  private inventory?: InventorySystem;
  private survival?: SurvivalSystem;
  private encounter?: EncounterSystem;
  private extraction = new ExtractionSystem();
  private resources?: Phaser.Physics.Arcade.StaticGroup;
  private animals?: Phaser.Physics.Arcade.Group;
  private students?: Phaser.Physics.Arcade.Group;
  private campfires: Phaser.GameObjects.Image[] = [];
  private nightOverlay?: Phaser.GameObjects.Rectangle;
  private extractionZone?: Phaser.GameObjects.Arc;
  private pauseMenu?: Phaser.GameObjects.Container;
  private eventModal?: Phaser.GameObjects.Container;
  private lastDamageAt = 0;
  private lastWarningAt = 0;
  private pausedByEsc = false;
  private stats: GameStats = { resourcesCollected: 0, attacks: 0, animalsKilled: 0, campfiresBuilt: 0 };
  private selection?: GameSelection;

  constructor() {
    super('GameScene');
  }

  init(selection: GameSelection): void {
    this.selection = selection;
    this.timeSystem = new TimeSystem();
    this.extraction = new ExtractionSystem();
    this.stats = { resourcesCollected: 0, attacks: 0, animalsKilled: 0, campfiresBuilt: 0 };
    this.campfires = [];
    this.lastDamageAt = 0;
    this.lastWarningAt = 0;
    this.pausedByEsc = false;
  }

  create(): void {
    if (!this.selection) {
      this.scene.start('MenuScene');
      return;
    }
    const character = getCharacter(this.selection.characterId);
    this.inventory = new InventorySystem(this.selection.items);
    this.survival = new SurvivalSystem(character, this.inventory);
    this.encounter = new EncounterSystem(character, this.inventory);

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.drawMap();
    this.player = new Player(this, 160, Math.floor(WORLD.height * 0.52), character);
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height).startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.setZoom(isPhone(this) ? 0.92 : 1);

    this.resources = this.physics.add.staticGroup();
    this.animals = this.physics.add.group({ classType: Animal, runChildUpdate: false });
    this.students = this.physics.add.group({ classType: StudentNpc, runChildUpdate: false });
    this.spawnResources();
    this.spawnThreats();

    this.physics.add.overlap(this.player, this.animals, (_, animal) => this.onAnimalHit(animal as Animal), undefined, this);
    this.physics.add.overlap(this.player, this.students, (_, npc) => this.onStudentTouch(npc as StudentNpc), undefined, this);

    this.hud = new Hud(this);
    this.mobile = new MobileControls(this);
    this.nightOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x06101a, 0).setOrigin(0).setScrollFactor(0).setDepth(800);
    this.scale.on('resize', this.layoutForViewport, this);

    this.cursors = this.input.keyboard?.createCursorKeys();
    this.wasd = this.input.keyboard?.addKeys('W,A,S,D') as Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
    this.keyE = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyF = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.F);
    this.keyC = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyZ = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
    this.keySpace = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyEsc = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.hud.showMessage('E — взаимодействовать рядом. X — атака или защита от ближайшей угрозы.', 5200);
  }

  update(_: number, delta: number): void {
    if (!this.player || !this.survival || !this.inventory || !this.encounter || !this.hud) {
      return;
    }

    if (this.eventModal) {
      return;
    }
    if (this.justDown(this.keyEsc) || this.mobile?.state.rest) {
      if (this.mobile) {
        this.mobile.state.rest = false;
      }
      this.togglePauseMenu();
      return;
    }
    if (this.pausedByEsc) {
      return;
    }

    const realDeltaSeconds = delta / 1000;
    const { vx, vy, moving, resting, sleeping } = this.readMovement();
    const deltaSeconds = sleeping ? realDeltaSeconds * SURVIVAL.sleepTimeScale : moving ? realDeltaSeconds * 7 : resting ? realDeltaSeconds * 4 : realDeltaSeconds * 0.35;
    this.timeSystem.update(deltaSeconds);
    const speed = PLAYER.baseSpeed * getCharacter(this.selection?.characterId ?? 'enduring').speedMultiplier * (this.survival.state.fatigue > 85 ? 0.45 : this.survival.state.fatigue > 70 ? 0.72 : 1);
    this.player.setVelocity(vx * speed, vy * speed);

    const inShade = this.isPlayerInShade();
    const warning = this.survival.update(deltaSeconds, moving, resting, sleeping, inShade, this.timeSystem);
    if (warning && this.time.now > this.lastWarningAt + 5000) {
      this.hud.showMessage(warning);
      this.lastWarningAt = this.time.now;
    }

    this.updateThreats();
    this.updateExtractionVisual();
    this.updateNightOverlay();
    this.hud.update(this.survival.state, this.timeSystem, this.timeSystem.isExtractionActive);
    this.hud.setWestWarning(vx < -0.2 && this.time.now > 2500);
    if (sleeping && this.time.now > this.lastWarningAt + 2500) {
      this.hud.showMessage('Ты спишь: время идёт быстрее, усталость уходит');
      this.lastWarningAt = this.time.now;
    }

    if (this.justDown(this.keyE) || this.mobile?.state.interact) {
      if (this.mobile) {
        this.mobile.state.interact = false;
      }
      this.interact();
    }

    if (this.justDown(this.keyF) || this.mobile?.state.attack) {
      if (this.mobile) {
        this.mobile.state.attack = false;
      }
      this.attackTarget();
    }

    if (this.justDown(this.keyC) || this.mobile?.state.fire) {
      if (this.mobile) {
        this.mobile.state.fire = false;
      }
      this.buildCampfire();
    }

    if (this.survival.state.health <= 0) {
      this.finishGameOver(this.deathReason());
      return;
    }
    if (this.survival.state.fatigue >= 100 && this.time.now > this.lastWarningAt + 3000) {
      this.survival.damage(6);
      this.hud.showMessage('Усталость на пределе. Ты можешь потерять сознание.');
      this.lastWarningAt = this.time.now;
    }
    const extractionStatus = this.extraction.status(this.timeSystem);
    if (extractionStatus === 'missed') {
      this.finishGameOver('Ты пропустил окно эвакуации.');
    } else if (this.extraction.isInside(this.player.x, this.player.y)) {
      if (extractionStatus === 'active') {
        this.finishVictory();
      } else if (this.time.now > this.lastWarningAt + 3500) {
        this.hud.showMessage('Ты на месте, но эвакуация ещё не началась. Нужно продержаться.');
        this.lastWarningAt = this.time.now;
      }
    }
  }

  private drawMap(): void {
    this.add.tileSprite(0, 0, WORLD.width, WORLD.height, 'terrain-grass').setOrigin(0).setDepth(-100);

    const texture = this.add.graphics();
    texture.setDepth(-96);
    texture.lineStyle(2, 0x78945b, 0.28);
    for (let x = -120; x < WORLD.width + 160; x += 96) {
      texture.lineBetween(x, 0, x + 260, WORLD.height);
    }
    texture.lineStyle(1, 0xe4d899, 0.16);
    for (let y = 80; y < WORLD.height; y += 138) {
      texture.lineBetween(0, y, WORLD.width, y + 50);
    }

    const sandX = Phaser.Math.Between(620, 980);
    this.add.tileSprite(sandX, 0, Phaser.Math.Between(360, 520), WORLD.height, 'terrain-sand').setOrigin(0).setAlpha(0.82).setDepth(-94);
    for (let i = 0; i < 6; i += 1) {
      this.add.tileSprite(Phaser.Math.Between(0, WORLD.width - 520), Phaser.Math.Between(120, WORLD.height - 520), Phaser.Math.Between(300, 560), Phaser.Math.Between(240, 520), i % 2 === 0 ? 'terrain-forest' : 'terrain-sand')
        .setOrigin(0)
        .setAlpha(i % 2 === 0 ? 0.86 : 0.55)
        .setDepth(-92);
    }
    this.add.tileSprite(Phaser.Math.Between(900, 1500), Phaser.Math.Between(900, 1500), 360, 280, 'terrain-stone').setOrigin(0).setAlpha(0.78).setDepth(-92);

    const stream = this.add.graphics();
    stream.setDepth(-90);
    stream.lineStyle(34, 0x3aa7ff, 0.7);
    stream.beginPath();
    const streamX = Phaser.Math.Between(220, 460);
    stream.moveTo(streamX, 0);
    stream.lineTo(streamX + Phaser.Math.Between(80, 180), 420);
    stream.lineTo(streamX + Phaser.Math.Between(20, 120), 820);
    stream.lineTo(streamX + Phaser.Math.Between(150, 300), 1480);
    stream.lineTo(streamX + Phaser.Math.Between(80, 220), WORLD.height);
    stream.strokePath();
    stream.lineStyle(7, 0xd8f4ff, 0.45);
    stream.strokePath();

    const details = this.add.graphics();
    details.setDepth(-89);
    details.fillStyle(0x314526, 0.32);
    for (let i = 0; i < 18; i += 1) {
      details.fillEllipse(Phaser.Math.Between(80, WORLD.width - 80), Phaser.Math.Between(80, WORLD.height - 80), Phaser.Math.Between(70, 150), Phaser.Math.Between(28, 58));
    }
    details.fillStyle(0x5f6c73, 0.55);
    for (let i = 0; i < 22; i += 1) {
      details.fillRoundedRect(Phaser.Math.Between(120, WORLD.width - 120), Phaser.Math.Between(120, WORLD.height - 120), Phaser.Math.Between(28, 58), Phaser.Math.Between(18, 34), 8);
    }
    details.fillStyle(0xf0dc93, 0.4);
    for (let i = 0; i < 18; i += 1) {
      const x = Phaser.Math.Between(240, WORLD.width - 180);
      const y = Phaser.Math.Between(180, WORLD.height - 180);
      details.fillCircle(x, y, 9);
      details.fillCircle(x + 24, y + 12, 6);
      details.fillCircle(x - 18, y + 18, 5);
    }

    this.extractionZone = this.add.circle(WORLD.extractionX, WORLD.extractionY, WORLD.extractionRadius, 0x6fe2ff, 0.18).setStrokeStyle(3, 0x6fe2ff, 0.8).setDepth(WORLD.extractionY - 4);
    if (this.textures.exists('evacuation-beacon')) {
      this.add.image(WORLD.extractionX, WORLD.extractionY - 42, 'evacuation-beacon').setDisplaySize(72, 88).setOrigin(0.5, 0.82).setDepth(WORLD.extractionY + 2);
    }
    this.add.rectangle(WORLD.extractionX - 56, WORLD.extractionY - 14, 112, 28, 0x0b2028, 0.65).setStrokeStyle(1, 0xe8fbff, 0.5).setDepth(WORLD.extractionY);
    this.add.text(WORLD.extractionX - 40, WORLD.extractionY - 10, 'ЭВАК', { fontSize: '18px', color: '#e8fbff' }).setDepth(WORLD.extractionY + 1);
  }

  private justDown(key: Phaser.Input.Keyboard.Key | undefined): boolean {
    return key ? Phaser.Input.Keyboard.JustDown(key) : false;
  }

  private spawnResources(): void {
    const character = getCharacter(this.selection?.characterId ?? 'enduring');
    const visionBonus = character.resourceVision;
    this.addResourceCluster('water', Math.round(8 * visionBonus));
    this.addResourceCluster('food', Math.round(12 * visionBonus));
    this.addResourceCluster('heal', Math.round(6 * visionBonus));
    this.addResourceCluster('shade', 12);
  }

  private spawnThreats(): void {
    for (let i = 0; i < 10; i += 1) {
      const roll = Math.random();
      const temperament: AnimalTemperament = roll < 0.42 ? 'passive' : roll < 0.72 ? 'skittish' : 'aggressive';
      const [x, y] = this.randomWorldPoint(280);
      this.animals?.add(new Animal(this, x, y, temperament));
    }
    for (let i = 0; i < 10; i += 1) {
      const [x, y] = this.randomWorldPoint(260);
      this.students?.add(new StudentNpc(this, x, y));
    }
  }

  private readMovement(): { vx: number; vy: number; moving: boolean; resting: boolean; sleeping: boolean } {
    const left = Boolean(this.cursors?.left.isDown || this.wasd?.A.isDown || this.mobile?.state.left);
    const right = Boolean(this.cursors?.right.isDown || this.wasd?.D.isDown || this.mobile?.state.right);
    const up = Boolean(this.cursors?.up.isDown || this.wasd?.W.isDown || this.mobile?.state.up);
    const down = Boolean(this.cursors?.down.isDown || this.wasd?.S.isDown || this.mobile?.state.down);
    const resting = Boolean(this.keySpace?.isDown || this.mobile?.state.rest);
    const wantsSleep = Boolean(this.keyZ?.isDown || this.mobile?.state.sleep);
    const vector = new Phaser.Math.Vector2((right ? 1 : 0) - (left ? 1 : 0), (down ? 1 : 0) - (up ? 1 : 0));
    if (vector.lengthSq() > 0) {
      vector.normalize();
    }
    const sleeping = wantsSleep && vector.lengthSq() === 0;
    return { vx: resting || sleeping ? 0 : vector.x, vy: resting || sleeping ? 0 : vector.y, moving: vector.lengthSq() > 0 && !resting && !sleeping, resting, sleeping };
  }

  private isPlayerInShade(): boolean {
    if (!this.player || !this.resources) {
      return false;
    }
    return this.resources.getChildren().some((node) => {
      const resource = node as ResourceNode;
      return resource.kind === 'shade' && Phaser.Math.Distance.Between(this.player!.x, this.player!.y, resource.x, resource.y) < 96;
    });
  }

  private interact(): void {
    if (!this.player || !this.resources || !this.survival || !this.hud || !this.inventory) {
      return;
    }
    const nearest = this.resources.getChildren()
      .map((node) => node as ResourceNode)
      .filter((node) => node.kind !== 'shade' && node.active)
      .sort((a, b) => Phaser.Math.Distance.Between(this.player!.x, this.player!.y, a.x, a.y) - Phaser.Math.Distance.Between(this.player!.x, this.player!.y, b.x, b.y))[0];

    if (!nearest || Phaser.Math.Distance.Between(this.player.x, this.player.y, nearest.x, nearest.y) > PLAYER.interactDistance) {
      if (this.inventory.has('medkit') && this.survival.state.health <= this.survival.state.maxHealth - 20 && this.inventory.consume('medkit')) {
        this.survival.applyMedkit();
        this.hud.showMessage('Ты использовал аптечку.');
        return;
      }
      if (this.inventory.carriedFood() > 0 && this.survival.state.hunger < 92) {
        this.inventory.useFoodPortion();
        this.survival.applyCarriedFood();
        this.hud.showMessage(`Ты съел запас еды. Осталось: ${this.inventory.carriedFood()}`);
        return;
      }
      this.hud.showMessage('Рядом нет подходящего ресурса');
      return;
    }

    if (nearest.kind === 'water') {
      this.survival.applyWater();
      this.hud.showMessage('Ты нашёл воду');
    } else if (nearest.kind === 'food') {
      this.survival.applyFood();
      this.hud.showMessage('Ты нашёл еду');
    } else if (nearest.kind === 'heal') {
      this.survival.applyHeal();
      this.hud.showMessage('Ты нашёл лечебные растения');
    }
    nearest.disableBody(true, true);
    this.stats.resourcesCollected += 1;
  }

  private attackTarget(): void {
    if (!this.player || !this.animals || !this.students || !this.inventory || !this.encounter || !this.hud) {
      return;
    }
    const nearestAnimal = this.animals.getChildren()
      .map((animal) => animal as Animal)
      .filter((animal) => animal.active)
      .map((animal) => ({ kind: 'animal' as const, target: animal, distance: Phaser.Math.Distance.Between(this.player!.x, this.player!.y, animal.x, animal.y) }));
    const nearestStudent = this.students.getChildren()
      .map((student) => student as StudentNpc)
      .filter((student) => student.active && !student.subdued)
      .map((student) => ({ kind: 'student' as const, target: student, distance: Phaser.Math.Distance.Between(this.player!.x, this.player!.y, student.x, student.y) }));
    const nearest = [...nearestAnimal, ...nearestStudent].sort((a, b) => a.distance - b.distance)[0];

    if (!nearest || nearest.distance > PLAYER.attackDistance) {
      this.player.playAttackToward(this.player.x + (this.player.flipX ? -1 : 1) * 24);
      this.hud.showMessage('Слишком далеко для защиты');
      return;
    }
    this.player.playAttackToward(nearest.target.x);
    this.showAttackEffect(this.player.x, this.player.y, nearest.target.x, nearest.target.y);

    if (nearest.kind === 'student') {
      this.attackStudent(nearest.target);
      return;
    }

    this.attackAnimal(nearest.target);
  }

  private attackAnimal(nearest: Animal): void {
    if (!this.player || !this.inventory || !this.encounter || !this.hud) {
      return;
    }
    const successChance = Phaser.Math.Clamp(this.encounter.defenseChance() + (this.inventory.has('knife') ? 0.12 : 0), 0.42, 0.92);
    if (Math.random() < successChance) {
      const killChance = Phaser.Math.Clamp((this.inventory.has('knife') ? 0.72 : 0.28) + (nearest.temperament === 'aggressive' ? 0.08 : -0.08), 0.18, 0.86);
      if (Math.random() < killChance) {
        if (!this.inventory.has('knife')) {
          nearest.repelFrom(this.player);
          this.hud.showMessage('Ты прогнал животное, но без ножа не смог добыть мясо.');
          return;
        }
        nearest.kill();
        this.stats.animalsKilled += 1;
        const portions = this.inventory.addFoodPortions(1);
        if (portions <= 0) {
          this.hud.showMessage('Ты добыл мясо, но некуда его сложить.');
          return;
        }
        this.survival?.applyCarriedFood();
        this.hud.showMessage('Ты добыл мясо. Еда восстановлена.');
        return;
      }
      nearest.repelFrom(this.player);
      this.hud.showMessage('Ты отогнал животное');
      return;
    }

    this.survival?.damage(this.timeSystem.isNight ? 8 : 5);
    nearest.playHit();
    nearest.repelFrom(this.player);
    this.hud.showMessage('Ты отбился, но получил царапину');
  }

  private attackStudent(student: StudentNpc): void {
    if (!this.player || !this.inventory || !this.encounter || !this.survival || !this.hud) {
      return;
    }
    student.playHit();
    const character = getCharacter(this.selection?.characterId ?? 'enduring');
    const successChance = Phaser.Math.Clamp(0.42 + character.combatBonus + (this.inventory.has('knife') ? 0.22 : 0), 0.28, 0.88);
    const subdueChance = Phaser.Math.Clamp(0.18 + character.combatBonus + (this.inventory.has('knife') ? 0.2 : 0) + (student.hostile ? 0.18 : -0.08), 0.08, 0.7);

    if (Math.random() < successChance) {
      if (Math.random() < subdueChance) {
        student.subdueFrom(this.player);
        this.stats.attacks += 1;
        this.hud.showMessage('Ты вывел участника из схватки.');
        return;
      }
      student.fleeFrom(this.player);
      student.hostile = false;
      student.checked = true;
      this.hud.showMessage('Ты ударил участника, он отступает.');
      return;
    }

    student.hostile = true;
    this.survival.damage(this.inventory.has('knife') ? 8 : 12);
    this.stats.attacks += 1;
    this.hud.showMessage('Участник отбился и ранил тебя.');
  }

  private showAttackEffect(fromX: number, fromY: number, toX: number, toY: number): void {
    const angle = Phaser.Math.Angle.Between(fromX, fromY, toX, toY);
    const x = fromX + Math.cos(angle) * 42;
    const y = fromY + Math.sin(angle) * 42;
    const slash = this.add.rectangle(x, y, 48, 8, 0xfff1d0, 0.85)
      .setAngle(Phaser.Math.RadToDeg(angle))
      .setDepth(y + 80)
      .setBlendMode(Phaser.BlendModes.ADD);
    const spark = this.add.circle(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18, 10, 0xffc857, 0.65)
      .setDepth(y + 81)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: slash,
      alpha: 0,
      scaleX: 1.7,
      scaleY: 0.25,
      duration: 150,
      ease: 'Quad.easeOut',
      onComplete: () => slash.destroy(),
    });
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 2.4,
      duration: 170,
      ease: 'Quad.easeOut',
      onComplete: () => spark.destroy(),
    });
  }

  private buildCampfire(): void {
    if (!this.player || !this.hud) {
      return;
    }
    const tooClose = this.campfires.some((campfire) => Phaser.Math.Distance.Between(this.player!.x, this.player!.y, campfire.x, campfire.y) < PLAYER.campfireDistance);
    if (tooClose) {
      this.hud.showMessage('Здесь уже есть костёр');
      return;
    }
    const campfire = this.add.image(this.player.x + 26, this.player.y + 18, 'campfire').setDisplaySize(54, 60).setOrigin(0.5, 0.86).setDepth(this.player.y + 16);
    this.tweens.add({
      targets: campfire,
      scaleX: campfire.scaleX * 1.08,
      scaleY: campfire.scaleY * 0.94,
      yoyo: true,
      repeat: -1,
      duration: 520,
      ease: 'Sine.easeInOut',
    });
    this.campfires.push(campfire);
    this.stats.campfiresBuilt += 1;
    this.hud.showMessage('Ты развёл костёр. Животные будут держаться дальше.');
  }

  private togglePauseMenu(): void {
    if (this.pausedByEsc) {
      this.closePauseMenu();
      return;
    }
    this.pausedByEsc = true;
    this.physics.world.isPaused = true;
    const width = Math.min(360, this.scale.width - 32);
    const height = 292;
    const x = (this.scale.width - width) / 2;
    const y = Math.max(64, (this.scale.height - height) / 2);
    this.pauseMenu = this.add.container(0, 0).setScrollFactor(0).setDepth(2400);
    this.pauseMenu.add(this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.42).setOrigin(0));
    this.pauseMenu.add(this.add.rectangle(x, y, width, height, 0x11181d, 0.96).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.24));
    this.pauseMenu.add(this.add.text(x + 20, y + 18, 'Пауза', { fontSize: '28px', color: '#f3f0e8' }));
    this.pauseButton(x + 20, y + 72, width - 40, 'Продолжить', () => this.closePauseMenu());
    this.pauseButton(x + 20, y + 126, width - 40, 'Управление', () => {
      this.closePauseMenu();
      this.scene.start('ControlsScene');
    });
    this.pauseButton(x + 20, y + 180, width - 40, 'Начать заново', () => {
      this.closePauseMenu();
      this.scene.start('CharacterSelectScene', { reset: true });
    });
    this.pauseButton(x + 20, y + 234, width - 40, 'В меню', () => {
      this.closePauseMenu();
      this.scene.start('MenuScene');
    });
  }

  private closePauseMenu(): void {
    this.pausedByEsc = false;
    this.physics.world.isPaused = false;
    this.pauseMenu?.destroy(true);
    this.pauseMenu = undefined;
  }

  private pauseButton(x: number, y: number, width: number, text: string, action: () => void): void {
    const rect = this.add.rectangle(x, y, width, 40, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.16);
    const label = this.add.text(x + 14, y + 10, text, { fontSize: '16px', color: '#ffffff' });
    rect.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', action);
    this.pauseMenu?.add([rect, label]);
  }

  private updateThreats(): void {
    if (!this.player) {
      return;
    }
    const nightSpeed = this.timeSystem.isNight ? 1.22 : 1;
    this.animals?.getChildren().forEach((animal) => (animal as Animal).updateAnimal(this.player!, nightSpeed, this.campfires));
    this.students?.getChildren().forEach((student) => (student as StudentNpc).updateStudent(this.player!));
  }

  private onAnimalHit(animal: Animal): void {
    if (!this.player || !this.survival || !this.hud || this.time.now < this.lastDamageAt + 1200 || animal.isKilled()) {
      return;
    }
    if (this.isNearCampfire(this.player.x, this.player.y)) {
      animal.repelFrom(this.player);
      this.hud.showMessage('Костёр отпугнул животное');
      this.lastDamageAt = this.time.now;
      return;
    }
    if (animal.temperament !== 'aggressive') {
      animal.repelFrom(this.player);
      this.hud.showMessage(animal.temperament === 'skittish' ? 'Животное испугалось и убежало' : 'Животное не нападает');
      this.lastDamageAt = this.time.now;
      return;
    }
    const damage = this.timeSystem.isNight ? 15 : 10;
    this.survival.damage(damage);
    this.lastDamageAt = this.time.now;
    this.stats.attacks += 1;
    this.hud.showMessage('Животное атаковало тебя');
  }

  private addResourceCluster(kind: ResourceKind, amount: number): void {
    for (let i = 0; i < amount; i += 1) {
      const [x, y] = this.randomWorldPoint(120);
      this.resources?.add(new ResourceNode(this, x, y, kind));
    }
  }

  private randomWorldPoint(edgePadding: number): [number, number] {
    return [
      Phaser.Math.Between(edgePadding, WORLD.width - edgePadding),
      Phaser.Math.Between(edgePadding, WORLD.height - edgePadding),
    ];
  }

  private isNearCampfire(x: number, y: number): boolean {
    return this.campfires.some((campfire) => Phaser.Math.Distance.Between(x, y, campfire.x, campfire.y) < PLAYER.campfireDistance);
  }

  private onStudentTouch(npc: StudentNpc): void {
    if (!this.player || !this.survival || !this.inventory || !this.encounter || !this.hud || npc.checked) {
      return;
    }
    npc.checked = true;
    if (Math.random() < 0.34) {
      this.openStudentEvent(npc);
      return;
    }
    const outcome = this.encounter.studentOutcome();
    if (outcome === 'ignore') {
      this.hud.showMessage('Другой студент держится в стороне');
      return;
    }
    if (outcome === 'flee') {
      npc.fleeFrom(this.player);
      this.hud.showMessage('Студент заметил тебя и убежал');
      return;
    }

    npc.hostile = true;
    this.stats.attacks += 1;
    const defended = Math.random() < this.encounter.defenseChance();
    if (defended) {
      npc.fleeFrom(this.player);
      npc.hostile = false;
      this.hud.showMessage('Студент попытался отнять предмет, но ты отбился');
      return;
    }
    const lost = Math.random() < 0.55 ? this.inventory.removeRandom() : undefined;
    this.survival.damage(18);
    this.hud.showMessage(lost ? `Студент ранил тебя и забрал: ${lost.name}` : 'Студент ранил тебя в схватке');
  }

  private openStudentEvent(npc: StudentNpc): void {
    if (!this.player || !this.survival || !this.inventory || !this.encounter || !this.hud) {
      return;
    }
    const roll = Math.random();
    if (roll < 0.34) {
      this.openChoiceModal('Ты встретил участника. Он просит воды.', [
        {
          text: 'Поделиться водой',
          action: () => {
            this.survival?.spendWater(15);
            if (Math.random() < 0.45) {
              this.hud?.showMessage('Он показывает: эвакуация восточнее, ближе к синему маяку.');
            } else {
              this.hud?.showMessage('Ты помог участнику. Конфликта удалось избежать.');
            }
          },
        },
        {
          text: 'Отказать',
          action: () => {
            if (Math.random() < 0.35) {
              npc.hostile = true;
              this.hud?.showMessage('Участник обозлился и пытается отнять припасы.');
            } else {
              this.hud?.showMessage('Он отступил, но смотрит недобро.');
            }
          },
        },
        { text: 'Уйти', action: () => this.hud?.showMessage('Ты уходишь без конфликта.') },
      ]);
      return;
    }
    if (roll < 0.68) {
      this.openChoiceModal('Впереди группа студентов. Они смотрят на твоё снаряжение.', [
        { text: 'Обойти', action: () => this.hud?.showMessage('Ты обходишь группу стороной.') },
        { text: 'Поговорить', action: () => this.resolveGroupEvent('talk') },
        { text: 'Угрожать', action: () => this.resolveGroupEvent('threaten') },
        { text: 'Бежать', action: () => this.resolveGroupEvent('run') },
      ]);
      return;
    }
    this.openChoiceModal('Ты нашёл следы лагеря. Возможно, рядом другие участники.', [
      { text: 'Обыскать', action: () => this.resolveCampSearch(false) },
      { text: 'Уйти', action: () => this.hud?.showMessage('Ты не рискуешь и уходишь.') },
      { text: 'Затаиться', action: () => this.resolveCampSearch(true) },
    ]);
  }

  private resolveGroupEvent(choice: 'talk' | 'threaten' | 'run'): void {
    if (!this.inventory || !this.encounter || !this.survival || !this.hud) {
      return;
    }
    const character = getCharacter(this.selection?.characterId ?? 'enduring');
    let danger = 0.24 + Math.max(0, this.inventory.totalRisk()) * 0.07 - character.cautionBonus;
    if (choice === 'run') {
      danger -= 0.18;
      this.survival.state.fatigue = Phaser.Math.Clamp(this.survival.state.fatigue + 12, 0, 100);
    }
    if (choice === 'talk') {
      danger -= this.inventory.has('multitool') ? 0.15 : 0.03;
    }
    if (choice === 'threaten') {
      danger -= character.combatBonus + (this.inventory.has('knife') ? 0.22 : 0);
    }
    if (Math.random() < Phaser.Math.Clamp(danger, 0.05, 0.78)) {
      const defended = Math.random() < this.encounter.defenseChance();
      if (defended) {
        this.hud.showMessage('Группа попыталась давить, но ты отбился.');
        return;
      }
      const lost = this.inventory.removeRandom();
      this.survival.damage(14);
      this.stats.attacks += 1;
      this.hud.showMessage(lost ? `Тебя ограбили. Потеряно: ${lost.name}` : 'Стычка закончилась ранением.');
      return;
    }
    this.hud.showMessage(choice === 'run' ? 'Ты ушёл от группы.' : 'Разговор закончился без драки.');
  }

  private resolveCampSearch(careful: boolean): void {
    if (!this.inventory || !this.survival || !this.hud) {
      return;
    }
    const character = getCharacter(this.selection?.characterId ?? 'enduring');
    const ambushChance = Phaser.Math.Clamp((careful ? 0.12 : 0.28) - character.cautionBonus - (this.inventory.has('camouflage') ? 0.08 : 0), 0.03, 0.45);
    if (Math.random() < ambushChance) {
      this.survival.damage(12);
      this.stats.attacks += 1;
      this.hud.showMessage('Это была засада. Ты вырвался, но получил урон.');
      return;
    }
    if (Math.random() < 0.5) {
      this.survival.applyFood();
      this.hud.showMessage('В лагере нашлась еда.');
    } else {
      this.survival.applyWater();
      this.hud.showMessage('В лагере нашлась вода.');
    }
    this.stats.resourcesCollected += 1;
  }

  private openChoiceModal(title: string, choices: Array<{ text: string; action: () => void }>): void {
    this.physics.world.isPaused = true;
    const width = Math.min(420, this.scale.width - 32);
    const height = 138 + choices.length * 50;
    const x = (this.scale.width - width) / 2;
    const y = Math.max(58, (this.scale.height - height) / 2);
    this.eventModal?.destroy(true);
    this.eventModal = this.add.container(0, 0).setScrollFactor(0).setDepth(2500);
    this.eventModal.add(this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.45).setOrigin(0));
    this.eventModal.add(this.add.rectangle(x, y, width, height, 0x11181d, 0.96).setOrigin(0).setStrokeStyle(2, 0xffd166, 0.78));
    this.eventModal.add(this.add.text(x + 18, y + 16, title, { fontSize: '17px', color: '#f3f0e8', lineSpacing: 7, wordWrap: { width: width - 36 } }));
    choices.forEach((choice, index) => {
      const by = y + 84 + index * 50;
      const rect = this.add.rectangle(x + 18, by, width - 36, 38, 0x2d7d66).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.18);
      const label = this.add.text(x + 32, by + 10, choice.text, { fontSize: '15px', color: '#ffffff' });
      const run = () => {
        this.eventModal?.destroy(true);
        this.eventModal = undefined;
        this.physics.world.isPaused = false;
        choice.action();
      };
      rect.setInteractive({ useHandCursor: true }).on('pointerdown', run);
      label.setInteractive({ useHandCursor: true }).on('pointerdown', run);
      this.eventModal?.add([rect, label]);
    });
  }

  private updateExtractionVisual(): void {
    if (!this.extractionZone) {
      return;
    }
    this.extractionZone.setFillStyle(this.timeSystem.isExtractionActive ? 0x67e076 : 0x6fe2ff, this.timeSystem.isExtractionActive ? 0.25 : 0.15);
  }

  private updateNightOverlay(): void {
    if (!this.nightOverlay) {
      return;
    }
    const hour = this.timeSystem.hour;
    const alpha = hour < 5 || hour >= 21 ? 0.45 : hour < 7 || hour >= 18 ? 0.22 : 0;
    this.nightOverlay.setAlpha(alpha);
  }

  private layoutForViewport(): void {
    this.cameras.main.setZoom(isPhone(this) ? 0.92 : 1);
    this.nightOverlay?.setSize(this.scale.width, this.scale.height);
  }

  private deathReason(): string {
    const state = this.survival?.state;
    if (!state) {
      return 'Экзамен закончился неудачей.';
    }
    if (state.thirst <= 0) {
      return 'Ты умер от обезвоживания.';
    }
    if (state.hunger <= 0) {
      return 'Ты не пережил истощение от голода.';
    }
    if (state.heat >= 100) {
      return 'Ты потерял сознание от перегрева.';
    }
    if (state.fatigue >= 100) {
      return 'Ты потерял сознание от усталости.';
    }
    return 'Ты погиб от нападения.';
  }

  private finishGameOver(reason: string): void {
    this.scene.start('GameOverScene', this.result(reason));
  }

  private finishVictory(): void {
    this.scene.start('VictoryScene', this.result());
  }

  private result(reason?: string): RunResult {
    const character = getCharacter(this.selection?.characterId ?? 'enduring');
    return {
      character,
      items: this.inventory?.ids() ?? ([] as ItemId[]),
      stats: this.stats,
      day: this.timeSystem.day,
      reason,
    };
  }
}
