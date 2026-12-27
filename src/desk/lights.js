import { html } from '../html.js';

/**
 * The three lights of a window, as on a Mac: red closes it, yellow puts it in the Dock, green lets it fill the desk. Their
 * colours are in base.css. The signs are there when the pointer is near, or the keyboard.
 */

/** Drawn on a light of 12 by 12. */
const sign = (path) => html`<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="${path}"/></svg>`;
const CROSS = 'M3.6 3.6L8.4 8.4M8.4 3.6L3.6 8.4';
const LINE = 'M2.8 6H9.2';
/** Two corners that point away from each other. */
const ARROWS = html`<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M3.3 7.1V3.3H7.1ZM8.7 4.9V8.7H4.9Z"/></svg>`;

const light = (act, name, picture) => html`<button data-window-act="${act}" data-press="none" aria-label="${name}">${picture}</button>`;

export const LIGHTS = html`<div class="ctl" role="group" aria-label="Window">${light('close', 'Close', sign(CROSS))}${light('away', 'Minimise', sign(LINE))}${light('fill', 'Fill the desk', ARROWS)}</div>`;
