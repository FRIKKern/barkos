import { isDoing } from './done.js';
import { capital, number } from '../launch/words.js';
import { onTopOf, sameContent } from '../store/edits.js';

/**
 * Somebody else was first. What they did stands, and what you did has been taken back whole. You are shown both, and you
 * choose. Nothing is written over in silence, theirs or yours.
 *
 * It is the same whether the no comes at once or to something that waited through a reload, when whoever made the change is
 * no longer there to explain it. So the words belong to the thing and not to the button: an app says how a clash in its own
 * things is told (`met`, or `gone` when somebody has taken the thing away), and what no app knows is told in general.
 *
 * The question follows along. If the other value changes again while you think, you see that, and your choice is made on top
 * of what you see.
 *
 * Only one thing is done without asking: if what stands there now is exactly what you had in front of you, nobody else has
 * been there, and yours is sent once more. Who was *last* says nothing about that: it may be you, on top of somebody else.
 *
 * @typedef {import('../store/contract.js').Change} Change
 * @typedef {{ text: string, run?: () => void }} Choice without `run` it leaves things as they are
 * @typedef {{ says: string, choices: Choice[] }} Question
 * @typedef {object} Met one value, as each of the two left it
 * @property {string} type
 * @property {string} id
 * @property {string} field
 * @property {any} [mine]
 * @property {any} theirs
 * @property {Record<string, any>} set everything you put in the same thing
 * @property {string} [rev] the version `theirs` is from, also when the whole thing is gone
 * @property {string} who the last one, besides you, to change it since you saw it
 * @property {boolean} isLast whether `theirs` is as they left it, or you have changed it since, in another way or another window
 * @property {boolean} isUndo you didn't write `mine` now: it is what undo would have brought back
 * @property {() => void} again does yours once more, on top of theirs
 * @typedef {{ landed?: () => void, back?: boolean, written?: boolean, undoes?: string, tries?: number }} How `undoes`: the change it takes back
 */

const TRIES = 3;
const LONG = 24; // letters; a value longer than this is not said in a sentence
const PUT_AWAY = { text: 'Fine' };

/** @param {any} value @returns {string | null} */
function inWords(value) {
  if (typeof value === 'number') return number(value);
  return typeof value === 'string' && value && value.length <= LONG ? `“${value}”` : null;
}

/** @param {Met} met @returns {Question} */
function inGeneral({ who, theirs, mine, again }) {
  const [stands, yours] = [inWords(theirs), inWords(mine)];
  if (stands && yours) return { says: `${who} changed this to ${stands} while you had ${yours}.`, choices: [{ text: `Keep ${stands}` }, { text: `Use ${yours}`, run: again }] };
  return { says: `${who} changed the same thing while you did.`, choices: [{ text: 'Keep theirs' }, { text: 'Use mine', run: again }] };
}

/** What was refused after a reload, as the change it was. @param {import('../store/contract.js').Refused} refused @returns {Change & { undoes?: string }} */
function asChange({ label, undoes, lost }) {
  const edits = new Map();
  for (const { type, id, field, mine, add } of lost) {
    const edit = edits.get(`${type} ${id}`) ?? { type, id };
    if (add === undefined) edit.set = { ...edit.set, [field]: mine };
    else edit.add = { ...edit.add, [field]: add };
    edits.set(`${type} ${id}`, edit);
  }
  return { label: undoes ? `Take back “${label}”` : label, edits: [...edits.values()], ...(undoes && { undoes }) };
}

