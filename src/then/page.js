import { Page } from '../apps/document/page.js';
import { Face } from '../apps/document/writing/face.js';
import { There } from '../apps/document/writing/there.js';
import { draw, html } from '../html.js';
import { waiting } from '../launch/markets.js';
import { sameContent } from '../store/edits.js';

/**
 * A page as it stood: its own blocks and sentences, with no hand on it, nothing on its way and nobody's cursor. It is made anew
 * for each point. The living paper joins what comes to what stood there a moment ago, and then there and back could differ.
 */
export class PageThen extends Page {
  write() {
    const { host, column, blocks } = this;
    const paper = /** @type {any} */ (new There(host.file.id, (type) => (type === 'change' ? [] : host.content.all(type))));
    this.paper = paper;
    this.renew();
    for (const { id, kind, from, ...base } of paper.look()) paper.add({ ...paper.paras.get(id), id, kind, from, text: base.text, gone: base.gone, place: base.place, base });
    const still = { hand: { standing: () => new Map(), elementOf: () => null }, choices: new Map(), renew() {}, reshape() {} };
    const alone = { ...host, here: { ...host.here, areOthers: false } }; // where others can be, nobody has a cursor here either
    this.face = new Face(/** @type {any} */ ({ host: alone, column, paper, blocks, ...still, sentence: (name, text) => this.sentence(name, text) }));
    this.face.show();
  }

  /** The markets that wait, and those that are ready and have a row now, or it would go as soon as you looked. */
  block() {
    return super.block(this.markets.filter((market) => waiting([market]).length || this.host.like?.some((one) => sameContent(one, market))));
  }

  /** The words, and nobody in them. */
  sentence(_name, text) {
    return draw(this.host.document, html`<p>${text}</p>`);
  }
}
