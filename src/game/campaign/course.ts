import type Phaser from 'phaser';
import type { LevelConfig } from '../constants';

export interface CourseContext {
  scene: Phaser.Scene;
  level: number;
  config: LevelConfig;
  player: Phaser.Physics.Arcade.Sprite;
  platforms: Phaser.Physics.Arcade.StaticGroup;
  enemies: Phaser.Physics.Arcade.Group;
  papers: Phaser.Physics.Arcade.Group;
  boss: Phaser.Physics.Arcade.Sprite;
  hurt(amount: number): void;
  damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, amount: number): void;
  banner(message: string, color?: string): void;
  refillEmptyPaperAmmo(): void;
  startBossFight(): void;
  finish(): void;
}

export type EnemyHit = 'stomp' | 'paper' | 'companion';

export interface CourseRuntime {
  boss?: {
    update(time: number, delta: number, paperAmmo: number): void;
    acceptsHit(source: EnemyHit): boolean;
    retry(): void;
  };
  update?(time: number, delta: number): void;
  advice?(): string | undefined;
  destroy?(): void;
}
