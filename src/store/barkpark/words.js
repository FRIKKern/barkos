import { Refusal } from '../contract.js';
import { fieldHere } from './shape.js';

/**
 * Why Barkpark said no, for the person who did it.
 * @param {import('./doors.js').SaidNo} no @param {import('../contract.js').Edit[]} edits
 */
export function refusal({ status, code, details }, edits) {
  if (status === 403) return new Refusal('no_access', 'You can see this, but not change it.');
  if (status === 404) return new Refusal('gone', 'Somebody has taken this away since you saw it.');
  if (status === 413) return new Refusal('invalid', 'That is more than one change can hold.');
  if (code === 'validation_failed') return new Refusal('invalid', whatIsWrong(details, edits));
  return new Refusal('broken', 'Barkpark would not take this change, so it is not saved.');
}

function whatIsWrong(details, edits) {
  const fields = Object.keys(details).map(fieldHere);
  const tookTooMany = edits.some(({ add = {} }) => fields.some((field) => add[field] < 0));
  if (tookTooMany) return 'There are not that many units there.';
  return fields.length ? `This can't be saved as it is: look at ${fields.join(' and ')}.` : "This can't be saved as it is.";
}

/** @param {{ type: string, id: string, field: string, mine: any, theirs: any }[]} clash */
export const somebodyFirst = (clash) => new Refusal('clash', 'Somebody else has changed this since you saw it.', clash);

/** Why nobody was let in. @param {any} error */
export function shutDoor({ status, code }) {
  if (code === 'mfa_required') return new Refusal('signed_out', 'This account also asks for a code, and BarkOS can not take one yet.');
  if (status === 401) return new Refusal('signed_out', 'That email and password do not go together.');
  if (status === 403) return new Refusal('no_access', 'This account may not sign in with a password.');
  if (status === 429) return new Refusal('broken', 'That was many tries. Wait a minute, and try again.');
  return new Refusal('broken', 'Barkpark does not answer. Is the tunnel open?');
}
