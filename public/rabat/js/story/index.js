// Running order of the whole trip.
import prologue from './prologue.js';
import ch1 from './ch1.js';
import int1 from './int1.js';
import ch2 from './ch2.js';
import int2 from './int2.js';
import ch3 from './ch3.js';
import ch4 from './ch4.js';
import int3 from './int3.js';
import ch5 from './ch5.js';
import ch6 from './ch6.js';
import ch7 from './ch7.js';
import epilogue from './epilogue.js';

export const CHAPTERS = [
  { name: '47 items', short: 'Prologue', sub: 'Ottawa' },
  { name: 'The Pacific crossing', short: 'Chapter 1', sub: 'Vancouver to Cox Bay' },
  { name: 'The Atlantic road', short: 'Chapter 2', sub: 'Montréal to Halifax' },
  { name: 'The long way round Europe', short: 'Chapter 3', sub: 'Amsterdam to Monaco' },
  { name: 'Gold coast to the blue gate', short: 'Chapter 4', sub: 'Barcelona to Tangier' },
  { name: 'Ground stop', short: 'Chapter 5', sub: 'New York' },
  { name: 'Weight-bearing', short: 'Chapter 6', sub: 'Ottawa, four seasons' },
  { name: 'The grand continental', short: 'Chapter 7', sub: 'Paris to Rabat' },
  { name: 'A year late', short: 'Epilogue', sub: 'Rabat, then home' },
];
export { MAGNETS } from './magnets.js';
export const SCENES = [...prologue, ...ch1, ...int1, ...ch2, ...int2, ...ch3, ...ch4, ...int3, ...ch5, ...ch6, ...ch7, ...epilogue];
