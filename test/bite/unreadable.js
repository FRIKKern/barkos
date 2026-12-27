/**
 * Whether what Node said is that the code couldn't be read as a program. The word alone proves nothing: index.html has it
 * too, and a test that fails can show the whole page. @param {string} said by a test, with the reporter `tap`
 */
export const isUnreadable = (said) => /^\s*(SyntaxError: |name: 'SyntaxError')/m.test(said);
