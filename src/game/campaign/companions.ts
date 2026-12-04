import Phaser from 'phaser';
import type { CourseContext } from './course';
import { dress } from './outfits';
import { courseVisits, PageBirdVisits } from './visits';
import type { GameStateManager } from '../state/GameStateManager';
import type { WrenCompanion } from '../systems/WrenCompanion';

type Sprite = Phaser.Physics.Arcade.Sprite;
type Point = {x: number; y: number};

export class FieldCompanions {
  private outfit!: Phaser.GameObjects.Graphics;
  private birdHat?: Phaser.GameObjects.Graphics;
  private visits: PageBirdVisits;
  private featherIn = 1200;
  private puffLeft = 0;

  constructor(private ctx: CourseContext, private carol: WrenCompanion | null, private save: GameStateManager) {
    this.visits = courseVisits(ctx);
    this.changeOutfit();
  }

  changeOutfit(): void {
    this.outfit?.destroy(); this.birdHat?.destroy();
    const selected = this.save.outfitFor(this.ctx.level);
    this.outfit = dress(this.ctx.scene, selected).setDepth(108);
    this.birdHat = this.carol && selected === 'bush' ? dress(this.ctx.scene, 'bush').setDepth(111) : undefined;
  }

  private nearest(group: Phaser.Physics.Arcade.Group, from: Point, radius: number): Sprite | undefined {
    let found: Sprite | undefined;
    for (const obj of group.getChildren()) {
      const target = obj as Sprite;
      if (!target.active || !target.body?.enable) continue;
      const distance = Math.hypot(target.x - from.x, target.y - from.y);
      if (distance < radius) { found = target; radius = distance; }
    }
    return found;
  }

  advice(): string | undefined {
    const {player, config} = this.ctx;
    const nearest = this.nearest(this.ctx.enemies, player, 210);
    if (nearest) return (nearest.x < player.x ? 'Behind you! ' : 'Just ahead! ') +
      (nearest.getData('isBoss') ? 'I can help with feathers while you throw papers.' : 'Jump on its head. I’ll cover you with feathers.');
    const flag = config.checkpoints.find(p => p.x > player.x && p.x - player.x < 430);
    if (flag) return 'There’s a checkpoint just ahead' + (flag.y < player.y - 36 ? ' on the ledge above us.' : ' along this path.');
    const paper = this.nearest(this.ctx.papers, player, 250);
    if (paper) return 'I see a paper ' + (paper.y < player.y - 45 ? 'overhead. A double jump will reach it.' : paper.x < player.x ? 'just behind you.' : 'ahead of us. Pick it up for ammo.');
    return undefined;
  }

  update(delta: number): void {
    const {player,scene} = this.ctx;
    const s = Math.min(1.8, player.displayWidth / 40);
    this.outfit.setPosition(player.x, player.y - player.displayHeight * .31).setScale(player.flipX ? -s : s,s);
    if (this.carol) {
      const bird = this.carol.sprite;
      this.birdHat?.setPosition(bird.x, bird.y - bird.displayHeight * .37).setScale(bird.flipX ? -.57 : .57,.57);
      this.featherIn -= delta;
      this.puffLeft = Math.max(0, this.puffLeft - delta);
      if (this.featherIn <= 0) {
        const target = this.nearest(this.ctx.enemies, bird, this.save.tourWon ? 260 : 178);
        if (target) {
          this.puffLeft = 550;
          this.featherIn = this.save.tourWon ? 2050 : 3300;
          const feather = scene.add.graphics().setDepth(109).setPosition(bird.x,bird.y);
          feather.fillStyle(0xeac896).fillEllipse(0,0,17,6);
          feather.lineStyle(1,0x805c46).lineBetween(-9,0,8,0).lineBetween(0,0,4,-3);
          scene.tweens.add({ targets: feather, x: target.x, y: target.y, angle: 210, duration: 290,
            onComplete: () => {
              if (target.active && Math.hypot(feather.x-target.x,feather.y-target.y) < 70) this.ctx.damageEnemy(target,this.save.tourWon ? 2 : 1);
              feather.destroy();
            } });
        } else this.featherIn = 300;
      }
      this.carol.plump(this.puffLeft / 550, this.save.tourWon);
    }
    this.visits.update(delta);
  }

  releaseVisit(): void { this.visits.release(); }

  destroy(): void {
    this.visits.destroy();
    this.outfit.destroy();
    this.birdHat?.destroy();
  }
}
