// input.js — keyboard controls: move, pass, through-ball, shoot (hold to charge), chip, tackle, sprint.
export function createInput() {
  const input = {
    moveX: 0, moveY: 0, sprint: false,
    passPressed: false, throughPressed: false, chipPressed: false, tacklePressed: false,
    shootHeld: false, shootReleased: false, tacticsPressed: false, subPressed: false,
    formationPressed: 0, startPressed: false,
  };
  const keys = new Set();
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyX' || e.code === 'KeyJ') input.passPressed = true;
    if (e.code === 'KeyC' || e.code === 'KeyK') input.throughPressed = true;
    if (e.code === 'KeyV' || e.code === 'KeyL') input.chipPressed = true;
    if (e.code === 'KeyB' || e.code === 'KeyN') input.tacklePressed = true;
    if (e.code === 'Space') { input.shootHeld = true; e.preventDefault(); }
    if (e.code === 'Tab' || e.code === 'KeyP') { input.tacticsPressed = true; e.preventDefault(); }
    if (e.code === 'KeyT') input.subPressed = true;
    if (e.code === 'Digit1') input.formationPressed = 1;
    if (e.code === 'Digit2') input.formationPressed = 2;
    if (e.code === 'Digit3') input.formationPressed = 3;
    if (e.code === 'Enter') input.startPressed = true;
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') { input.shootHeld = false; input.shootReleased = true; }
  });
  input.poll = () => {
    if (input.autopilot) return; // scripted pilot (playtest) drives moveX/moveY/sprint directly
    input.moveX = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    input.moveY = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  };
  input.consume = () => {
    input.passPressed = input.throughPressed = input.chipPressed = input.tacklePressed = false;
    input.shootReleased = input.tacticsPressed = input.subPressed = input.startPressed = false;
    input.formationPressed = 0;
  };
  return input;
}

export const CONTROLS_TEXT = 'Move WASD/Arrows · X pass · C through-ball · HOLD Space shoot · V chip · B tackle/press · Shift sprint · Tab tactics · 1/2/3 formation · T substitute';
