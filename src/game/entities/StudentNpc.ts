import Phaser from 'phaser';

export class StudentNpc extends Phaser.Physics.Arcade.Sprite {
  checked = false;
  hostile = false;
  subdued = false;
  private wanderTarget: Phaser.Math.Vector2;
  private nextWander = 0;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly baseWidth = 42;
  private readonly baseHeight = 56;
  private hitUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'student');
    this.shadow = scene.add.image(x, y + 11, 'soft-shadow').setScale(0.46, 0.28).setAlpha(0.35);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.wanderTarget = new Phaser.Math.Vector2(x, y);
    this.setDisplaySize(42, 56);
    this.setCircle(12);
    if (!scene.textures.exists('survival-atlas-source')) {
      this.setTint(0xb389ff);
    }
    this.setOrigin(0.5, 0.82);
  }

  updateStudent(player: Phaser.Physics.Arcade.Sprite): void {
    if (this.subdued) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(0, 0);
      return;
    }
    if (this.hostile) {
      this.scene.physics.moveToObject(this, player, 105);
      return;
    }

    if (this.scene.time.now > this.nextWander || Phaser.Math.Distance.Between(this.x, this.y, this.wanderTarget.x, this.wanderTarget.y) < 18) {
      this.nextWander = this.scene.time.now + Phaser.Math.Between(1800, 4200);
      this.wanderTarget.set(this.x + Phaser.Math.Between(-130, 130), this.y + Phaser.Math.Between(-130, 130));
    }
    this.scene.physics.moveTo(this, this.wanderTarget.x, this.wanderTarget.y, 48);
  }

  fleeFrom(player: Phaser.Physics.Arcade.Sprite): void {
    if (this.subdued) {
      return;
    }
    const angle = Phaser.Math.Angle.Between(player.x, player.y, this.x, this.y);
    this.wanderTarget.set(this.x + Math.cos(angle) * 260, this.y + Math.sin(angle) * 260);
    this.nextWander = this.scene.time.now + 4500;
    this.scene.physics.moveTo(this, this.wanderTarget.x, this.wanderTarget.y, 125);
    this.playHit();
  }

  subdueFrom(player: Phaser.Physics.Arcade.Sprite): void {
    if (this.subdued) {
      return;
    }
    this.subdued = true;
    this.hostile = false;
    this.checked = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false;
    this.playHit();
    const direction = player.x < this.x ? 1 : -1;
    this.scene.tweens.add({
      targets: this,
      angle: 72 * direction,
      alpha: 0.58,
      scaleX: this.scaleX * 1.1,
      scaleY: this.scaleY * 0.78,
      duration: 220,
      ease: 'Back.easeOut',
    });
    this.shadow.setAlpha(0.22);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.subdued) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 8).setDepth(this.y - 1);
      return;
    }
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    const speed = body ? body.velocity.length() : 0;
    const moving = speed > 8;
    const stride = Math.sin(time * 0.017);
    const hit = time < this.hitUntil ? Math.sin((1 - (this.hitUntil - time) / 240) * Math.PI) : 0;
    const bob = moving ? Math.abs(stride) * 6 : Math.sin(time * 0.0035) * 1;
    const squash = moving ? Math.abs(stride) * 0.09 : 0;
    this.setDisplaySize(this.baseWidth * (1 + squash + hit * 0.12), this.baseHeight * (1 - squash * 0.34));
    this.setOrigin(0.5, 0.82 + bob * 0.006);
    this.setAngle(hit * 16 * (this.flipX ? -1 : 1) || (moving ? Phaser.Math.Clamp((body?.velocity.x ?? 0) * 0.075, -13, 13) : Math.sin(time * 0.003) * 1.8));
    if (body && Math.abs(body.velocity.x) > 8) {
      this.setFlipX(body.velocity.x < 0);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 8).setScale(0.46 + (moving ? Math.abs(stride) * 0.13 : 0), 0.28).setDepth(this.y - 1);
  }

  playHit(): void {
    this.hitUntil = this.scene.time.now + 240;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      this.clearTint();
      if (!this.scene.textures.exists('survival-atlas-source')) {
        this.setTint(0xb389ff);
      }
    });
  }

  destroy(fromScene?: boolean): void {
    this.shadow.destroy();
    super.destroy(fromScene);
  }
}
