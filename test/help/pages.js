import { FIXED } from '../../src/apps/document/writing/places.js';
import { kelvin } from '../../src/store/kelvin.js';
import { Place } from '../../src/store/place.js';
import { open } from '../stand-in/browser.js';
import { Pen } from '../stand-in/pen.js';

/** Two whole desks on one page, each with a hand on the keys. */

export const breath = () => new Promise((go) => setTimeout(go, 2));

/** @param {Place} place @param {string} id @param {string} name */
export async function sit(place, id, name) {
  const b = await open('#write', { place, person: { id, name } });
  return Object.assign(b, { pen: new Pen(b) });
}

/** Nora and Mateo, each at their own desk. @param {any[]} [docs] what is on the page from before */
export async function two(docs = []) {
  const place = new Place({ docs: [...kelvin(), ...docs] });
  const people = [await sit(place, 'nora', 'Nora Lind'), await sit(place, 'mateo', 'Mateo Cruz')];
  const [nora, mateo] = people;
  /** Time goes on for both. @param {number} ms */
  const run = async (ms) => {
    for (let t = 0; t < ms; t += 50) {
      for (const b of people) b.run(50);
      await breath();
    }
  };
  return { place, nora, mateo, run };
}

/** What stands on the page, a line for each paragraph. */
export const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));

export const passage = (id, place, text, more = {}) => ({ type: 'passage', id, page: 'launch', place, kind: 'p', from: '', text, gone: false, ...more });
/** A page to scroll in. */
export const long = Array.from({ length: 24 }, (_, i) => passage(`note-${String(i).padStart(2, '0')}`, FIXED.why + 1000 * (i + 1), `Note ${i} is about something that somebody once wanted to remember.`));
