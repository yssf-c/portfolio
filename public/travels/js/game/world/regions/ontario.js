// ═══════════════════════════════════════════════
// REGION — ONTARIO & QUÉBEC (Ottawa · Toronto · Montréal)
//
// Town builders use the town's own local coordinates (the original
// 192×104 map); `T` places the town in the 384×208 world. Every
// building, sign, NPC line and prop is the original, moved — not
// rewritten.
// ═══════════════════════════════════════════════

import { G, O } from '../../tiles.js';
import { CURIO_HOME_TEXT as CH } from '../../../../data/story/curio_home.js';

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
          info: 'Packing list on the counter, nearly done. A7III: charged. Beryl AX router: packed. Magnet Forensics badge by the door; on the desk, the Chess LLM benchmark grinds through game 300-something.' });
        building(76, 37, 3, 3, 'na', { variant: 1, name: 'NRC & AI Research Lab',
          info: 'Where Youssef built smart-building LLM agents (IEEE EPEC 2025), made TrendAI prompt scanning 4× faster in Rust & Go, and tinkered on Ramelli.' });
        building(62, 43, 3, 3, 'campus', { name: 'uOttawa Graph Lab', action: 'uottawa', questId: 'ottawa_launch', flag: 'visit_uottawa',
          info: 'On the whiteboard: "Minimum Feature Size in Proper Triangulations — a tight logarithmic bound." Beside it, algorithms TA office hours, and the thesis draft open in Querno, the LaTeX editor he built for Mac.' });
        building(76, 44, 3, 3, 'na', { variant: 3, name: 'Ottawa Air Terminal', action: 'terminal', questId: 'the_comeback', flag: 'rebook_2027', comeback: 'rebook_2027',
          info: 'Departures board: AMSTERDAM · NICE · PARIS (2026). The fast-travel map flies you back to any town you\'ve walked into.',
          info2027: 'Departures board: PARIS · MILAN · LAKE COMO · LA SPEZIA · INTERLAKEN · LUCERNE · RABAT — SUMMER 2027. The Grand Continental is back on the board. The fast-travel map flies you back to any town you\'ve walked into.' });
        obj(75, 44, O.SCREEN ?? O.LAMP); // the big departures screen (Lt. Final Call)
        building(73, 48, 2, 2, 'stone', { variant: 0, name: 'ByWard Market', info: 'ByWard Market: maple taffy rolled on snow, BeaverTails, and a lot of people watching people.' });
        lamps([66, 38], [73, 38], [66, 46], [74, 46], [62, 47]);
        obj(68, 46, O.BENCH); obj(72, 38, O.BENCH); obj(65, 39, O.FLOWERPOT); obj(74, 39, O.FLOWERPOT); obj(75, 46, O.FLOWERPOT);
        // Ottawa Ortho Clinic — south of the plaza, just off the road to Toronto.
        // A cobbled apron (68..74, 51) runs under its door (71, 50).
        building(70, 48, 3, 3, 'clinic', { name: 'Ottawa Ortho Clinic', action: 'clinic', questId: 'the_comeback', flag: 'rehab_physio', comeback: 'rehab_physio',
          info: 'Ottawa Ortho Clinic: Achilles repair, physio, recovery. A row of crutches by the door.' });
        plaza(68, 51, 74, 51);
        lamps([69, 52]);
        obj(69, 48, O.FLOWERPOT);
        // Driveway hoop beside the house (the hoop minigame)
        obj(61, 41, O.HOOP);
        // The Rideau Canal's last lock: down from the river beside the Hill to
        // the plaza, which it runs in under. A stone ledge sits in the shadow
        // there (Carry-On's nest: js/story/curio/home.js)
        for (let y = 32; y <= 36; y++) { h.water(73, y); h.water(74, y); }
        h.setG(74, 36, G.WALL);
      },
      signs: [
        { x: 61, y: 44, title: 'OTTAWA', text: 'OTTAWA — HOME.\nParliament Hill ▲ · Graph Lab ◀ · Ortho Clinic ▼' },
      ],
      npcs: [
        { id: 'prof', x: 68, y: 40, dir: 'down', sprite: 'guide', name: 'PROF. ATLAS', questId: 'ottawa_launch', lines: [
          'Ah, Youssef. Welcome home.',
          'Twenty-two city magnets on the map. Gold where you\'ve been, cyan for the 2026 trip.',
          'Walk up to one, or face it and talk to it, and it goes on your fridge.',
          'Before you go: the packing list at your house, then the uOttawa Graph Lab just south of it.',
          'Roads run west to the Pacific and east to the Atlantic. A pier at Halifax crosses to Europe.',
          'Tired legs? The map flies you back to any town you\'ve walked into. Go and fill that fridge.',
        ] },
        // A fictional uOttawa graph-theory lab-mate (not a real person)
        { id: 'graph_colleague', x: 65, y: 45, dir: 'left', sprite: 'researcher', name: 'LAB MATE', questId: 'proper_triangulation', lines: [
          'Youssef. Good timing. I\'m sketching a proper triangulation on the whiteboard.',
          'Your M.Sc. with Vida Dujmović: minimum feature size in proper triangulations. Tight log bound.',
          'This whole map is a planar graph, by the way. Tap to walk, and A* finds the shortest path.',
          'Manhattan distance never overestimates on a grid, so A* stays optimal. Unlike my deadlines.',
          'A proof for you: your travel graph is connected. Three continents, 18 places, 5 sightings.',
          'Q.E.D. when you\'re back. Bring croissants.',
        ] },
        // Fictional Ottawa orthopaedic surgeon & physio (not a real person).
        // lines: before the duel · bootLines: the scripted post-surgery wake-up ·
        // recoveredLines: after the 2027 trip is rebooked. main.js picks the set
        // (and a one-line reminder in between).
        { id: 'physio', x: 72, y: 51, dir: 'left', sprite: 'doctor', name: 'DR. SAMI', questId: 'the_comeback', lines: [
          'Hey, Youssef. Dr. Sami, Ottawa Ortho. Knees and ankles by day; travel stories are the perk.',
          'Big summer? Warm up your calves before any airport sprints. Achilles tendons hold grudges.',
          'Have a good trip. Honestly, I hope I don\'t see you in here.',
        ], bootLines: [
          'Easy, Youssef. You\'re in Ottawa.',
          'You tore your Achilles. The surgery went well.',
          'Keep the boot on. No running. The trip will have to wait.',
        ], recoveredLines: [
          'No boot. Single-leg hop looked even from across the plaza.',
          'Fourteen weeks, zero skipped sessions. Go pack.',
          'Paris, the Alps, Rabat. Send a postcard from Jungfraujoch. Warm up first.',
        ] },
      ],
      photos: [{ id: 'photo_ottawa', x: 69, y: 37, dir: 'up', city: 'OTTAWA', subject: 'Parliament Hill', questId: 'a7iii_roll' }],
      fly: { id: 'ottawa', name: 'Ottawa', group: 'CANADA', x: 70, y: 44 },
      zone: ['OTTAWA', 'HOME TOWN · CANADA', 62, 32, 78, 53, 'CANADA'],
      // Ottawa's rest stop is the bed inside Youssef's house (interior map)
      rest: { map: 'house', x: 2, y: 2, dir: 'down', name: "YOUSSEF'S HOUSE" },
      props: [
        { id: 'hoop', x: 61, y: 41, kind: 'hoop', action: 'hoop', name: 'DRIVEWAY HOOP' },
        // the clinic's waiting room, through its left window (js/story/curio/home.js)
        { id: 'clinic_window', x: 70, y: 50, kind: 'window', action: 'text', name: CH.clinicWindow, text: CH.clinicEarly[0] },
      ],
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
          'Still can\'t believe we did the EdgeWalk. 356 metres up, leaning back over Toronto, hands-free.',
          'Then Kensington Market for the food crawl. Tacos, dumplings, churros. No regrets.',
          'Vancouver next? The crew\'s already arguing about the window seat.',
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
          'Salut Youssef. Ça va? The oven\'s been going since four.',
          'Hand-rolled, boiled in honey water, then into the fire. C\'est ça, le secret.',
          'Take one for the road east. Québec City is just north.',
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
