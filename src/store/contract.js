/**
 * The door to the content. What stands behind it, a page's memory or a real Barkpark, always looks like this.
 * The proof, and the words for it, are in `test/store/contract.js`; here is what the code needs of them.
 *
 * @typedef {{ type: string, id: string, rev?: string, order?: number, [field: string]: any }} Doc
 *   One thing: a market, a task, a page. Never changed in place: a change gives a new object.
 * @typedef {{ type: string, id?: string }} Query one thing, or everything of a type in its order
 * @typedef {{ type: string, id: string, rev?: string, set?: Record<string, any>, add?: Record<string, number> }} Edit
 *   `set` puts a value there. `add` counts up or down, so two people can do it at once and both count. `rev` is the version the
 *   person saw. A `set` on something that is there must have it, or somebody else's work could be written over in silence:
 *   without it `commit` throws, for that is a fault in the program and not something a person did
 * @typedef {{ label: string, edits: Edit[] }} Change one thing a person did, however many documents it touches
 * @typedef {'live' | 'saving' | 'offline' | 'stuck'} State
 * @typedef {{ value: Doc[] | Doc | null | undefined, state: State }} News `undefined` until the store knows
 * @typedef {{ id: string, done: Promise<void>, undo(): Commit }} Commit
 *
 * @typedef {object} Store
 * @property {(query: Query, listen: (news: News) => void) => () => void} watch
 * @property {(change: Change) => Commit} commit true on screen in the same frame, saved behind
 * @property {(thing: { type: string, id: string }) => string | undefined} version the one on the screen now, also of what somebody has
 *   taken back: no answer has that in it, and it is put back on top of its version as anything else
 * @property {(id?: string) => Commit | null} undo takes back that change, or my last one
 * @property {(listen: (list: Refused[]) => void) => () => void} refused what waited through a reload and then got a no, oldest
 *   first. At once, and at every change. It stays, through more reloads too, until you say `seen`. Any other no comes by
 *   `done`, and here after a reload if nobody has said `seen` by then
 * @property {(id: string) => void} seen the person has seen that this one was refused
 * @property {(words: string) => Promise<{ type: string, id: string, title: string }[]>} find
 * @property {(listen: (list: Face[] | undefined) => void) => () => void} here everybody who has the desk open, you too. At once,
 *   and at every change. `undefined` when it isn't known, as without a net: that is not the same as nobody
 * @property {(at: At | null) => void} at says what you have in front of you
 * @property {State} state
 * @property {{ id: string, name: string }} me
 * @property {() => void} close
 * @property {Trial | null} [trial]
 *
 * @typedef {{ id: string, label: string, undoes: string | null, code: string, say: string, lost: Lost[] }} Refused
 *   `code` and `say` as in a Refusal. With `undoes` it was an undo that was refused, and `label` is what it would have taken back
 * @typedef {{ type: string, id: string, field: string, mine?: any, add?: number, theirs: any }} Lost
 *   One value of a refused change: `mine` is what the person put there, or `add` what they counted up or down. `theirs` is what
 *   stands there now, and follows along; `null` when there is nothing
 *
 * @typedef {{ file: string, row?: string }} At by their ids. A name or a text never goes this way
 * @typedef {{ id: string, name: string, at: At | null }} Face one person, however many tabs they have
 *
 * @typedef {{ until: string, says: string, more?: string }} Trial
 *   Set when the place behind is only lent. The desk says so from the first second, and never hides it. `more` is for
 *   whoever asks
 */

/** Why a change was taken back. `say` is a sentence for a person; `code` and `clash` are for the program. */
export class Refusal extends Error {
  /**
   * @param {'clash' | 'invalid' | 'no_access' | 'signed_out' | 'gone' | 'broken'} code
   * @param {string} say
   * @param {{ type: string, id: string, field: string, mine: any, theirs: any }[]} [clash]
   */
  constructor(code, say, clash) {
    super(say);
    this.name = 'Refusal';
    this.code = code;
    this.say = say;
    this.clash = clash;
  }
}

/** The things in an answer, whether it is one, many or none. @param {Doc[] | Doc | null | undefined} value */
export const docsOf = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/** @param {{ type: string, id: string }} doc */
export const keyOf = ({ type, id }) => `${type} ${id}`;
