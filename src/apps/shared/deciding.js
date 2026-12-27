import { move, moveBack, moveWords, tell, untell } from '../../launch/decision.js';
import { inText } from '../../launch/markets.js';
import { capital, number } from '../../launch/words.js';

/**
 * Making the decision, from wherever it is offered: the page, an answer in ⌘K, or a note. It is one decision, so it is
 * made in one place.
 * @param {any} desk what an app may ask for (see docs/SHAPE.md)
 */
export function deciding(desk) {
  const decision = () => desk.content.one('decision', 'february');
  const seen = () => ({ decision: decision(), task: desk.content.one('task', decision().task) });
  const market = () => desk.content.one('market', decision()?.market);
  /** What it takes to decide may have been deleted. Then nobody can, and this is why. */
  const gone = () => (!decision() ? 'The decision is gone' : !market() ? 'The market it is about is gone' : '');
  const isMoved = () => decision()?.state === 'moved';
  const now = () => desk.time.moment();
  /** "you", or the name of whoever got there first. */
  const decider = () => desk.whoDid(desk.content.all('change').find((change) => !change.undone && change.edits.some((edit) => edit.type === 'decision')));
  const showTable = () => desk.open('markets', { row: decision().market });
  const takeBack = { text: 'Undo', undo: true, run: () => desk.undo() };

  /**
   * Somebody else decided before you. Theirs stands, and is said; yours has been taken back whole, units and all. If it was
   * another decision, it can be opened again from here, and then made.
   * @param {import('../../desk/clash.js').Met} met
   */
  const met = ({ who, set }) => {
    const did = { moved: 'moved the units', told: 'chose to tell customers', open: 'opened the decision again' };
    const { state } = decision();
    if (state === set.state) return { says: `${who} ${did[state]} before you.`, choices: [] };
    const open = { text: 'Open it again', run: () => (isMoved() ? takeMoveBack() : takeWordBack()) };
    return { says: `${who} ${did[state]} before you ${did[set.state]}.`, choices: [{ text: 'Leave it so' }, ...(state === 'open' ? [] : [open])] };
  };

  /** @param {HTMLElement | null} button @param {{ show?: boolean }} [how] `show`: the table is made ready behind ⌘K, still with its old figures */
  const makeMove = (button, { show = false } = {}) => {
    if (isMoved()) return desk.note(`${capital(decider())} moved the units already`);
    if (show) showTable();
    const landed = show ? () => desk.note(`${number(decision().units)} units moved to ${inText(market())}`, takeBack) : undefined;
    desk.perform(button, 'Moved', move(seen(), now()), { landed });
  };

  const takeMoveBack = () => {
    if (!isMoved()) return;
    desk.commit(moveBack(seen(), now()), { back: true });
    desk.note(`${number(decision().units)} units taken back`, takeBack);
  };
  const takeWordBack = () => desk.commit(untell(seen(), now()), { back: true });

  /** Scout answers in the open sheet, and offers to do it. */
  const ask = () => {
    showTable();
    if (isMoved()) return desk.note(`Scout: ${inText(market())} has the stock it needs`, { text: 'Undo the move', run: takeMoveBack });
    const over = decision().units - (market().orders - market().stock);
    desk.note(`Scout: the February batch covers it, with ${number(over)} left over`, { text: moveWords(decision()), run: () => makeMove(null) });
  };

  return {
    decision,
    market,
    gone,
    isMoved,
    decider,
    /** Only whoever is signed in decides; somebody you look as can see it. */
    isMine: () => desk.who() === desk.me,
    move: makeMove,
    moveBack: takeMoveBack,
    tell: (button) => desk.perform(button, 'Decided', tell(seen(), now())),
    untell: takeWordBack,
    met,
    ask,
  };
}
