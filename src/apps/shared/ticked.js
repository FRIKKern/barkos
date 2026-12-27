import { isDoing } from '../../desk/done.js';

/**
 * Who ticked a task, from the list of what has been done. That is often somebody else than the one it was meant for, and
 * nobody knows when the list doesn't.
 * @param {any} desk what an app may ask for @param {string} [id] @returns {string} "you", a name, or nothing
 */
export function tickedBy(desk, id) {
  const isAbout = (edit) => edit.type === 'task' && edit.id === id && edit.set && 'state' in edit.set;
  const changes = desk.content.all('change');
  const last = changes.find((change) => !change.undone && isDoing(changes, change) && change.edits.some(isAbout));
  return last?.edits.find(isAbout).set.state === 'done' ? desk.whoDid(last) : '';
}