export class Clashes {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** @type {Map<string, () => void>} questions about what was refused after a reload, and how to take each away */
    this.late = new Map();
    desk.store.refused((list) => this.seeLate(list));
  }

  /**
   * A no to something done in this window just now.
   * @param {Change} change @param {How} how @param {{ clash: { type: string, id: string, field: string, theirs: any }[] }} no
   * @param {() => void} [seen] it is settled, or answered. Until then it would be asked again after a reload
   */
  see(change, how, { clash }, seen = () => {}) {
    const tries = (how.tries ?? 0) + 1;
    const [{ type, id, field }] = clash;
    if (tries <= TRIES && this.together(change, how)) return seen();
    if (tries > TRIES || !this.isUntouched(change, clash)) return this.ask(`${type} ${id} ${field}`, change, how, seen);
    this.desk.commit(this.onTopOfNow(change), { ...how, tries });
    seen();
  }

  /** @param {import('../store/contract.js').Refused[]} list */
  seeLate(list) {
    const { desk, late } = this;
    for (const [id, takeAway] of late) if (!list.some((one) => one.id === id)) (late.delete(id), takeAway());
    for (const one of list) {
      if (late.has(one.id)) continue;
      const seen = () => desk.store.seen(one.id);
      const change = asChange(one);
      if (desk.isWriting(change)) {
        seen(); // the words wait in a draft, and the page they belong to puts them in their place
        continue;
      }
      const how = { back: one.undoes !== null, undoes: one.undoes ?? undefined };
      late.set(one.id, () => desk.notes.unask(one.id));
      if (this.retryFile(one.id, change, one, seen)) continue;
      if (one.code !== 'clash') desk.notes.ask(one.id, () => ({ says: `“${change.label}” was not saved. ${one.say}`, choices: [PUT_AWAY] }), seen);
      else if (this.together(change, how)) seen();
      else this.ask(one.id, change, how, seen);
    }
  }

  /**
   * The file is the way back to its drafts. What else an app has made out of somebody's words (its `missed`) stands nowhere now, so they are
   * said whole. Keep the question until somebody tries again, even through a reload. If somebody has put it back meanwhile, and not as you
   * left it, you are asked about that.
   * @param {string} key @param {Change} change @param {{ say?: string, code?: string }} no @param {() => void} seen
   */
  retryFile(key, change, { say, code }, seen) {
    const file = change.edits.find(({ type, set }) => type === 'file' && set?.kind);
    const { desk } = this;
    // somebody was first with what the store has a version of: then the question is who, and what they did
    const wasThere = change.edits.some((edit) => desk.store.version(edit) !== undefined);
    const isMet = code === 'clash' && wasThere;
    const words = !file && !isMet && desk.apps.map((app) => app.missed?.(change)).find(Boolean);
    if (!file && !words) return false;
    // your tick may still wait for a task that was refused: only what has its words stands
    const stands = () => change.edits.some(({ type, id }) => desk.content.one(type, id)?.title);
    // another tab may have tried already
    const settle = () => (wasThere && !this.isAsWanted(change) ? this.ask(key, change, {}, seen) : seen());
    if (words && stands()) return settle(), true;
    const run = () => {
      if (words && stands()) return settle();
      seen();
      if (words) return void desk.commit(this.onTopOfNow(this.withYours(change)));
      if (!desk.content.one('file', file.id)) desk.commit(change);
      desk.open(file.id);
    };
    const says = words ? `“${words}” was not saved. ${say}` : `The ${file.set.kind} you made was not saved. ${say}`;
    desk.notes.ask(key, () => ({ says, choices: [{ text: 'Not Now' }, { text: 'Try Again', run }] }));
    return true;
  }

  /**
   * What you have done since with a thing that was refused, as a tick, and not what it was made with. The thing itself can't be shown
   * without its words, but the list of what has been done knows, whether the tick still waits or is saved.
   * @param {Change} change @returns {Change}
   */
  withYours(change) {
    const changes = this.desk.content.all('change'); // the last first
    const since = changes.filter((one) => !one.undone && isDoing(changes, one)).flatMap(({ edits }) => edits);
    const last = ({ type, id }, field) => since.find((edit) => edit.type === type && edit.id === id && edit.set && field in edit.set);
    const yours = (edit) => Object.fromEntries(Object.entries(edit.set).map(([field, first]) => [field, last(edit, field)?.set[field] ?? first]));
    return { ...change, edits: change.edits.map((edit) => (edit.set ? { ...edit, set: yours(edit) } : edit)) };
  }

  /** @param {string} key @param {Change} change @param {How} how @param {() => void} [answered] */
  ask(key, change, how, answered) {
    const { notes, store } = this.desk;
    const follow = () => (this.isAsWanted(change) ? notes.unask(key) : notes.redraw(key));
    const stops = change.edits.map(({ type, id }) => store.watch({ type, id }, follow));
    notes.ask(key, () => this.question(this.onTopOfNow(change), change, how), () => {
      for (const stop of stops) stop();
      answered?.();
    });
  }

  // ---------- what stands there now ----------

  /** @param {{ type: string, id: string }} edit @param {string} field */
  now({ type, id }, field) {
    return this.desk.content.one(type, id)?.[field] ?? null;
  }

  /** Whether everything still is as the person saw it, by what the store says and by what is on the screen. @param {Change} change @param {{ type: string, id: string, field: string, theirs: any }[]} clash */
  isUntouched(change, clash) {
    const values = change.edits.flatMap((/** @type {any} */ edit) => Object.keys(edit.set ?? {}).map((field) => ({ edit, field })));
    return values.every(({ edit, field }) => {
      const no = clash.find((one) => one.type === edit.type && one.id === edit.id && one.field === field);
      const isAsSeen = (value) => edit.saw && sameContent(value ?? null, edit.saw[field]);
      return isAsSeen(this.now(edit, field)) && (!no || isAsSeen(no.theirs));
    });
  }

  /** Somebody has done the same in the meantime, or it has got through after all. @param {Change} change */
  isAsWanted(change) {
    return change.edits.every((edit) => edit.set && Object.entries(edit.set).every(([field, mine]) => sameContent(this.now(edit, field), mine)));
  }

  /**
   * What stands there is what you put there, but somebody else has put it there again since: then it is theirs, and undo
   * would take back their work and not yours. What has been undone doesn't count.
   * @param {Change} change yours
   */
  doneAgain({ edits }) {
    const values = edits.flatMap(({ type, id, set = {} }) => Object.entries(set).map(([field, mine]) => ({ type, id, field, mine, theirs: this.now({ type, id }, field) })));
    const all = this.desk.content.all('change');
    return values.find((value) => {
      const last = this.desk.changesTo(value).find((change) => !change.undone && isDoing(all, change));
      return last && last.by !== this.desk.store.me.id && sameContent(value.theirs, value.mine);
    });
  }

  /**
   * What has been done to a value since the person saw it, the last first. It is followed backwards, change by change, until
   * the value is as they saw it. After a reload nobody knows what they saw, and then it is all of it.
   */
  since({ type, id, field, saw }) {
    let value = this.now({ type, id }, field);
    const since = [];
    for (const change of this.desk.changesTo({ type, id, field })) {
      if (saw && sameContent(value, saw[field])) break;
      since.push(change);
      const back = change.back.find((edit) => edit.type === type && edit.id === id);
      value = field in (back?.set ?? {}) ? back.set[field] : value + (back?.add?.[field] ?? 0);
    }
    return since;
  }

  /**
   * Two people who each give a window to somebody have both given it: there is nothing to choose between. Taken back, only
   * those go whom this change let in.
   * @param {Change} change @param {How} how @returns {boolean} whether it could be settled like that
   */
  together(change, how) {
    const { content } = this.desk;
    const [edit] = change.edits;
    if (change.edits.length > 1 || edit.type !== 'file' || !edit.set?.people) return false;
    const file = content.one('file', edit.id);
    let people = [...new Set([...file.people, ...edit.set.people])];
    if (how.back) {
      const undone = how.undoes && content.one('change', how.undoes);
      if (!undone) return false;
      const [was, became] = [undone.back[0].set.people ?? [], undone.edits[0].set.people];
      people = file.people.filter((id) => was.includes(id) || !became.includes(id));
    }
    if (!sameContent(people, file.people)) this.desk.commit({ ...change, edits: [onTopOf(file, { people })] }, { ...how, tries: (how.tries ?? 0) + 1 });
    return true;
  }

  /** The same change, made on top of what can be seen now, also where something has been taken away. @param {Change} change @returns {Change} */
  onTopOfNow(change) {
    const { content, store } = this.desk;
    const now = (edit) => content.one(edit.type, edit.id) ?? { ...edit, rev: store.version(edit) ?? edit.rev };
    return { ...change, edits: change.edits.map((edit) => (edit.set ? { ...edit, ...onTopOf(now(edit), edit.set) } : edit)) };
  }

  /**
   * @param {Change} change on top of what stands there now @param {Change} first as it was made @param {How} how
   * @returns {Question}
   */
  question(change, first, how) {
    const { apps, services, store } = this.desk;
    const again = () => this.desk.commit(change, { ...how, tries: TRIES });
    /** @type {Met[]} */
    const values = first.edits.flatMap((/** @type {any} */ { type, id, set = {}, saw }) =>
      Object.entries(set).map(([field, mine]) => {
        const since = this.since({ type, id, field, saw });
        const other = since.find((one) => one.by !== store.me.id);
        const who = other ? capital(this.desk.whoDid(other)) : 'You, in another window,';
        return { type, id, field, mine, set, theirs: this.now({ type, id }, field), rev: store.version({ type, id }), who, isLast: !other || other === since[0], isUndo: Boolean(how.back), again };
      }),
    );
    for (const app of apps)
      for (const value of values) {
        const told = this.desk.content.one(value.type, value.id) ? app.met?.(services, value) : app.gone?.(services, value);
        if (told) return { ...told, choices: told.choices.length ? told.choices : [PUT_AWAY] };
      }
    const other = values.find(({ mine, theirs }) => !sameContent(mine, theirs));
    return other ? inGeneral(other) : { says: `“${change.label}” was not saved. Somebody else was first.`, choices: [PUT_AWAY] };
  }
}
