import { createContent } from '../desk/content.js';
import { answerTo, offers } from './known.js';

/**
 * The door where there is no server: what BarkBot could say is worked out in this page, from what stands on the desk as it is asked.
 * The conversations are invented, and are gone when the page is.
 *
 * @typedef {import('./contract.js').Conversation} Conversation
 * @typedef {import('./contract.js').Message} Message
 */

const AT_ONCE = 2; // words, or things cited

/** What has been asked when the desk is opened, each by its number among the questions that are known. */
const BEFORE = [
  { id: 'unblock', title: 'Unblock the launch', asked: [0, 1] },
  { id: 'left', title: 'Open tasks', asked: [2] },
];

/** One word and the space around it, or one thing cited: none of them is ever seen half. @param {import('./contract.js').Part[]} parts */
const inWords = (parts) => parts.flatMap((part) => (typeof part === 'string' ? (part.match(/\s*\S+\s*|\s+/g) ?? []) : [part]));

/** @param {import('../store/contract.js').Store} store @param {import('../motion/motion.js').Motion} motion @returns {import('./contract.js').Talk} */
export function talkHere(store, motion) {
  const content = createContent(store, ['market', 'decision', 'task', 'person', 'file', 'page']);
  /** @type {Set<{ id: string, listen(conversation: Conversation): void }>} */
  const followers = new Set();
  let count = 0;
  /** @param {Message['by']} by @param {Message['parts']} parts @returns {Message} */
  const message = (by, parts, isDone = true) => ({ id: `m${++count}`, by, parts, isDone });

  /** Not before somebody looks: then the store knows what stands on the desk. @type {Conversation[] | undefined} */
  let conversations;
  const all = () =>
    (conversations ??= BEFORE.map(({ id, title, asked }) => {
      const messages = asked.map((i) => offers(content)[i]).flatMap((words) => [message('you', [words]), message('barkbot', answerTo(words, content))]);
      return { id, title, messages };
    }));

  /** @param {string} id @param {(messages: Message[]) => Message[]} change */
  const grow = (id, change) => {
    conversations = all().map((one) => (one.id === id ? { ...one, messages: change(one.messages) } : one));
    const now = conversations.find((one) => one.id === id);
    for (const follower of [...followers]) if (follower.id === id) follower.listen(now);
  };

  return {
    all,
    follow(id, listen) {
      const follower = { id, listen };
      followers.add(follower);
      listen(all().find((one) => one.id === id));
      return () => void followers.delete(follower);
    },
    ask(id, words) {
      const rest = inWords(answerTo(words, content));
      const empty = message('barkbot', [], false);
      const more = () => {
        const parts = rest.splice(0, motion.calm ? rest.length : AT_ONCE);
        grow(id, (messages) => messages.map((one) => (one.id === empty.id ? { ...one, parts: [...one.parts, ...parts], isDone: !rest.length } : one)));
        if (rest.length) motion.after(motion.T.speaks, more);
      };
      grow(id, (messages) => [...messages, message('you', [words]), empty]);
      more();
    },
    offers: () => offers(content),
  };
}
