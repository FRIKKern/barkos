/**
 * Who is here. It is never saved, so it goes a way of its own beside the content.
 *
 * @typedef {import('./contract.js').At} At
 * @typedef {import('./contract.js').Face} Face
 * @typedef {{ listen(told: (list: Face[] | undefined) => void): void, look(at: At | null): void, close(): void | Promise<void> }} Faces
 *   One line for each person, by name. `undefined` when it isn't known
 */
export {};
