/**
 * What has been done, taken back, and done again. An undo is a change that can itself be undone, so the list of changes
 * holds it all: a change that takes nothing back stands, one that takes that back doesn't, and one that takes *that* back
 * stands again.
 *
 * @typedef {{ id: string, undoes?: string | null, undone?: boolean, [field: string]: any }} Done
 */

/** Whether a change did something, or did it again, and not took it back. @param {Done[]} changes @param {Done} change */
export function isDoing(changes, change) {
  let isIt = true;
  for (let id = change.undoes; id; id = changes.find((one) => one.id === id)?.undoes) isIt = !isIt;
  return isIt;
}

/** A file somebody made stays, since others may have written in it by now. @param {Done} change */
export const madeFile = ({ edits }) => edits.find(({ type, set }) => type === 'file' && set && 'kind' in set);

/** What undo takes back: the last thing that still stands. @param {Done[]} changes of one person, the last first */
export const lastStanding = (changes) => changes.find((change) => !change.undone && isDoing(changes, change));

/** What redo does again: the last thing taken back, if nothing new has been done since. @param {Done[]} changes of one person, the last first */
export function lastTakenBack(changes) {
  for (const change of changes) {
    if (!change.undoes) return undefined;
    if (!change.undone && !isDoing(changes, change)) return change;
  }
  return undefined;
}
