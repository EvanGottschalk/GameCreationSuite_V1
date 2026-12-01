// Entry point of the 2D template's standalone runtime (public/game-runtime/phaser2d.js), built by
// scripts/build-game-runtime.mjs and copied into every export as game.js.
import { phaser2dTemplate } from '../templates/phaser2d';
import { boot } from './boot';

void boot(phaser2dTemplate);
