/**
 * The door to the conversations with BarkBot. They belong to whoever answers, and not to the content of the desk, so they are in
 * no store: a desk without this door has no conversations, and everything else on it is as it was.
 *
 * What a door promises, whether the answers are worked out in this page (here.js) or come from a server:
 *
 * - **A question is there at once**, and its answer under it, also while nothing of it has come.
 * - **An answer comes in parts, and is only ever added to.** Nothing that has been said is changed. It says itself when it is done.
 * - **An answer belongs to the conversation it was asked in**, wherever the person has turned meanwhile, and goes on when
 *   nobody follows it.
 * - **What is given out stays as it is.** Something new is a new object, so whoever keeps an old one has it as it was.
 *
 * @typedef {object} Talk
 * @property {() => Conversation[]} all in the order they are listed
 * @property {(id: string, listen: (conversation: Conversation) => void) => () => void} follow tells how it is now, before it returns, and
 *   again each time there is more. Gives back what stops it
 * @property {(id: string, words: string) => void} ask
 * @property {() => string[]} offers questions it can answer, in the words somebody would ask them
 *
 * @typedef {{ id: string, title: string, messages: Message[] }} Conversation the first message is the oldest
 * @typedef {{ id: string, by: 'you' | 'barkbot', parts: Part[], isDone: boolean }} Message
 * @typedef {string | Cite} Part some words, or something on the desk they rest on. In an answer a line break begins a new paragraph
 *
 * @typedef {object} Cite one field of one thing on the desk. A figure that can change is never written in the words, only cited
 * @property {string} type
 * @property {string} id
 * @property {string} field
 * @property {string} place what it is called: a market, a task, the page a decision is written in
 * @property {string} said what stood there when the answer was made
 * @property {boolean} [isBare] the words before it have said the place, so the eye is shown only the figure
 */
export {};
