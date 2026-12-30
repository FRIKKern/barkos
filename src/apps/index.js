import { barkbot } from './barkbot/index.js';
import { document } from './document/index.js';
import { files } from './files/index.js';
import { pictures } from './pictures/index.js';
import { sheets } from './sheets/index.js';
import { tasks } from './tasks/index.js';

/** Every app, in the order they stand in the Dock. */
export const apps = [files, document, sheets, pictures, tasks, barkbot];
