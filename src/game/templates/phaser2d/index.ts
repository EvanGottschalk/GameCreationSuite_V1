import * as Phaser from 'phaser';
import { GAME_COLORS, GAME_LOADER_CROSS_ORIGIN } from '@config/game_config';
import type { GameManifest } from '@/lib/game/manifest';
import type { GameTemplate, MountOptions, RunningGame } from '../../types';
import { gameSizeFor, PlayScene, type SceneData } from './PlayScene';

/**
 * The 2D Phaser template. The canvas keeps the profile's orientation and scales to fit its parent
 * (letterboxed). A newer manifest restarts the scene; a new orientation rebuilds the game.
 */
export const phaser2dTemplate: GameTemplate = {
  id: 'phaser2d',
  gameType: '2d',
  mount(parent: HTMLElement, options: MountOptions): RunningGame {
    let data: SceneData = { ...options };
    let game: Phaser.Game;

    const start = () => {
      const size = gameSizeFor(data.manifest, data.profile);
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent,
        width: size.width,
        height: size.height,
        backgroundColor: GAME_COLORS.letterbox,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        physics: { default: 'arcade', arcade: { debug: false } },
        input: { activePointers: 3 },
        loader: { crossOrigin: GAME_LOADER_CROSS_ORIGIN },
        banner: false,
        scene: [],
      });
      game.scene.add('play', PlayScene, true, data);
    };
    start();

    return {
      update(manifest: GameManifest) {
        const before = gameSizeFor(data.manifest, data.profile);
        data = { ...data, manifest };
        const after = gameSizeFor(manifest, data.profile);
        if (before.width !== after.width || before.height !== after.height) {
          game.destroy(true);
          start();
        } else {
          game.scene.getScene('play')?.scene.restart(data);
        }
      },
      snapshot() {
        return new Promise<HTMLImageElement>((resolve, reject) =>
          game.renderer.snapshot((image) =>
            image instanceof HTMLImageElement ? resolve(image) : reject(new Error('snapshot')),
          ),
        );
      },
      destroy() {
        game.destroy(true);
      },
    };
  },
};
