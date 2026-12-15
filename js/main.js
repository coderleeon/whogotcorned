import { createGame } from './game.js';
import { createUI } from './ui.js';
import { mountOnlineCounter } from './presence.js';
import { loadPassport } from './passport.js';

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const ui = createUI();
const game = createGame(canvas, ui);

mountOnlineCounter(document.getElementById('online-count'));
ui.setPassportCount(loadPassport().length);

ui.onPlayAgain(() => game.playAgain());
game.start();

let resizeFrame = null;
function scheduleResize() {
  if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = null;
    game.resize();
    ui.redraw();
  });
}

window.addEventListener('resize', scheduleResize);
window.addEventListener('orientationchange', scheduleResize);

if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(scheduleResize);
  observer.observe(stage);
}

// Stop iOS from zooming when someone taps twice while throwing.
document.addEventListener('gesturestart', (event) => event.preventDefault());
document.addEventListener('dblclick', (event) => event.preventDefault(), { passive: false });
