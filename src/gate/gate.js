import { focus, say } from '../desk/dom.js';
import { wallHtml } from '../desk/look.js';
import { DOG } from '../desk/menubar.js';
import { draw, html, icon } from '../html.js';
import { Moves } from '../motion/moves.js';
import { Press } from '../motion/press.js';

/**
 * What stands in front of the desk until there is one: the same photograph, and on it either the way in or a quiet word
 * about what is being waited for. When the desk is ready behind it, it lets go of its light and is gone, so windows, menu
 * bar and Dock come up together on a wall that never moved.
 */

/** ms. What is there within this needs no word about being waited for. */
const SOON = 600;

export class Gate {
  /** @param {{ window: Window, motion: import('../motion/motion.js').Motion, theme: import('../desk/look.js').Theme, trial: ReturnType<typeof import('./trial.js').trialUntil>, now: () => number }} room */
  constructor({ window, motion, theme, trial, now }) {
    const { document } = window;
    this.window = window;
    this.document = document;
    this.trial = trial;
    this.now = now;
    this.T = motion.T;
    this.moves = new Moves(motion);
    this.element = draw(document, html`<div class="desk ${theme} gate">${wallHtml(theme, 'sync')}</div>`);
    this.press = new Press(this.element, this.moves);
    /** @type {HTMLElement | null} */
    this.card = null;
    /** @type {HTMLElement | null} */
    this.word = null;
    document.body.append(this.element);
  }

  /** @param {string} name */
  part(name) {
    return /** @type {any} */ (this.element.querySelector(name));
  }

  // ---------- the way in ----------

  ended() {
    if (!this.trial || this.now() < this.trial.ends) return false;
    this.enter = undefined;
    this.card?.remove();
    this.card = null;
    this.waits(this.trial.over, true);
    return true;
  }

  /** A sign-in can stand open past the end. A browser timer can only count about 25 days. */
  watchEnd() {
    if (!this.trial) return;
    const check = () => {
      if (!this.ended()) this.watchEnd();
    };
    this.timer = this.window.setTimeout(check, Math.min(this.trial.ends - this.now(), 2_147_483_647));
  }

  /**
   * Asks until somebody is let in. The password is handed over and forgotten in the same breath: the field is empty before
   * the answer comes.
   * @template S @param {(email: string, password: string) => Promise<S>} letIn
   * @param {string} [why] why it is asked, when it isn't the first time
   * @returns {Promise<S>}
   */
  ask(letIn, why) {
    if (this.ended()) return new Promise(() => {});
    this.quiet();
    this.watchEnd();
    if (this.card) this.part('.go').replaceWith(draw(this.document, this.buttonHtml()));
    else this.drawCard();
    if (why) say(this.part('.why'), why);
    focus(this.part('[name="email"]').value ? this.part('[name="password"]') : this.part('[name="email"]'));
    return new Promise((yes) => (this.enter = () => this.tryIt(letIn, yes)));
  }

  drawCard() {
    this.card = draw(
      this.document,
      html`<form class="card" aria-labelledby="gate-title">
        <div class="way">
          <svg class="dog" width="20" height="24" viewBox="0 0 100 120" fill="currentColor" aria-hidden="true"><path d="${DOG}"/></svg>
          <h1 id="gate-title">Sign in to Kelvin</h1>
          <p class="why" role="alert">Use the email and password you were given.</p>
          <div class="pair">
            <label><span>Email</span><input name="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="nora@kelvin.example"></label>
            <label><span>Password</span>${this.passwordHtml()}<button class="bt" type="button" data-name="show">Show</button></label>
          </div>
          ${this.buttonHtml()}
        </div>
        ${this.trial && html`<p class="lease">${this.trial.says}</p>`}
      </form>`,
    );
    this.element.append(this.card);
    this.card.addEventListener('click', (event) => this.click(event));
    this.card.addEventListener('submit', (event) => {
      event.preventDefault();
      this.enter?.();
    });
    this.moves.fade(this.card, 0, 1, this.T.light.open);
  }

  passwordHtml() {
    return html`<input name="password" type="password" autocomplete="current-password">`;
  }

  buttonHtml() {
    return html`<button class="go" type="submit"><span>Sign in</span><span class="k">${icon('arrow-return', 13)}</span></button>`;
  }

  click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (!this.press.counts(event, button)) return event.preventDefault(); // let go somewhere else: nothing is sent
    if (button.type !== 'button') return;
    const field = this.part('[name="password"]');
    this.show(field.type === 'password');
    focus(field);
  }

  /** A password somebody else made up is easier to write when it can be seen. @param {boolean} on */
  show(on) {
    this.part('[name="password"]').type = on ? 'text' : 'password';
    say(this.part('.pair button'), on ? 'Hide' : 'Show');
  }

  async tryIt(letIn, yes) {
    if (this.ended()) return;
    const [email, password] = [this.part('[name="email"]'), this.part('[name="password"]')];
    const empty = [email, password].find((field) => !field.value.trim());
    if (empty) return this.no('Write both your email and your password.', empty);
    const written = { email: email.value.trim(), password: password.value };
    password.value = '';
    for (const field of [email, password]) field.blur(); // or the keyboard of a phone is still up when the windows are laid out
    password.replaceWith(draw(this.document, this.passwordHtml())); // a new field for the next try
    this.show(false);
    this.enter = undefined;
    const words = this.part('.go').firstElementChild;
    say(words, 'Signing in');
    try {
      const session = await letIn(written.email, written.password);
      if (this.ended()) return;
      this.press.says(this.part('.go'), 'Signed in');
      yes(session);
    } catch (no) {
      if (this.ended()) return;
      say(words, 'Sign in');
      this.enter = () => this.tryIt(letIn, yes);
      this.no(no.say ?? 'That did not work. Try again.', this.part('[name="password"]'));
    }
  }

  /** What went wrong stands where it said what to do, so nothing else moves. @param {string} words @param {HTMLElement} [field] */
  no(words, field) {
    const why = this.part('.why');
    say(why, words);
    why.classList.add('no');
    this.moves.rise(why);
    this.press.refuse(this.part('.go'));
    focus(field);
  }

  // ---------- waiting ----------

  /** @param {string} words @param {boolean} [atOnce] */
  waits(words, atOnce = false) {
    this.quiet();
    const come = () => {
      this.word = draw(this.document, html`<div class="note" role="status"><i class="alive"></i><span>${words}</span></div>`);
      this.element.append(this.word);
      this.moves.fade(this.word, 0, 1, this.T.light.come);
    };
    if (atOnce) come();
    else this.timer = this.window.setTimeout(come, SOON);
  }

  quiet() {
    this.window.clearTimeout(this.timer);
    this.word?.remove();
    this.word = null;
  }

  /** The desk is ready behind it. */
  lift() {
    this.window.clearTimeout(this.timer);
    this.element.style.pointerEvents = 'none';
    if (this.element.contains(this.document.activeElement)) /** @type {HTMLElement} */ (this.document.activeElement).blur();
    this.moves.fade(this.element, null, 0, this.T.light.theme, () => this.element.remove());
  }
}
