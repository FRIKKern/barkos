import { all, become, point, say } from '../../desk/dom.js';
import { draw, html, icon } from '../../html.js';
import { TYPES, valueOf, whereIs } from '../../talk/cite.js';

/**
 * What the answers rest on. Each is a button that opens it, and says what stands there now, at the pace of the eye. The sentence
 * around it is never touched: that is what BarkBot said. If something else stood there then, it says that too.
 *
 * @typedef {import('../../talk/contract.js').Cite} Cite
 */

/** What turns when an amount has landed: everything but the amount. @param {HTMLElement} element */
const wordsOf = (element) => [element.className, ...all(element, 'span:not(.n)').map((one) => one.textContent)].join('|');

export class Cites {
  /** @param {any} host @param {HTMLElement} box where the answers are @param {() => void} moved they may have got another length @param {(file: string, at: any, key: string) => void} show `key`: which of them was pressed */
  constructor(host, box, moved, show) {
    Object.assign(this, { host, box, moved, show });
    /** @type {Map<string, import('../../store/pace.js').Seen>} */
    this.seen = new Map();
    for (const type of TYPES) host.watch({ type }, (seen) => this.see(type, seen));
  }

  /** @param {string} type @param {import('../../store/pace.js').Seen} seen */
  see(type, seen) {
    const { moves } = this.host;
    this.seen.set(type, seen);
    const cites = all(this.box, '.cite').filter(({ dataset }) => dataset.type === type);
    if (seen.moment === 'clear') return;
    if (seen.moment === 'count') cites.forEach((element) => this.count(element));
    else {
      const fresh = cites.map((element) => this.draw(/** @type {any} */ (element.dataset)));
      const turning = cites.filter((element, i) => wordsOf(element) !== wordsOf(fresh[i]));
      if (seen.moment === 'near') return moves.near(turning);
      cites.forEach((element, i) => become(element, fresh[i]) && element.setAttribute('aria-disabled', fresh[i].getAttribute('aria-disabled')));
      moves.turned(turning);
    }
    this.moved();
  }

  /** Its amount is on the way. @param {HTMLElement} element */
  count(element) {
    const { type, id, field } = element.dataset;
    const doc = this.seen.get(type).value.find((one) => one.id === id);
    if (doc) say(element.querySelector('.n'), valueOf(doc, field));
  }

  /** What is drawn again is read from the element, and there everything is text. @param {Omit<Cite, 'isBare'> & { isBare?: boolean | string }} cite */
  draw({ type, id, field, place, said, isBare }) {
    const { value, truth } = this.seen.get(type) ?? {};
    const [seen, real] = [value, truth].map((docs) => docs?.find((doc) => doc.id === id));
    const isGone = Boolean(truth) && !real;
    const now = isGone ? 'gone' : real ? valueOf(field === 'state' ? real : (seen ?? real), field) : said;
    // in the past the answer may not have been given yet, and then nothing “was”
    const isOther = !this.host.like && (isGone || (real && valueOf(real, field) !== said));
    // the eye is shown the words that stand in the file, and whoever hears the page is told the rest too
    const isNamed = type === 'task' && !isGone;
    const isAside = isBare || (type === 'decision' && !isGone);
    const figure = field === 'state' || isGone ? 'is' : 'is n';
    const words = isNamed
      ? html`<span class="is">${place}</span> <span class="unseen">${now}${isOther && ` was ${said}`}</span>`
      : html`<span class="at${isAside && ' unseen'}">${place}</span> <span class="${figure}">${now}</span>${isOther && html` <span class="was">was ${said}</span>`}`;
    // a task has the ring it has in the list, where a check says only that it is done, and nothing else
    const ring = type === 'task' && (now === 'Done' ? 'task' : 'circle');
    const mark = ring || (this.host.appFor(this.host.content.one('file', whereIs({ type, id }).file)?.kind)?.mark ?? 'document');
    return draw(
      this.host.document,
      html`<button class="cite${isGone && ' off'}" aria-disabled="${String(isGone)}" data-type="${type}" data-id="${id}" data-field="${field}" data-place="${place}" data-said="${said}" data-is-bare="${isBare && 'yes'}" title="${isAside && place}">${!isBare && icon(mark, 12)} ${words}</button>`,
    );
  }

  /** Which one in which answer. The same figure can stand in many. @param {HTMLElement} element */
  keyOf(element) {
    const message = /** @type {HTMLElement} */ (element.closest('[data-message]'));
    return `${message.dataset.message}/${all(message, '.cite').indexOf(element)}`;
  }

  /** The one that led to what stands beside it, as long as that is the file in front. @param {string | undefined} key @param {string | undefined} file */
  mark(key, file) {
    for (const element of all(this.box, '.cite')) point(element, this.keyOf(element) === key && whereIs(/** @type {any} */ (element.dataset)).file === file);
  }

  /** @param {HTMLElement} element */
  open(element) {
    const { type, id, field } = element.dataset;
    const { file, at } = whereIs({ type, id, field });
    this.show(file, at, this.keyOf(element));
  }
}
