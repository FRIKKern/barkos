import { focus } from '../../desk/dom.js';
import { fill, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';

/** What stands beside the conversation, as it is drawn: the line between them, the strip with the tabs, and the place of a file. And what a hand does there. */

export function besideHtml() {
  return html`<div class="split" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width of the file"></div>
      <section class="pane" aria-label="Files beside the conversation"><div class="strip"><button class="bt back" data-act="back" aria-label="Conversation">${icon('chevron-right')}<span>Conversation</span></button><div class="seg tabs" role="tablist" aria-label="Files"></div><button class="add" data-act="add" aria-haspopup="menu" aria-expanded="false" aria-label="Open a file">${icon('plus', 14)}</button><span class="sub"></span></div>
        <div class="spot" role="tabpanel" id="beside"></div></section>`;
}

/** The sign of the app that opens it. @param {any} host @param {import('./shelf.js').Tab} tab @returns {string} */
export const markOf = (host, { file }) => host.appFor(host.content.one('file', file)?.kind)?.mark ?? 'document';

/** @param {import('./tabs.js').Tabs} tabs */
export function tabsHtml({ front, host, id, shelf }) {
  const all = shelf.tabs(id).map((tab) => {
    const { title = host.like ? 'Not made yet' : 'Gone' } = host.content.one('file', tab.file) ?? {};
    return tabHtml(tab, { isOn: tab === front, title, mark: markOf(host, tab) });
  });
  return html`${all}`;
}

/** @param {import('./shelf.js').Tab} tab @param {{ isOn: boolean, title: string, mark: string }} as */
function tabHtml({ file, isPinned, isPreview }, { isOn, title, mark }) {
  return html`<div class="tab${isOn && ' on'}${isPreview && ' preview'}${isPinned && ' pinned'}" role="presentation" data-tab="${file}"><button role="tab" aria-selected="${String(isOn)}" aria-controls="beside" tabindex="${isOn ? 0 : -1}" title="${title}">${icon(mark, 14)}<span>${title}</span></button><button class="nail" data-act="pin" tabindex="-1" aria-pressed="${String(isPinned)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${title}">${icon('pin', 12)}</button><button data-act="shut" tabindex="-1" aria-label="Close ${title}">${icon('cross', 12)}</button></div>`;
}

/** What stands on the button that turns to the file in front, where only one of the two has room. @param {string} [mark] */
export const turnsHtml = (mark = 'document') => html`${icon(mark)}<span>File</span>`;

/** Drawn again only for another sign: what a finger is down on must not go from under it. @param {HTMLElement} button @param {string} mark */
export function turnTo(button, mark) {
  if (button.dataset.mark === mark) return;
  button.dataset.mark = mark;
  fill(button, turnsHtml(mark));
}

/** @param {import('./tabs.js').Tabs} tabs @param {Element} element */
export function tabAt({ id, shelf }, element) {
  const file = element.closest('[data-tab]')?.getAttribute('data-tab');
  return shelf.tabs(id).find((tab) => tab.file === file) ?? null;
}

/** What `+` offers: the same as Files. A finger that opens a file has not asked for the keys. @param {import('./tabs.js').Tabs} tabs */
function files(tabs) {
  const { appFor, content, files, press } = tabs.host;
  const isThere = ({ id, kind }) => !appFor(kind).own && (!appFor(kind).holds || content.one(appFor(kind).holds, id));
  const open = (id) => tabs.open(id, undefined, { isPreview: false }) && !press.byFinger && tabs.focus();
  return files().filter(isThere).map(({ id, title, kind }) => ({ text: title, icon: appFor(kind).mark, run: () => open(id) }));
}

/** @param {import('./tabs.js').Tabs} tabs @param {any} event */
function click(tabs, event) {
  const { front, host, strip } = tabs;
  const button = event.target.closest('button');
  if (!button || !(strip.parentElement.contains(button) || button.dataset.act === 'window') || !host.press.counts(event, button)) return;
  const { act } = button.dataset;
  const tab = tabAt(tabs, button);
  if (act === 'back') tabs.toTalk();
  else if (act === 'add') host.menu(button, files(tabs));
  else if (act === 'window') host.open(front.file);
  else if (act === 'pin') tabs.pin(tab);
  else if (act === 'shut') tabs.close(tab);
  else if (tab) tabs.choose(tab);
}

/** @param {import('./tabs.js').Tabs} tabs @param {any} event */
function key(tabs, event) {
  const tab = tabAt(tabs, event.target);
  if (!tab || !keys(event).plain) return;
  const all = tabs.shelf.tabs(tabs.id);
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (step) focus(tabs.button(all.at((all.indexOf(tab) + step) % all.length)));
  else if (event.key === 'Backspace') tabs.close(tab);
  else return;
  event.preventDefault();
}

/** @param {import('./tabs.js').Tabs} tabs */
export function takeHands(tabs) {
  tabs.pane.addEventListener('click', (event) => click(tabs, event));
  tabs.strip.addEventListener('dblclick', (event) => tabs.keep(tabAt(tabs, event.target)));
  tabs.strip.addEventListener('keydown', (event) => key(tabs, event));
}
