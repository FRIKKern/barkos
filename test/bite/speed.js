/** Faults that make somebody wait: for what they have already, for what could have been asked for at once, and for a photograph. */

const page = (name, find, put) => ({ name, tests: 'ahead', file: 'index.html', find, put });

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const speed = (plant) => [
  ...plant('serve', 'tools/serve.js', [
    ['every file is sent as large as it lies', 'TEXT[ending] && wayFor(', 'false && wayFor('],
    ['a browser that says no to Brotli gets it all the same', 'Number(liking) > 0', 'true'],
    ['a file is made small again for everybody who asks', 'kept.get(name)?.print !== print', 'true'],
    ['a file that was changed is sent as it was', 'kept.get(name)?.print !== print', '!kept.has(name)'],
    ['everything is sent again at every visit', '.includes(tag)) return', '.includes(tag) && false) return'],
    ['whoever has it as it was is told that nothing has changed', '.update(body)', '.update(path)'],
  ]),
  page('a file is found late, one import after the other', '<link rel="modulepreload" href="src/main.js">\n', ''),
  page('a file nobody needs is fetched', 'href="src/main.js">', 'href="src/main.js">\n<link rel="modulepreload" href="src/away.js">'),
  page('a picture in the Dock comes after the others', '<link rel="preload" as="image" type="image/svg+xml" href="src/icons/dock/tasks-dark.svg">\n', ''),
  page('a picture in the Dock is fetched twice', ' href="src/icons/dock/tasks-dark', ' crossorigin href="src/icons/dock/tasks-dark'),
  page('a typeface is fetched twice', ' crossorigin href="fonts/Geist-var', ' href="fonts/Geist-var'),
  { name: 'a typeface the style sheets ask for is found late', tests: 'ahead', file: 'styles/base.css', find: 'GeistMono-var-latin.woff2', put: 'GeistMono-other.woff2' },
  ...plant('sharp', 'desk/look.js', [
    ['the desk waits for the large photograph', 'src="${middle(theme)}" data-small', 'src="${large(theme)}" data-small'],
    ['the wall stays coarse', 'if (!isOver()) photo.replaceWith(finer);', ''],
    ['whoever is quicker than the desk gets a wall without a photograph', "    this.hang(theme, 'sync'); // it isn't there yet if somebody is quicker than the desk\n", ''],
    ['the large photograph is hung before it is decoded', '  if (!(await finer.decode().then(() => true, () => false))) return;\n', ''],
    ['the wall is without a photograph if the large one never comes', 'then(() => true, () => false)', 'then(() => true, () => true)'],
    ['the large photograph makes what moves stumble', 'while (motion.busy) await', 'while (false) await'],
    ['the large photograph leaves the wall empty for a picture', "finer.setAttribute('decoding', 'sync');", "finer.setAttribute('decoding', 'async');"],
  ]),
  ...plant('sharp', 'desk/old.js', [['the old desk has no photograph in its first picture', "setAttribute('decoding', 'sync')", "setAttribute('decoding', 'async')"]]),
  ...plant('sharp', 'start.js', [
    ['the pictures for the README are taken of a coarse wall', 'if (camera || isSharp', 'if (isSharp'],
    ['the wall turns coarse as the gate goes', 'camera || isSharp(body, theme)', 'camera'],
    ['whoever signs in looks at a coarse wall', '  sharpen(body, theme, {', '  sharpen(element, theme, {'],
    ['the wall turns sharp, coarse and sharp again as the gate goes', '  isOpen = true;', '  isOpen = false;'],
    ['the gate never goes', '  lift?.();\n', ''],
  ]),
  ...plant('theme', 'desk/look.js', [
    ['a picture that was opened later is read as the theme changes', '.forEach((element) => this.readPictures(element))', ''],
    ['after the first change of theme ⌘K is painted from the large photograph', 'of [small, smallDark, smallLight]) if (address)', 'of [small]) if (address)'],
    ['the whole desk is looked through for every letter', 'added(changes).forEach((element) => this.readPictures(element))', 'this.readPictures(this.desk.element)'],
    ['⌘K shows the pictures of the other theme', "if (smallDark) image.dataset.small = this.theme === 'dark' ? smallDark : smallLight;", ''],
  ]),
];
