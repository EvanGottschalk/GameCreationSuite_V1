import * as Phaser from 'phaser';
import { GAME_COLORS, GAME_FONT, GAME_SIZE, GAME_TEXT, GAME_TUNING } from '@config/game_config';
import { UI_SIZE_SCALE, type UiProfileId } from '@config/game_platform_config';
import type { GameManifest, ManifestAsset } from '@/lib/game/manifest';
import type { PlayEvents } from '../../types';
import {
  coverScale,
  fitScale,
  joystickVelocity,
  pickRoles,
  shownAssets,
  spawnPoints,
  steer,
  type Point,
} from './plan';

export interface SceneData extends PlayEvents {
  manifest: GameManifest;
  profile: UiProfileId;
}

type Body = Phaser.Types.Physics.Arcade.ImageWithDynamicBody;

const PLACEHOLDER = {
  player: 'placeholder:player',
  collectible: 'placeholder:collectible',
  obstacle: 'placeholder:obstacle',
};
const textureKey = (a: ManifestAsset) => `asset:${a.id}:${a.fileKey}`;

/**
 * The starter game: the best Character is the player, Items are collectibles, Objects are
 * obstacles, and the best Setting is the background. Missing roles use simple shapes.
 */
export class PlayScene extends Phaser.Scene {
  private config!: SceneData;
  private player!: Body;
  private score = 0;
  private scoreText!: Phaser.GameObjects.Text;
  private keys: {
    cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
    wasd?: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  } = {};
  private target: Point | null = null;
  private stick: { base: Point; knob: Point; pointerId: number } | null = null;
  private stickGraphics!: Phaser.GameObjects.Graphics;
  private failed = new Set<string>();

  constructor() {
    super('play');
  }

  init(data: SceneData) {
    this.config = data;
    this.score = 0;
    this.target = null;
    this.stick = null;
    this.failed = new Set();
  }

  private get settings() {
    return this.config.manifest.profiles[this.config.profile];
  }

  private get uiScale() {
    return UI_SIZE_SCALE[this.settings.size];
  }

  preload() {
    const roles = pickRoles(this.config.manifest);
    const assets = [roles.player, roles.background, ...roles.collectibles, ...roles.obstacles];
    for (const a of assets) {
      if (a && !this.textures.exists(textureKey(a))) this.load.image(textureKey(a), a.url);
    }
    // A file that can't load falls back to its role's shape.
    this.load.on('loaderror', (file: Phaser.Loader.File) => this.failed.add(file.key));
  }

  /** The texture for an asset, or the role's placeholder shape. */
  private texture(asset: ManifestAsset | null, placeholder: string): string {
    return asset && !this.failed.has(textureKey(asset)) && this.textures.exists(textureKey(asset))
      ? textureKey(asset)
      : placeholder;
  }

  private makePlaceholders(side: number) {
    const shapes: [string, number, number][] = [
      [PLACEHOLDER.player, GAME_COLORS.player, side * GAME_TUNING.playerSize],
      [PLACEHOLDER.collectible, GAME_COLORS.collectible, side * GAME_TUNING.collectibleSize],
      [PLACEHOLDER.obstacle, GAME_COLORS.obstacle, side * GAME_TUNING.obstacleSize],
    ];
    for (const [key, color, size] of shapes) {
      if (this.textures.exists(key)) continue;
      const g = this.make.graphics({}, false);
      g.fillStyle(color, 1);
      if (key === PLACEHOLDER.obstacle) g.fillRoundedRect(0, 0, size, size, size * 0.18);
      else g.fillCircle(size / 2, size / 2, size / 2);
      g.generateTexture(key, size, size);
      g.destroy();
    }
  }

  /** An image sized to fit a `size` box, with its physics body matching. */
  private sized<T extends Phaser.GameObjects.Image>(image: T, size: number): T {
    image.setScale(fitScale(image.width, image.height, size));
    return image;
  }

