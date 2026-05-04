import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    this.load.image('pixel', this.pixelData('#ffffff'));
    this.load.image('survival-atlas-source', '/assets/generated/survival-atlas-source.png');
  }

  create(): void {
    this.makeTerrainTextures();
    this.makeShadowTexture();
    if (!this.makeGeneratedSpriteTextures()) {
      this.makePlayerTexture();
      this.makeAnimalTexture();
      this.makeStudentTexture();
      this.makeResourceTexture('water-resource', 0x2f9dff, 0xd8f4ff);
      this.makeResourceTexture('food-resource', 0xd94f75, 0xffd0dc);
      this.makeResourceTexture('heal-resource', 0x4db76d, 0xddffe6);
      this.makeShadeTexture();
      this.makeCampfireTexture();
    }
    this.scene.start('MenuScene');
  }

  private makeGeneratedSpriteTextures(): boolean {
    if (!this.textures.exists('survival-atlas-source')) {
      return false;
    }
    const source = this.textures.get('survival-atlas-source').getSourceImage() as CanvasImageSource | undefined;
    if (!source || !('width' in source) || !('height' in source)) {
      return false;
    }

    const sourceWidth = Number(source.width);
    const sourceHeight = Number(source.height);
    const cols = 4;
    const rows = 3;
    const cellWidth = sourceWidth / cols;
    const cellHeight = sourceHeight / rows;
    const sprites = [
      'player',
      'careful-player',
      'strong-player',
      'student',
      'neutral-student',
      'animal',
      'passive-animal',
      'water-resource',
      'food-resource',
      'heal-resource',
      'campfire',
      'evacuation-beacon',
    ];

    sprites.forEach((key, index) => {
      this.textures.remove(key);
      const texture = this.textures.createCanvas(key, 156, 156);
      if (!texture) {
        return;
      }
      const canvas = texture.getSourceImage() as HTMLCanvasElement;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        return;
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      const col = index % cols;
      const row = Math.floor(index / cols);
      context.drawImage(source, col * cellWidth, row * cellHeight, cellWidth, cellHeight, 0, 0, canvas.width, canvas.height);
      const data = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < data.data.length; i += 4) {
        const r = data.data[i];
        const g = data.data[i + 1];
        const b = data.data[i + 2];
        const magentaDistance = Math.abs(r - 255) + Math.abs(g - 0) + Math.abs(b - 255);
        if (magentaDistance < 132 || (r > 175 && b > 175 && g < 120)) {
          data.data[i + 3] = 0;
        }
      }
      context.putImageData(data, 0, 0);
      this.trimTransparentBorder(context, canvas.width, canvas.height);
      texture.refresh();
    });
    if (!this.textures.exists('shade')) {
      this.makeShadeTexture();
    }
    return true;
  }

  private trimTransparentBorder(context: CanvasRenderingContext2D, width: number, height: number): void {
    const image = context.getImageData(0, 0, width, height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (image.data[(y * width + x) * 4 + 3] > 8) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (minX >= maxX || minY >= maxY) {
      return;
    }
    const padding = 4;
    minX = Math.max(0, minX - padding);
    minY = Math.max(0, minY - padding);
    maxX = Math.min(width - 1, maxX + padding);
    maxY = Math.min(height - 1, maxY + padding);
    const trimWidth = maxX - minX + 1;
    const trimHeight = maxY - minY + 1;
    const trimmed = context.getImageData(minX, minY, trimWidth, trimHeight);
    context.clearRect(0, 0, width, height);
    const scale = Math.min((width - 8) / trimWidth, (height - 8) / trimHeight);
    const drawWidth = trimWidth * scale;
    const drawHeight = trimHeight * scale;
    const temp = document.createElement('canvas');
    temp.width = trimWidth;
    temp.height = trimHeight;
    temp.getContext('2d')?.putImageData(trimmed, 0, 0);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(temp, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  }

  private makeTerrainTextures(): void {
    this.makeNoiseTile('terrain-grass', 0x7f9c5c, 0xa2bd78, 0x5d7844);
    this.makeNoiseTile('terrain-sand', 0xcdb36b, 0xe4cf89, 0x9f8548);
    this.makeNoiseTile('terrain-forest', 0x2f6e45, 0x4a925d, 0x1f4f34);
    this.makeNoiseTile('terrain-stone', 0x66717a, 0x8c969d, 0x424c53);
  }

  private makeNoiseTile(key: string, base: number, light: number, dark: number): void {
    const texture = this.textures.createCanvas(key, 96, 96);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    context.fillStyle = this.hex(base);
    context.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 140; i += 1) {
      const color = i % 3 === 0 ? light : dark;
      context.globalAlpha = Phaser.Math.FloatBetween(0.08, 0.22);
      context.fillStyle = this.hex(color);
      context.beginPath();
      context.ellipse(Phaser.Math.Between(0, 96), Phaser.Math.Between(0, 96), Phaser.Math.Between(2, 9), Phaser.Math.Between(1, 5), Phaser.Math.FloatBetween(0, Math.PI), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    texture.refresh();
  }

  private makeShadowTexture(): void {
    const texture = this.textures.createCanvas('soft-shadow', 96, 48);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    const gradient = context.createRadialGradient(48, 24, 4, 48, 24, 42);
    gradient.addColorStop(0, 'rgba(0,0,0,0.36)');
    gradient.addColorStop(0.62, 'rgba(0,0,0,0.16)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 96, 48);
    texture.refresh();
  }

  private makePlayerTexture(): void {
    const texture = this.textures.createCanvas('player', 54, 70);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    this.ellipse(context, 27, 58, 14, 8, 0x1e2b31, 1);
    this.roundRect(context, 15, 26, 24, 31, 8, 0x1f7a63);
    this.roundRect(context, 13, 30, 8, 26, 4, 0x30414a);
    this.roundRect(context, 33, 31, 8, 24, 4, 0x24343c);
    this.ellipse(context, 27, 20, 12, 13, 0xf1c99b, 1);
    this.ellipse(context, 27, 12, 13, 7, 0x26313a, 1);
    this.strokeEllipse(context, 27, 20, 12, 13, 0xfff1d0, 0.55, 2);
    this.strokeRoundRect(context, 15, 26, 24, 31, 8, 0x0b1418, 0.55, 2);
    texture.refresh();
  }

  private makeAnimalTexture(): void {
    const texture = this.textures.createCanvas('animal', 64, 48);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    this.ellipse(context, 28, 30, 23, 13, 0x5f3229, 1);
    this.ellipse(context, 43, 22, 13, 11, 0x7f4736, 1);
    this.triangle(context, 36, 14, 42, 4, 46, 17, 0x2b1612);
    this.triangle(context, 46, 15, 55, 7, 54, 22, 0x2b1612);
    this.ellipse(context, 47, 20, 2, 2, 0xffdfb0, 1);
    this.strokeEllipse(context, 28, 30, 23, 13, 0x241512, 0.75, 2);
    texture.refresh();
  }

  private makeStudentTexture(): void {
    const texture = this.textures.createCanvas('student', 52, 66);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    this.roundRect(context, 16, 26, 22, 30, 7, 0x3c2f62);
    this.ellipse(context, 27, 20, 10, 11, 0xe8c497, 1);
    this.roundRect(context, 18, 11, 18, 7, 3, 0x241b33);
    this.line(context, 20, 34, 34, 34, 0xf2e8ff, 0.7, 2);
    this.strokeRoundRect(context, 16, 26, 22, 30, 7, 0x151018, 0.55, 2);
    texture.refresh();
  }

  private makeResourceTexture(key: string, fill: number, shine: number): void {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x132027, 0.9).fillCircle(16, 17, 14);
    graphics.fillStyle(fill, 1).fillCircle(16, 16, 11);
    graphics.fillStyle(shine, 0.85).fillCircle(12, 11, 3);
    graphics.lineStyle(2, 0xffffff, 0.34).strokeCircle(16, 16, 11);
    graphics.generateTexture(key, 32, 32);
    graphics.destroy();
  }

  private makeShadeTexture(): void {
    const texture = this.textures.createCanvas('shade', 96, 112);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    this.roundRect(context, 43, 44, 11, 54, 5, 0x6b4f2b);
    this.ellipse(context, 48, 34, 38, 26, 0x2f7d45, 0.82);
    this.ellipse(context, 30, 46, 24, 19, 0x3f9a58, 0.72);
    this.ellipse(context, 66, 49, 28, 22, 0x347f48, 0.7);
    this.strokeEllipse(context, 48, 34, 38, 26, 0x1c4f31, 0.55, 3);
    texture.refresh();
  }

  private makeCampfireTexture(): void {
    const texture = this.textures.createCanvas('campfire', 70, 76);
    if (!texture) {
      return;
    }
    const canvas = texture.getSourceImage() as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    this.ellipse(context, 35, 59, 28, 10, 0x201713, 0.45);
    this.line(context, 18, 55, 52, 63, 0x6b3f22, 1, 7);
    this.line(context, 51, 55, 18, 64, 0x7b4b29, 1, 7);
    this.triangle(context, 35, 11, 20, 53, 48, 53, 0xff7a22);
    this.triangle(context, 35, 22, 26, 54, 43, 54, 0xffd166);
    this.triangle(context, 35, 32, 30, 55, 40, 55, 0xf9fff0);
    this.strokeEllipse(context, 35, 58, 30, 13, 0xff9f43, 0.28, 4);
    texture.refresh();
  }

  private hex(color: number): string {
    return `#${color.toString(16).padStart(6, '0')}`;
  }

  private ellipse(context: CanvasRenderingContext2D, x: number, y: number, radiusX: number, radiusY: number, color: number, alpha: number): void {
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = this.hex(color);
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  private strokeEllipse(context: CanvasRenderingContext2D, x: number, y: number, radiusX: number, radiusY: number, color: number, alpha: number, width: number): void {
    context.save();
    context.globalAlpha = alpha;
    context.strokeStyle = this.hex(color);
    context.lineWidth = width;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  private roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, color: number): void {
    context.fillStyle = this.hex(color);
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
  }

  private strokeRoundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, color: number, alpha: number, lineWidth: number): void {
    context.save();
    context.globalAlpha = alpha;
    context.strokeStyle = this.hex(color);
    context.lineWidth = lineWidth;
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.stroke();
    context.restore();
  }

  private triangle(context: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, color: number): void {
    context.fillStyle = this.hex(color);
    context.beginPath();
    context.moveTo(ax, ay);
    context.lineTo(bx, by);
    context.lineTo(cx, cy);
    context.closePath();
    context.fill();
  }

  private line(context: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, color: number, alpha: number, width: number): void {
    context.save();
    context.globalAlpha = alpha;
    context.strokeStyle = this.hex(color);
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(ax, ay);
    context.lineTo(bx, by);
    context.stroke();
    context.restore();
  }

  private pixelData(color: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${color}"/></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }
}
