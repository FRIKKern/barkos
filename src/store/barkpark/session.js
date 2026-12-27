import { Doors } from './doors.js';
import { shutDoor } from './words.js';

/**
 * An ordinary member's sign-in. The key is this person's own and ends when they sign out. No other key ever comes here.
 *
 * @typedef {{ token: string, me: { id: string, name: string } }} Session
 */

/** @param {import('./doors.js').Place & { fetch?: typeof fetch }} place @param {string} email @param {string} password @returns {Promise<Session>} */
export async function signIn(place, email, password) {
  try {
    const { token } = await new Doors(place).signIn(email, password);
    return { token, me: await who(place, token) };
  } catch (error) {
    throw shutDoor(error);
  }
}

async function who(place, token) {
  const { user } = await new Doors({ ...place, token }).me();
  return { id: user.id, name: user.display_name || 'Somebody without a name' };
}

/** @param {import('./doors.js').Place & { fetch?: typeof fetch }} place @param {Session} session */
export const signOut = (place, { token }) => new Doors({ ...place, token }).signOut();
