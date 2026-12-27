/**
 * Locks as a browser has them, shared by its windows. Whoever holds one keeps it until what they promised is done, and then
 * the next in line has it. The ones a window holds go when the window does.
 */
export function makeLocks() {
  /** @type {Map<string, { window: any, turn(): void }[]>} the first in each line holds it */
  const lines = new Map();
  const leave = (line, one) => {
    if (!line.includes(one)) return;
    const wasFirst = line[0] === one;
    line.splice(line.indexOf(one), 1);
    if (wasFirst) line[0]?.turn();
  };
  return (window) => ({
    request(name, options, act = options) {
      const { ifAvailable = false, signal } = act === options ? {} : options;
      const line = lines.get(name) ?? lines.set(name, []).get(name);
      if (line.length && ifAvailable) return Promise.resolve(act(null));
      return new Promise((done, no) => {
        const one = {
          window,
          turn() {
            const result = act({ name });
            if (result instanceof Promise) return void result.then(done, no).finally(() => leave(line, one));
            done(result);
            leave(line, one);
          },
        };
        signal?.addEventListener('abort', () => {
          if (line[0] !== one) leave(line, one);
          no(signal.reason);
        });
        line.push(one);
        if (line[0] === one) one.turn();
      });
    },
    goes: () => lines.forEach((line) => line.filter((one) => one.window === window).forEach((one) => leave(line, one))),
  });
}
