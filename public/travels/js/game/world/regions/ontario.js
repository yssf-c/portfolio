// ═══════════════════════════════════════════════
// REGION — ONTARIO & QUÉBEC (Ottawa · Toronto · Montréal)
//
// Town builders use the town's own local coordinates (the original
// 192×104 map); `T` places the town in the 384×208 world. Every
// building, sign, NPC line and prop is the original, moved — not
// rewritten.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';

export const region = {
  id: 'ontario',
  name: 'ONTARIO & QUÉBEC',
  look: { palette: 'temperate', weather: 'clear', time: 'day', tint: null },
  gate: 'min_cut',
  zones: [['EASTERN CANADA', 'CANADA', 98, 0, 181, 207, 'CANADA']],
  towns: [
    {
      id: 'ottawa', rect: [60, 31, 79, 54], T: [70, 30],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — OTTAWA (Home Town) — Parliament Hill above the Ottawa River
        clearArea(62, 32, 78, 53, G.GRASS);
        plaza(63, 37, 76, 47);
        building(67, 33, 5, 4, 'parliament', { name: 'Parliament Hill', info: 'The Peace Tower rises over Parliament Hill and the Ottawa River. Home base for every quest.' });
        // `comeback` = the step of The Comeback (2026 → 2027) this place advances
        // once Youssef is in the walking boot (main.js gates it on state.isInjured).
        // `door` = the house is enterable: walking into its door (or pressing A
        // on it) opens the interior map (js/game/maps/house.js).
        building(62, 38, 3, 3, 'na', { variant: 0, name: "Youssef's House", action: 'house', questId: 'ottawa_launch', flag: 'check_house', comeback: 'rehab_rest', door: 'house',
          info: 'All 47 items on the packing list are crossed out. Sony A7III: charged. Beryl AX router: packed. His Magnet Forensics badge hangs by the door, and on the desk the Chess LLM benchmark notes are still grinding through game 300-something.' });
        building(76, 37, 3, 3, 'na', { variant: 1, name: 'NRC & AI Research Lab',
          info: 'Where Youssef built smart-building LLM agents (IEEE EPEC 2025), sped up TrendAI prompt scanning 4× in Rust & Go, and tinkered on Ramelli.' });
        building(62, 43, 3, 3, 'campus', { name: 'uOttawa Graph Lab', action: 'uottawa', questId: 'ottawa_launch', flag: 'visit_uottawa',
          info: 'M.Sc. thesis on the whiteboard: "Minimum Feature Size in Proper Triangulations — a tight logarithmic bound." Next to it, algorithms TA office hours and his M.Sc. thesis draft open in Querno — the local LaTeX editor he built for Mac.' });
        building(76, 44, 3, 3, 'na', { variant: 3, name: 'Ottawa Air Terminal', action: 'terminal', questId: 'the_comeback', flag: 'rebook_2027', comeback: 'rebook_2027',
          info: 'Departures board: AMSTERDAM · NICE · PARIS (2026). The HM02 FLY map takes you back to any town you\'ve walked into — press M.',
          info2027: 'Departures board: PARIS · MILAN · LAKE COMO · LA SPEZIA · INTERLAKEN · LUCERNE · RABAT — SUMMER 2027. The Grand Continental is back on the board. The HM02 FLY map takes you back to any town you\'ve walked into — press M.' });
        obj(75, 44, O.SCREEN ?? O.LAMP); // the big departures screen (Lt. Final Call)
        building(73, 48, 2, 2, 'stone', { variant: 0, name: 'ByWard Market', info: 'ByWard Market: maple taffy on snow, BeaverTails, and the best people-watching in the capital.' });
        lamps([66, 38], [73, 38], [66, 46], [74, 46], [62, 47]);
        obj(68, 46, O.BENCH); obj(72, 38, O.BENCH); obj(65, 39, O.FLOWERPOT); obj(74, 39, O.FLOWERPOT); obj(75, 46, O.FLOWERPOT);
        // Ottawa Ortho Clinic — south of the plaza, just off the road to Toronto.
        // A cobbled apron (68..74, 51) runs under its door (71, 50).
        building(70, 48, 3, 3, 'clinic', { name: 'Ottawa Ortho Clinic', action: 'clinic', questId: 'the_comeback', flag: 'rehab_physio', comeback: 'rehab_physio',
          info: 'Ottawa Ortho Clinic — Achilles tendon repair, physio & recovery. Home of the comeback.' });
        plaza(68, 51, 74, 51);
        lamps([69, 52]);
        obj(69, 48, O.FLOWERPOT);
        // Driveway hoop beside the house (the hoop minigame)
        obj(61, 41, O.HOOP);
      },
      signs: [
        { x: 61, y: 44, title: 'OTTAWA', text: 'OTTAWA — HOME TOWN.\nWhere every quest begins. uOttawa Graph Lab ◀ · Ortho Clinic ▼ · 22 city stickers are scattered across the world!' },
      ],
      npcs: [
        { id: 'prof', x: 68, y: 40, dir: 'down', sprite: 'guide', name: 'PROF. ATLAS', questId: 'ottawa_launch', lines: [
          'Ah, YOUSSEF! Welcome back to OTTAWA, your home town.',
          'The world is dotted with 22 CITY STICKERS — gold capsules for places you\'ve been, cyan ones for your 2026 trip.',
          'Walk onto a capsule (or face it and press SPACE) to add it to your STICKERDEX.',
          'Before you go: check the packing list at your house, then drop by the uOttawa Graph Lab just south of it.',
          'Routes run WEST to the Pacific and EAST to the Atlantic — and a pier crosses the ocean to Europe!',
          'Tired legs? Hold SHIFT to run, or press M to FLY back to any town you\'ve already walked into. Now go — fill that Stickerdex!',
        ] },
        // A fictional uOttawa graph-theory lab-mate (not a real person)
        { id: 'graph_colleague', x: 65, y: 45, dir: 'left', sprite: 'researcher', name: 'LAB MATE', questId: 'proper_triangulation', lines: [
          'YOUSSEF! Good timing — I was just sketching a proper triangulation on the lab whiteboard.',
          'Your M.Sc. thesis with Vida Dujmović — "Minimum Feature Size in Proper Triangulations." How small can the smallest feature get? A tight logarithmic bound. Very satisfying.',
          'Fun fact: this whole map is a planar graph. When you click to walk, A* finds the shortest path through it.',
          'Manhattan distance never overestimates on a grid, so A* stays optimal. My thesis-deadline estimates, on the other hand…',
          'So here\'s a proof to finish: show your travel graph is CONNECTED. Three continents, 18+ places, 5 wild sightings.',
          'Q.E.D. when you\'re back. Bring croissants.',
        ] },
        // Fictional Ottawa orthopaedic surgeon & physio (not a real person).
        // lines: before the duel · bootLines: the scripted post-surgery wake-up ·
        // recoveredLines: after the 2027 trip is rebooked. main.js picks the set
        // (and a one-line reminder in between).
        { id: 'physio', x: 72, y: 51, dir: 'left', sprite: 'doctor', name: 'DR. SAMI', questId: 'the_comeback', lines: [
          'Oh, hey YOUSSEF! Dr. Sami, Ottawa Ortho. Fixing knees and ankles is the day job; travel stories are the perk.',
          'Big summer coming up? Warm up those calves before you go sprinting through airports. Achilles tendons hold grudges.',
          'Have a great trip. Honestly, I hope I don\'t see you in here.',
        ], bootLines: [
          'Easy, you\'re awake — welcome back, YOUSSEF. You ruptured your Achilles tendon; we repaired it in surgery and it went really well.',
          'That walking boot is your new travel buddy: heel wedges in, weight-bearing as tolerated, no running. Summer 2026 is off — the tendon needs months, not weeks.',
          'Plan: go home to rest, ice and elevate, then come back here for physio. After that, the Ottawa Air Terminal can rebook you for SUMMER 2027.',
        ], recoveredLines: [
          'Look at you, walking in without the boot! Calf raises on one leg — I saw that.',
          'Twelve-plus weeks of physio and not one skipped session. That\'s what a real comeback looks like.',
          'Summer 2027: Paris, the Alps, Rabat. Send me a postcard from Jungfraujoch, and warm up first!',
        ] },
      ],
      photos: [{ id: 'photo_ottawa', x: 69, y: 37, dir: 'up', city: 'OTTAWA', subject: 'Parliament Hill', questId: 'a7iii_roll' }],
      fly: { id: 'ottawa', name: 'Ottawa', group: 'CANADA', x: 70, y: 44 },
      zone: ['OTTAWA', 'HOME TOWN · CANADA', 62, 32, 78, 53, 'CANADA'],
      // Ottawa's rest stop is the bed inside Youssef's house (interior map)
      rest: { map: 'house', x: 2, y: 2, dir: 'down', name: "YOUSSEF'S HOUSE" },
      props: [{ id: 'hoop', x: 61, y: 41, kind: 'hoop', action: 'hoop', name: 'DRIVEWAY HOOP' }],
    },
    {
      id: 'toronto', rect: [48, 54, 66, 76], T: [57, 72],
      build(h) {
        const { clearArea, plaza, building, lamps, obj, rect, setG } = h;
        // — TORONTO (no sticker) — CN Tower, Kensington Market, Lake Ontario waterfront
        clearArea(50, 56, 64, 71, G.GRASS);
        plaza(51, 61, 63, 67);
        building(57, 57, 1, 4, 'cntower', { name: 'CN Tower', door: 'cn_tower', info: 'The CN Tower. The squad did the EdgeWalk — 356 m up, hands-free.' });
        building(50, 61, 2, 3, 'brick', { variant: 1, name: 'Kensington Market', info: 'Kensington Market: street food, vintage stalls and too many snacks.' });
        building(53, 57, 2, 3, 'glass', { variant: 1 });
        building(59, 57, 2, 3, 'glass', { variant: 2 });
        building(61, 57, 2, 3, 'glass', { variant: 0, info: 'Bay Street towers. Somewhere up there, a spreadsheet is being very serious.' });
        plaza(51, 68, 63, 69);                                  // waterfront promenade
        rect(59, 70, 59, 73, (x, y) => setG(x, y, G.PIER));     // Harbourfront pier
        obj(62, 74, O.BOAT);
        lamps([52, 61], [62, 61], [52, 68], [62, 68]);
        obj(55, 67, O.BENCH);
      },
      signs: [{ x: 64, y: 64, title: 'TORONTO', text: 'TORONTO.\nCN Tower EdgeWalk ▲ · Kensington Market ◀ · Lake Ontario ▼' }],
      npcs: [
        { id: 'toronto_friend', x: 54, y: 62, dir: 'right', sprite: 'friend', name: 'SQUAD MATE', lines: [
          'Still can\'t believe we did the CN Tower EdgeWalk. 356 m up, leaning back over Toronto, hands-free!',
          'Then straight to Kensington Market for the food crawl. Tacos, dumplings, churros… I regret nothing.',
          'Vancouver next, right? The crew\'s already arguing about who gets the window seat.',
        ] },
      ],
      duelists: [{ id: 'tower_ace', x: 56, y: 61, dir: 'right', sprite: 'duelist_ace', name: 'TOWER ACE', title: 'SKYLINE RIVAL', arc: 'pacific', role: 'rival' }],
      fly: { id: 'toronto', name: 'Toronto', group: 'CANADA', x: 57, y: 64 },
      zone: ['TORONTO', 'ONTARIO', 49, 55, 65, 72, 'CANADA'],
      rest: { x: 55, y: 67, kind: 'bench', name: 'HARBOURFRONT BENCH' },
    },
    {
      id: 'montreal', rect: [79, 35, 96, 52], T: [88, 33],
      build(h) {
        const { clearArea, plaza, building, lamps, obj } = h;
        // — MONTRÉAL — Old Port, Notre-Dame, the Lachine Canal
        clearArea(81, 36, 95, 51, G.GRASS);
        plaza(82, 40, 94, 43);
        plaza(82, 46, 94, 50);
        building(86, 37, 3, 3, 'basilica', { name: 'Notre-Dame', info: 'Twin bell towers watch over Old Montréal.' });
        building(82, 37, 3, 3, 'brick', { variant: 0, info: 'Red-brick row houses with winding outdoor staircases.' });
        building(90, 37, 3, 3, 'brick', { variant: 2 });
        building(93, 37, 2, 3, 'brick', { variant: 1 });
        building(82, 48, 2, 2, 'brick', { variant: 1, name: 'Bagel Bakery', action: 'bagel', info: 'Wood-fired bagels. Sesame, still warm.' });
        building(92, 48, 2, 2, 'brick', { variant: 2, name: 'Old Port', info: 'The Old Port: the Grande Roue turns slowly over the St. Lawrence.' });
        lamps([84, 40], [92, 40], [86, 50], [90, 46]);
        obj(91, 42, O.BENCH);
        // canal bridges (were part of the route pass)
        for (const x of [84, 88, 92]) for (let y = 44; y <= 46; y++) h.setG(x, y, y === 45 ? G.BRIDGE_V : G.PATH);
      },
      signs: [{ x: 81, y: 43, title: 'MONTRÉAL', text: 'MONTRÉAL.\nOld Port, Notre-Dame and the Lachine Canal.' }],
      npcs: [
        { id: 'montreal_baker', x: 85, y: 49, dir: 'left', sprite: 'baker', name: 'BAGEL BAKER', lines: [
          'Salut Youssef! Ça va? The wood-fired oven\'s been going since 4 a.m.',
          'Sesame, poppy, everything — hand-rolled, boiled in honey water, then into the fire. C\'est ça, le secret.',
          'Take one for the road east. Québec City is just north, and the Maritimes are calling!',
        ] },
      ],
      stickers: [{ id: 'montreal', x: 88, y: 42, area: 'Eastern Canada', clue: 'One town east of home, by the canal.' }],
      fly: { id: 'montreal', name: 'Montréal', group: 'CANADA', x: 88, y: 47 },
      zone: ['MONTRÉAL', 'QUÉBEC', 80, 36, 95, 51, 'CANADA'],
      rest: { x: 91, y: 42, kind: 'bench', name: 'OLD PORT BENCH' },
    },
  ],
  routes: [
    { id: 'route_5', num: 5, name: 'TRANS-CANADA EAST', from: 'ottawa', to: 'montreal', width: 2, points: [[147, 71], [158, 74], [170, 74]],
      signs: [{ x: 160, y: 72, title: 'TRANS-CANADA EAST', text: 'TRANS-CANADA EAST — ◀ OTTAWA · MONTRÉAL ▶\nQuébec City ▲ · the Maritimes beyond.' }],
      travellers: [{ id: 'route_backpacker', foe: 'route_backpacker', at: 0.42, side: 1, sprite: 'backpacker', name: 'BACKPACKER' }] },
    { id: 'route_6', num: 6, name: 'HIGHWAY 416', from: 'ottawa', to: 'toronto', points: [[136, 84], [136, 100], [124, 112], [115, 127]],
      signs: [{ x: 138, y: 92, title: 'HIGHWAY 416', text: 'HIGHWAY 416 / 401 — ▲ OTTAWA · TORONTO ▼\nCN Tower straight ahead.' }],
      travellers: [{ id: 'layover_grunts', foe: 'layover_grunts', at: 0.55, side: -1, sprite: 'grunt', name: 'DEE & LAY' }] },
  ],
};
