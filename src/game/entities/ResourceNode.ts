import Phaser from 'phaser';
import type { ResourceKind } from '../types';

export class ResourceNode extends Phaser.Physics.Arcade.Sprite {
  readonly kind: ResourceKind;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: ResourceKind) {
    super(scene, x, y, textureFor(kind));
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setAlpha(kind === 'shade' ? 0.68 : 1);
    if (kind === 'shade') {
      this.setDisplaySize(260, 300);
    } else {
      this.setDisplaySize(36, 36);
    }
    this.setOrigin(0.5, kind === 'shade' ? 0.9 : 0.72);
    this.setDepth(kind === 'shade' ? y + 8 : y);
  }
}

function textureFor(kind: ResourceKind): string {
  if (kind === 'water') {
    return 'water-resource';
  }
  if (kind === 'food') {
    return 'food-resource';
  }
  if (kind === 'heal') {
    return 'heal-resource';
  }
  return 'shade';
}
