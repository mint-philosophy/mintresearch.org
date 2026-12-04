import type Phaser from 'phaser';
import { SCENES } from '../constants';
import { GameStateManager } from '../state/GameStateManager';

const keys: Record<string, [string, string, number]> = {
  Left: ['ArrowLeft','ArrowLeft',37], Up: ['ArrowUp','ArrowUp',38], Right: ['ArrowRight','ArrowRight',39],
  Down: ['ArrowDown','ArrowDown',40], Z: ['z','KeyZ',90], B: ['b','KeyB',66], Escape: ['Escape','Escape',27], RunPause: ['p','KeyP',80],
};

// Phaser can replay the same DOM event when several keys change in one frame.
export function oncePerPress(action: () => void): (event: KeyboardEvent) => void {
  const handled = new WeakSet<KeyboardEvent>();
  return event => {
    if (event.repeat || handled.has(event)) return;
    handled.add(event);
    action();
  };
}

export function bindTouchControls(game: Phaser.Game): void {
  const held = new Map<number, string>();
  function send(kind: string, id: string): void {
    const [key, code, keyCode] = keys[id];
    window.dispatchEvent(new KeyboardEvent(kind, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
  }
  function release(pointer: number): void {
    const id = held.get(pointer);
    if (!id) return;
    held.delete(pointer);
    if (![...held.values()].includes(id)) send('keyup', id);
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-dd-key]')) {
    const id = button.dataset.ddKey!;
    if (id === 'B') {
      const sync = () => { button.hidden = !new GameStateManager().tourWon; };
      sync();
      window.addEventListener('data-dash-tour-won', sync);
    }
    button.onpointerdown = event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      const key = id === 'Escape' && game.scene.isActive(SCENES.RUN_BONUS) ? 'RunPause' : id;
      if (![...held.values()].includes(key)) send('keydown', key);
      held.set(event.pointerId, key);
    };
    button.onlostpointercapture = event => release(event.pointerId);
    button.onpointerup = button.onpointercancel = event => release(event.pointerId);
  }
  window.addEventListener('blur', () => { for (const pointer of held.keys()) release(pointer); });
}
