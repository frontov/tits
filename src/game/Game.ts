import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { BriefingScene } from './scenes/BriefingScene';
import { CharacterSelectScene } from './scenes/CharacterSelectScene';
import { ControlsScene } from './scenes/ControlsScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { VictoryScene } from './scenes/VictoryScene';

type RetinaGameConfig = Phaser.Types.Core.GameConfig & {
  resolution: number;
};

export function createGame(): Phaser.Game {
  const size = viewportSize();
  const config: RetinaGameConfig = {
    type: Phaser.AUTO,
    parent: 'app',
    width: size.width,
    height: size.height,
    resolution: renderResolution(),
    backgroundColor: '#101418',
    render: {
      antialias: true,
      antialiasGL: true,
      roundPixels: true,
      powerPreference: 'high-performance',
    },
    physics: {
      default: 'arcade',
      arcade: { debug: false },
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    scene: [BootScene, MenuScene, ControlsScene, CharacterSelectScene, BriefingScene, GameScene, GameOverScene, VictoryScene],
  };
  const game = new Phaser.Game(config);
  installViewportResize(game);
  return game;
}

function renderResolution(): number {
  return Math.min(window.devicePixelRatio || 1, 2);
}

function viewportSize(): { width: number; height: number } {
  const viewport = window.visualViewport;
  return {
    width: Math.round(viewport?.width ?? window.innerWidth),
    height: Math.round(viewport?.height ?? window.innerHeight),
  };
}

function installViewportResize(game: Phaser.Game): void {
  const resize = () => {
    const { width, height } = viewportSize();
    game.scale.resize(width, height);
  };
  const delayedResize = () => window.setTimeout(resize, 80);

  window.visualViewport?.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('scroll', resize);
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', delayedResize);
}
