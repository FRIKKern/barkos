import { html, icon } from '../html.js';
import { prefix } from '../keyboard.js';

/**
 * The pieces an answer in ⌘K is made of: one large thing, what it rests on, and at most one thing to do about it.
 * Apps build their answers from these, so every answer looks like the others.
 *
 * `Words` are text, or a piece of html`…` where something in a sentence should stand out.
 *
 * @typedef {string | number | import('../html.js').Piece} Words
 */

/** @param {Words} title @param {Words} [aside] */
export const top = (title, aside) => html`<div class="ah"><span>${title}</span>${aside}</div>`;

/** @param {Words} words */
export const dim = (words) => html`<span class="dim">${words}</span>`;

/** @param {Words} figure @param {Words} words */
export const big = (figure, words) => html`<div class="big"><b>${figure}</b><span>${words}</span></div>`;

/** @param {[Words, Words][]} pairs */
export const facts = (pairs) => html`<div class="fx">${pairs.map(([name, fact]) => html`<div><span>${name}</span><span>${fact}</span></div>`)}</div>`;

/** @param {Words} words */
export const tale = (words) => html`<p class="tale">${words}</p>`;

/** The one thing to do. @param {{ document: Document }} desk @param {string} act @param {Words} words @param {{ soft?: boolean, why?: string }} [how] */
export const go = (desk, act, words, { soft = false, why = '' } = {}) =>
  html`<button class="go${soft && ' soft'}" data-act="${act}"><span>${words}</span><span class="k">${prefix(desk.document, false, 12)}${icon('arrow-return', 13)}</span></button>${why && html`<p class="so">${why}</p>`}`;

/** Something that can't be done from here, and why. @param {Words} words @param {Words} why */
export const cannot = (words, why) => html`<button class="go soft off" data-act="none" aria-disabled="true"><span>${words}</span></button><p class="so">${why}</p>`;