  create() {
    const { width: W, height: H } = this.scale.gameSize;
    const side = Math.min(W, H);
    this.makePlaceholders(side);
    const roles = pickRoles(this.config.manifest);

    // Background: the Setting, covering the screen; otherwise a plain sky.
    const bg = this.texture(roles.background, '');
    if (bg) {
      const image = this.add.image(W / 2, H / 2, bg).setDepth(-10);
      image.setScale(coverScale(image.width, image.height, W, H));
    } else {
      this.add.rectangle(W / 2, H / 2, W, H, GAME_COLORS.sky).setDepth(-10);
    }
    this.physics.world.setBounds(0, 0, W, H);

    // Player.
    const start = { x: W / 2, y: H * 0.7 };
    this.player = this.sized(
      this.physics.add.image(start.x, start.y, this.texture(roles.player, PLACEHOLDER.player)),
      side * GAME_TUNING.playerSize,
    );
    this.player.setCollideWorldBounds(true).setDepth(5);

    const margin = side * GAME_TUNING.obstacleSize;
    const gap = side * GAME_TUNING.spawnGap;
    const area = { width: W, height: H, margin };

    // Obstacles block the player.
    const obstacles = this.physics.add.staticGroup();
    // Missing Objects or Items are drawn as simple shapes, so the game is always playable.
    const obstaclePoints = spawnPoints(GAME_TUNING.obstacles, area, [start], gap * 1.5);
    obstaclePoints.forEach((p, i) => {
      const image = obstacles.create(
        p.x,
        p.y,
        this.texture(roles.obstacles[i] ?? null, PLACEHOLDER.obstacle),
      ) as Phaser.Types.Physics.Arcade.ImageWithStaticBody;
      this.sized(image, side * GAME_TUNING.obstacleSize).refreshBody();
    });
    this.physics.add.collider(this.player, obstacles);

    // Collectibles respawn elsewhere when picked up.
    const points = spawnPoints(GAME_TUNING.collectibles, area, [start, ...obstaclePoints], gap);
    points.forEach((p, i) => {
      const item = this.sized(
        this.physics.add.image(
          p.x,
          p.y,
          this.texture(roles.collectibles[i] ?? null, PLACEHOLDER.collectible),
        ),
        side * GAME_TUNING.collectibleSize,
      );
      item.setImmovable(true);
      const baseScale = item.scale;
      this.tweens.add({
        targets: item,
        y: p.y - side * GAME_TUNING.bobHeight,
        duration: GAME_TUNING.bobMs,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.physics.add.overlap(this.player, item, () => {
        if (!item.active) return;
        this.score += 1;
        this.scoreText.setText(GAME_TEXT.score(this.score));
        this.config.onScore?.(this.score);
        item.disableBody(true, false);
        this.tweens.add({
          targets: item,
          scale: baseScale * GAME_TUNING.collectPop,
          alpha: 0,
          duration: GAME_TUNING.collectMs,
          onComplete: () => {
            const [next] = spawnPoints(1, area, [this.player, ...obstaclePoints], gap);
            item.enableBody(true, next.x, next.y, true, true);
            item.setAlpha(1).setScale(baseScale);
          },
        });
      });
    });

    this.createHud(W, H, shownAssets(roles).length === 0);
    this.createControls();
    this.config.onReady?.({ assets: shownAssets(roles) });
  }

  private createHud(W: number, H: number, empty: boolean) {
    const scale = this.uiScale;
    const size = Math.round(GAME_TUNING.hudFontSize * scale);
    const m = GAME_TUNING.hudMargin * scale;
    const small = `${Math.round(size * GAME_TUNING.hintFontScale)}px`;
    const style = {
      fontFamily: GAME_FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color: GAME_COLORS.hudText,
      shadow: { offsetX: 0, offsetY: 2, color: GAME_COLORS.hudShadow, blur: 6, fill: true },
    };
    this.scoreText = this.add.text(m, m, GAME_TEXT.score(0), style).setDepth(20);
    const hint = this.add
      .text(W / 2, H - m, GAME_TEXT.controlsHint[this.settings.controls], {
        ...style,
        fontSize: small,
        fontStyle: 'normal',
      })
      .setOrigin(0.5, 1)
      .setDepth(20);
    this.tweens.add({
      targets: hint,
      alpha: 0,
      delay: GAME_TUNING.hintMs,
      duration: GAME_TUNING.fadeMs,
    });
    if (empty) {
      this.add
        .text(W / 2, H * 0.35, GAME_TEXT.emptyHint, {
          ...style,
          fontSize: small,
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: W * 0.8 },
        })
        .setOrigin(0.5)
        .setDepth(20);
    }
  }

  private createControls() {
    const controls = this.settings.controls;
    if (controls === 'keyboard' && this.input.keyboard) {
      this.keys.cursors = this.input.keyboard.createCursorKeys();
      this.keys.wasd = this.input.keyboard.addKeys('W,A,S,D') as typeof this.keys.wasd;
    }
    this.stickGraphics = this.add.graphics().setDepth(30);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (controls === 'joystick') {
        this.stick = { base: { x: p.x, y: p.y }, knob: { x: p.x, y: p.y }, pointerId: p.id };
      } else if (controls === 'tap' || controls === 'mouse') {
        this.target = { x: p.x, y: p.y };
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.stick && p.id === this.stick.pointerId && p.isDown) {
        this.stick.knob = { x: p.x, y: p.y };
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.stick && p.id === this.stick.pointerId) this.stick = null;
    });
  }

  private drawStick() {
    const g = this.stickGraphics;
    g.clear();
    if (!this.stick) return;
    const r = GAME_TUNING.joystickRadius * this.uiScale;
    const { base, knob } = this.stick;
    const dx = knob.x - base.x;
    const dy = knob.y - base.y;
    const d = Math.hypot(dx, dy);
    const k = d > r ? r / d : 1;
    g.fillStyle(GAME_COLORS.joystickBase, GAME_COLORS.joystickAlpha).fillCircle(base.x, base.y, r);
    g.fillStyle(GAME_COLORS.joystickBase, GAME_COLORS.knobAlpha).fillCircle(
      base.x + dx * k,
      base.y + dy * k,
      r * 0.45,
    );
  }

  update() {
    const speed = GAME_TUNING.playerSpeed;
    let v: Point = { x: 0, y: 0 };
    const { cursors, wasd } = this.keys;
    if (cursors && wasd) {
      const x =
        Number(cursors.right.isDown || wasd.D.isDown) -
        Number(cursors.left.isDown || wasd.A.isDown);
      const y =
        Number(cursors.down.isDown || wasd.S.isDown) - Number(cursors.up.isDown || wasd.W.isDown);
      const d = Math.hypot(x, y) || 1;
      v = { x: (x / d) * speed, y: (y / d) * speed };
    } else if (this.stick) {
      const r = GAME_TUNING.joystickRadius * this.uiScale;
      v = joystickVelocity(
        this.stick.knob.x - this.stick.base.x,
        this.stick.knob.y - this.stick.base.y,
        r,
        speed,
      );
    } else if (this.target) {
      v = steer(this.player, this.target, speed, GAME_TUNING.arriveDistance);
      if (v.x === 0 && v.y === 0) this.target = null;
    }
    this.player.setVelocity(v.x, v.y);
    if (v.x !== 0) this.player.setFlipX(v.x < 0);
    this.drawStick();
  }
}

/** The logical game size for a profile's orientation. */
export function gameSizeFor(manifest: GameManifest, profile: UiProfileId) {
  return GAME_SIZE[manifest.profiles[profile].orientation];
}
