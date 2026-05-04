import Phaser from 'phaser';

export type AnimalTemperament = 'passive' | 'skittish' | 'aggressive';

export class Animal extends Phaser.Physics.Arcade.Sprite {
  home: Phaser.Math.Vector2;
  readonly temperament: AnimalTemperament;
  private wanderTarget: Phaser.Math.Vector2;
  private nextWander = 0;
  private stunnedUntil = 0;
  private readonly shadow: Phaser.GameObjects.Image;
  private killed = false;
  private readonly baseWidth = 54;
  private readonly baseHeight = 42;
  private hitUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, temperament: AnimalTemperament = 'aggressive') {
    super(scene, x, y, temperament === 'passive' && scene.textures.exists('passive-animal') ? 'passive-animal' : 'animal');
    this.temperament = temperament;
    this.shadow = scene.add.image(x, y + 8, 'soft-shadow').setScale(0.56, 0.3).setAlpha(0.38);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.wanderTarget = this.home.clone();
    this.setDisplaySize(54, 42);
    this.setCircle(13);
    if (!scene.textures.exists('survival-atlas-source')) {
      this.setTint(temperament === 'aggressive' ? 0xd94b38 : temperament === 'skittish' ? 0xd8b15f : 0xa96f4a);
    }
    this.setOrigin(0.5, 0.76);
  }

  updateAnimal(player: Phaser.GameObjects.GameObject, speedMultiplier: number, campfires: Phaser.GameObjects.Image[] = []): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.killed) {
      body.setVelocity(0, 0);
      return;
    }
    if (this.scene.time.now < this.stunnedUntil) {
      body.setVelocity(0, 0);
      return;
    }
    const playerSprite = player as Phaser.Physics.Arcade.Sprite;
    const distance = Phaser.Math.Distance.Between(this.x, this.y, playerSprite.x, playerSprite.y);
    const nearestCampfire = campfires
      .map((campfire) => ({ campfire, distance: Phaser.Math.Distance.Between(this.x, this.y, campfire.x, campfire.y) }))
      .sort((a, b) => a.distance - b.distance)[0];

    if (nearestCampfire && nearestCampfire.distance < 220) {
      this.fleeFromPoint(nearestCampfire.campfire.x, nearestCampfire.campfire.y, 120);
      return;
    }

    if (this.temperament === 'aggressive' && distance < 185) {
      this.scene.physics.moveToObject(this, playerSprite, 110 * speedMultiplier);
      return;
    }
    if (this.temperament === 'skittish' && distance < 145) {
      this.fleeFromPoint(playerSprite.x, playerSprite.y, 105);
      return;
    }

    if (distance > 320 && Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y) > 220) {
      this.scene.physics.moveTo(this, this.home.x, this.home.y, 70);
      return;
    }

    if (this.scene.time.now > this.nextWander || Phaser.Math.Distance.Between(this.x, this.y, this.wanderTarget.x, this.wanderTarget.y) < 18) {
      this.nextWander = this.scene.time.now + Phaser.Math.Between(1500, 3500);
      this.wanderTarget.set(this.home.x + Phaser.Math.Between(-160, 160), this.home.y + Phaser.Math.Between(-160, 160));
    }
    this.scene.physics.moveTo(this, this.wanderTarget.x, this.wanderTarget.y, 45);
    body.velocity.limit(80);
  }

  repelFrom(player: Phaser.Physics.Arcade.Sprite): void {
    if (this.killed) {
      return;
    }
    const angle = Phaser.Math.Angle.Between(player.x, player.y, this.x, this.y);
    this.wanderTarget.set(this.x + Math.cos(angle) * 260, this.y + Math.sin(angle) * 260);
    this.nextWander = this.scene.time.now + 3600;
    this.stunnedUntil = this.scene.time.now + 650;
    this.playHit();
    this.scene.physics.moveTo(this, this.wanderTarget.x, this.wanderTarget.y, 170);
  }

  kill(): void {
    if (this.killed) {
      return;
    }
    this.killed = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.scene.tweens.add({
      targets: this,
      alpha: 0.42,
      angle: 92,
      scaleX: this.scaleX * 1.12,
      scaleY: this.scaleY * 0.72,
      duration: 220,
      ease: 'Back.easeOut',
    });
    this.setTint(0x5f4034);
    this.shadow.setAlpha(0.2);
  }

  isKilled(): boolean {
    return this.killed;
  }

  private fleeFromPoint(x: number, y: number, speed: number): void {
    const angle = Phaser.Math.Angle.Between(x, y, this.x, this.y);
    this.wanderTarget.set(this.x + Math.cos(angle) * 260, this.y + Math.sin(angle) * 260);
    this.nextWander = this.scene.time.now + 2600;
    this.scene.physics.moveTo(this, this.wanderTarget.x, this.wanderTarget.y, speed);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.killed) {
      const body = this.body as Phaser.Physics.Arcade.Body | null;
      const speed = body ? body.velocity.length() : 0;
      const moving = speed > 8;
      const stride = Math.sin(time * 0.022);
      const hit = time < this.hitUntil ? Math.sin((1 - (this.hitUntil - time) / 260) * Math.PI) : 0;
      const stretch = moving ? Math.abs(stride) * 0.13 : Math.sin(time * 0.004) * 0.025;
      this.setDisplaySize(this.baseWidth * (1 + stretch + hit * 0.2), this.baseHeight * (1 - stretch * 0.28 - hit * 0.08));
      this.setAngle(hit * 18 * (this.flipX ? -1 : 1) || (moving ? Phaser.Math.Clamp((body?.velocity.x ?? 0) * 0.075, -14, 14) : Math.sin(time * 0.004) * 2));
      if (body && Math.abs(body.velocity.x) > 8) {
        this.setFlipX(body.velocity.x < 0);
      }
      this.shadow.setScale(0.56 + (moving ? Math.abs(stride) * 0.16 : 0) + hit * 0.08, 0.3);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 8).setDepth(this.y - 1);
  }

  destroy(fromScene?: boolean): void {
    this.shadow.destroy();
    super.destroy(fromScene);
  }

  playHit(): void {
    this.hitUntil = this.scene.time.now + 260;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => {
      if (!this.killed) {
        this.clearTint();
        if (!this.scene.textures.exists('survival-atlas-source')) {
          this.setTint(this.temperament === 'aggressive' ? 0xd94b38 : this.temperament === 'skittish' ? 0xd8b15f : 0xa96f4a);
        }
      }
    });
  }
}
