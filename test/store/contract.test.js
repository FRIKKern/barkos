// The store on Barkpark does what every store does. The memory does the same in ../memory-store.test.js.

import { contract } from './contract.js';
import { makeWorld } from './barkpark-world.js';

contract('Barkpark (a stand-in)', () => makeWorld());
