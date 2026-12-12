// SKYLEDGER boot — wires DOM events to the UI actions, adds drag-to-target
// for cards, keyboard shortcuts, and the ?shot= screenshot states.
import { app, render, handleAction, handleKey, setupShot } from './ui.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  setupShot(shot);
} else {
  render();
}

// One delegated click handler for every [data-action] element.
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  if (dragMoved) { dragMoved = false; return; } // a drag just ended; swallow the click
  handleAction(el.dataset.action, el.dataset.arg, el);
});
document.addEventListener('keydown', (ev) => {
  if (ev.target && ev.target.tagName === 'INPUT') return;
  handleKey(ev.key);
});

// Drag a hand card onto an enemy (click-click also works; this is the
// tactile path). A ghost follows the pointer; dropping on an enemy plays
// the card at it, dropping anywhere else plays non-target cards.
let drag = null;
let dragMoved = false;
document.addEventListener('pointerdown', (ev) => {
  if (app.screen !== 'combat' || app.overlay) return;
  const cardEl = ev.target.closest('.hand .card');
  if (!cardEl) return;
  drag = { index: Number(cardEl.dataset.arg), x: ev.clientX, y: ev.clientY, ghost: null, el: cardEl };
});
document.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.ghost && Math.hypot(dx, dy) > 14) {
    drag.ghost = drag.el.cloneNode(true);
    drag.ghost.style.cssText = 'position:fixed;z-index:80;pointer-events:none;opacity:.92;' +
      'transform:translate(-50%,-60%) rotate(-3deg) scale(1.05);margin:0;';
    document.body.appendChild(drag.ghost);
  }
  if (drag.ghost) {
    drag.ghost.style.left = ev.clientX + 'px';
    drag.ghost.style.top = ev.clientY + 'px';
  }
});
document.addEventListener('pointerup', (ev) => {
  if (!drag) return;
  const wasDrag = !!drag.ghost;
  if (drag.ghost) drag.ghost.remove();
  const index = drag.index;
  drag = null;
  if (!wasDrag) return; // plain click: the click handler deals with it
  dragMoved = true;
  const under = document.elementFromPoint(ev.clientX, ev.clientY);
  const enemyEl = under && under.closest ? under.closest('.fighter.enemy') : null;
  if (enemyEl) {
    handleAction('card', String(index)); // select first if it needs a target
    if (app.selected === index) handleAction('enemy', enemyEl.dataset.arg);
  } else if (ev.clientY < window.innerHeight * 0.72) {
    handleAction('card', String(index)); // dropped on the arena: play untargeted
  }
});
