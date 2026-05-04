import Phaser from 'phaser';
import { PLAYER } from '../data/balance';
import type { CharacterDefinition } from '../data/characters';

export class Player extends Phaser.Physics.Arcade.Sprite {
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly baseWidth = 44;
  private readonly baseHeight = 58;
  private attackUntil = 0;
  private attackDir = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, character: CharacterDefinition) {
    super(scene, x, y, textureFor(scene, character));
    this.shadow = scene.add.image(x, y + 13, 'soft-shadow').setScale(0.52, 0.34).setAlpha(0.42);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDisplaySize(44, 58);
    this.setCircle(PLAYER.radius);
    this.setCollideWorldBounds(true);
    if (!scene.textures.exists('survival-atlas-source')) {
      this.setTint(character.id === 'strong' ? 0x6fe2ff : character.id === 'careful' ? 0xb8e986 : 0xffd166);
    }
    this.setOrigin(0.5, 0.82);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    const speed = body ? body.velocity.length() : 0;
    const moving = speed > 8;
    const stride = Math.sin(time * 0.018);
    const attacking = time < this.attackUntil;
    const attackProgress = attacking ? 1 - (this.attackUntil - time) / 220 : 0;
    const attackPunch = attacking ? Math.sin(attackProgress * Math.PI) : 0;
    const bob = moving ? Math.abs(stride) * 8 : Math.sin(time * 0.004) * 1.4;
    const squash = moving ? Math.abs(stride) * 0.11 : 0;
    this.setDisplaySize(this.baseWidth * (1 + squash + attackPunch * 0.22), this.baseHeight * (1 - squash * 0.34 + attackPunch * 0.05));
    this.setOrigin(0.5 - attackPunch * 0.16 * this.attackDir, 0.82 + bob * 0.006);
    this.setAngle(attacking ? this.attackDir * 23 * attackPunch : moving ? Phaser.Math.Clamp((body?.velocity.x ?? 0) * 0.08, -14, 14) : Math.sin(time * 0.003) * 2.4);
    if (body && Math.abs(body.velocity.x) > 8) {
      this.setFlipX(body.velocity.x < 0);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 8).setScale(0.52 + (moving ? Math.abs(stride) * 0.16 : 0) + attackPunch * 0.12, 0.34).setDepth(this.y - 1);
  }

  playAttackToward(x: number): void {
    this.attackDir = x < this.x ? -1 : 1;
    this.setFlipX(this.attackDir < 0);
    this.attackUntil = this.scene.time.now + 220;
  }

  destroy(fromScene?: boolean): void {
    this.shadow.destroy();
    super.destroy(fromScene);
  }
}

function textureFor(scene: Phaser.Scene, character: CharacterDefinition): string {
  if (character.id === 'careful' && scene.textures.exists('careful-player')) {
    return 'careful-player';
  }
  if (character.id === 'strong' && scene.textures.exists('strong-player')) {
    return 'strong-player';
  }
  return 'player';
}
