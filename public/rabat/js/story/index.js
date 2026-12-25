// Running order of the whole trip.
import prologue from './prologue.js';
import ch1 from './ch1.js';

export const CHAPTERS = [
  { name: '47 items', short: 'Prologue', sub: 'Ottawa' },
  { name: 'The Pacific crossing', short: 'Chapter 1', sub: 'Vancouver to Cox Bay' },
  { name: 'The Atlantic road', short: 'Chapter 2', sub: 'Montréal to Halifax' },
  { name: 'The long way round Europe', short: 'Chapter 3', sub: 'Amsterdam to Monaco' },
  { name: 'Gold coast to the blue gate', short: 'Chapter 4', sub: 'Barcelona to Tangier' },
  { name: 'Ground stop', short: 'Chapter 5', sub: 'New York' },
  { name: 'Weight-bearing', short: 'Chapter 6', sub: 'Ottawa, four seasons' },
  { name: 'The grand continental', short: 'Chapter 7', sub: 'Paris to Lucerne' },
  { name: 'A year late', short: 'Epilogue', sub: 'Rabat' },
];
export const MAGNETS = [
  ['vancouver', 'Vancouver', 'You lapped the seawall before the sun got to the water.'],
  ['nanaimo', 'Nanaimo', 'Nine and a half. Nobody gets a ten.'],
  ['tofino', 'Tofino', 'The Tide Warden saw you wait for the lull.'],
  ['montreal', 'Montréal', 'The bagels were still warm after three bridges.'],
  ['quebec_city', 'Québec City', 'Three phrases, one gate.'],
  ['moncton', 'Moncton', 'You got out of the cave before the Bay of Fundy got in.'],
  ['halifax', 'Halifax', 'You stood up on your first Atlantic wave.'],
  ['amsterdam', 'Amsterdam', 'Seven bridges, once each, and one racer behind you.'],
  ['cannes', 'Cannes', 'The brief said red carpet. You shot the cleaner instead.'],
  ['nice', 'Nice', 'You waited on Castle Hill until the light came to you.'],
  ['monaco', 'Monaco', 'CONCIERGE-9 resigned politely.'],
  ['barcelona', 'Barcelona', 'Every row, every column, every diagonal: thirty-three.'],
  ['malaga', 'Málaga', 'A hundred metres of air under one carabiner.'],
  ['nerja', 'Nerja', 'You paddled under the Maro waterfall and came out laughing.'],
  ['larache', 'Larache', 'Poured from high up, without spilling.'],
  ['new_york', 'New York', 'The one cart the Collector missed.'],
  ['paris', 'Paris', 'Two hundred and twenty-two steps, on a new heel.'],
  ['milan', 'Milan', 'Ace, on the Duomo roof. Two seats.'],
  ['lake_como', 'Lake Como', 'A whole day on the slow ferry.'],
  ['la_spezia', 'Cinque Terre', 'All five villages, none of them in a hurry.'],
  ['interlaken', 'Jungfraujoch', 'One set of footprints.'],
  ['lucerne', 'Lucerne', 'You walked the Chapel Bridge end to end.'],
  ['rabat', 'Rabat', 'The foot of the Hassan Tower. A year late.'],
  ['ottawa', 'Ottawa', 'You never buy a magnet of where you live.'],
];
export const SCENES = [...prologue, ...ch1];
