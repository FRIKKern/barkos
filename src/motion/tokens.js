/**
 * Every duration and length in the system. Nothing else in the program holds a number for time;
 * the style sheets read the few they need as --t-ring and --t-lay.
 *
 * None is longer than the same thing on a Mac, and what a Mac does at once has no time here: light under the pointer, menus
 * as they open, a window that comes to the front.
 *
 * `rest` is for things: ms until 1 % of the way is left. `light` is for opacity: ms for a full fade.
 * A fade that is turned round takes only the time it has left to go.
 */
export const T = {
  /** The one shape of spring. It goes 0.3 % past its mark: you feel it land, but never see it swing. */
  damping: 0.88,

  rest: {
    down: 60, // under the finger
    short: 160, // short ways: ⌘K opens, the Dock grows as the pointer comes to it
    /** Rows and a page closing up, with what goes out first and what comes in last: over within 250 ms up to 600 px, and within 270 at 1400. */
    up: 95,
    freed: 220, // a button that is let go
    carry: 290, // amounts on their way
    away: 300, // amounts on their way back, and an icon that bounces
  },

  light: {
    goes: 50, // rows go
    gone: 80, // the old picture of a window that changes size
    come: 100, // rows come
    shut: 100, // menus and notes close
    ring: 120, // the keyboard's ring
    open: 140, // ⌘K opens
    lay: 160, // what could come is laid into the gap while you rest on the button
    arrive: 160, // a window that is new
    close: 160, // ⌘K closes
    theme: 240, // light and dark
    dock: 300, // a window into the Dock, and out of it. On its way in the last quarter is behind the tray
  },

  /**
   * A longer text gives way to another in one dip: down to `low`, there the new one takes its place at `up`, and rises.
   * So something can be read all the way, and there are never two texts at once.
   */
  word: { out: 40, in: 60, low: 0.45, up: 0.5, room: 80 },

  /**
   * What turns when the amounts land: it steps back just before, turns at its palest, and comes up again. Without this,
   * twenty words that turn in one picture read as a cut. `lower` is for a bright button that gives way to words.
   */
  land: { out: 80, in: 120, low: 0.45, lower: 0.2 },

  long: 500, // an icon in the Dock that is held this long opens its menu
  named: 2400, // the name beside somebody's cursor can be read this long, and is then out of the way of the words
  hold: 200, // a button says what it did before anything else moves
  clear: 100, // ms into the closing of ⌘K before the amounts start; a fifth of it is left then
  tick: 120, // the tick is drawn
  speaks: 40, // the next few words of an answer come
  follow: 50, // the other rows wait for the one that goes first
  closed: 210, // a page has closed up: less than half a px is left, and something new can stand still on it

  /** An amount has landed when this share of its way is left. Nothing ticks on after the words have turned. */
  landed: 0.05,

  /** A window that is new comes up from this size. */
  arrive: 0.96,

  /** A window that changes size takes `ms` for each `px` its farthest edge moves: Apple's own rule, but never more than `most`. */
  grow: { px: 150, ms: 200, least: 120, most: 300 },

  press: { small: 0.97, wide: 0.985, dock: 0.92 }, // size under the finger
  refuse: 170, // px/s: the small shake of the head from a button that may not

  /** The nearest icon keeps 3 px of tray above it. `reach`: how far its neighbours feel it, px. `kick`: the bounce, px/s. */
  dock: { grow: 0.15, lift: 1, reach: 104, kick: 260 },
};
