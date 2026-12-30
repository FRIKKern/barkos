/** A hand on the clock, and what it sees. */

/** @param {any} b a browser with a desk in it */
export function takesTheClock(b) {
  const hand = (type, px = 0) => b.fire(b.one('.clock'), type, { clientX: 1500 - px, buttons: type === 'pointerup' ? 0 : 1 });
  return Object.assign(b, {
    comes: () => b.fire(b.one('.clock'), 'pointerenter'),
    hold: () => hand('pointerdown'),
    pull: (px) => (hand('pointermove', px), b.frame()),
    draw: (px) => (b.hold(), b.pull(px)),
    letGo: () => hand('pointerup'),
    was: (file) => b.one(`[data-then="${file}"]`),
    chip: () => b.text('.when'),
    isPast: () => b.element.classList.contains('past'),
  });
}

/** What the windows say: not who is there, nor where the keys are. @param {(file: string) => any} win */
export function says(win) {
  const [page, table, list, still] = ['launch', 'markets', 'tasks', 'still'].map((file) => win(file).cloneNode(true));
  page.querySelectorAll('.car').forEach((one) => one.remove());
  return [[page, '[data-para], .lr, .decide'], [table, '[data-stock-now], .say, .fig, .tot, .st'], [list, '.gl, .tk1'], [still, '.under']].map(([box, what]) => box.querySelectorAll(what).map((one) => one.textContent));
}
