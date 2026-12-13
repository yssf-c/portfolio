// ═══════════════════════════════════════════════════════════════
// TRAVEL JOURNAL CONFIG — Edit this file to customize everything!
// ═══════════════════════════════════════════════════════════════
//
// This is the only file you need to touch to personalize your
// travel journal. Change your name, add quests, update your
// inventory — it all lives here.
//
// ═══════════════════════════════════════════════════════════════

const config = {

  // ─── SITE SETTINGS ───────────────────────────────────────
  site: {
    title: 'Travel「رحلات」Journal',
    welcomeMessage: 'Welcome back!',  // Toast shown on load
    currentDay: 10,                                 // Shown in bottom-bar clock
    defaultTheme: 'night',                          // 'night' or 'day'
  },

  // ─── YOUR CHARACTER ──────────────────────────────────────
  character: {
    name: 'YOUSSEF',
    nameArabic: 'يوسف شواي',    // Arabic name (leave empty '' to hide)
    class: 'ENGINEER · GRAPH THEORIST',
    level: 14,
    emoji: '🧑‍💻',
    hp:      { current: 100, max: 100 },
    xp:      { current: 720, max: 1000 },
    stamina: { current: 100, max: 100 },
  },

  // ─── EQUIPMENT (5 slots: head, weapon, body, accessory, feet) ──
  equipment: [
    { slot: 'head',      emoji: '🧢', name: "Explorer's Cap", type: 'Headgear',  description: '+5 Sun Resist. Salt-stained from the Côte d\'Azur; still dry from a Tofino gale.' },
    { slot: 'weapon',    emoji: '📷', name: 'Sony A7III',     type: 'Main Hand', description: '+12 Photography. 3,412 frames and counting. Use the camera at any viewpoint to snap a postcard.' },
    { slot: 'body',      emoji: '🦺', name: 'Travel Vest',    type: 'Armor',     description: '+8 Pocket Space. Survived five friends, one car, and zero trunk room.' },
    { slot: 'accessory', emoji: '🤿', name: 'Snorkel Mask',   type: 'Accessory', description: '+6 Underwater Vision. Still smells faintly of Paloma Beach.' },
    { slot: 'feet',      emoji: '🥾', name: 'Trail Runners',  type: 'Footwear',  description: '+6 Terrain. Dust from the Caminito del Rey and Camí de Ronda still in the treads.' },
  ],

  // ─── INVENTORY ───────────────────────────────────────────
  // Add items below. Empty slots are auto-filled up to inventoryMax.
  // Each item: { id, emoji, name, type, description, count? }
  // count is optional — only add it for stackable items.
  // Consumables also carry gameplay data: hp / stamina restored and the
  // useText line shown when YOUSSEF eats or uses one in the overworld.
  inventoryMax: 20,
  inventory: [
    { id: 'passport',     emoji: '🛂', name: 'Passport',        type: 'Key Item',    description: 'Dog-eared corners, stamps from three continents. Do not leave in seatback pocket.' },
    { id: 'boarding_pass', emoji: '🎫', name: 'Boarding Pass',  type: 'Quest Item',  description: 'AMS → NCE, Window Seat. Tower Ace is still mad about it.' },
    { id: 'world_map',    emoji: '🗺️', name: 'World Map',       type: 'Key Item',    description: 'Folded wrong along three creases. Still shows every road you have walked.' },
    { id: 'chess_set',    emoji: '♟️', name: 'Travel Chess Set', type: 'Key Item',   description: 'Pocket magnetic board. Has played against 7 LLMs. Has seen some things.' },
    { id: 'mint_tea',     emoji: '🫖', name: 'Mint Tea',        type: 'Consumable',  description: 'Restores 25 HP · 30 STA. Larache blend, poured high.', count: 5,
      hp: 25, stamina: 30, useText: 'Sweet nana mint, foam to the glass rim. Instant Larache sunset.' },
    { id: 'croissant',    emoji: '🥐', name: 'Croissant',       type: 'Consumable',  description: 'Restores 20 HP · 20 STA. Nice boulangerie.', count: 3,
      hp: 20, stamina: 20, useText: 'Shatters into butter flakes on the first bite. Worth the crumbs.' },
    { id: 'paella',       emoji: '🥘', name: 'Paella',          type: 'Consumable',  description: 'Restores 40 HP · 40 STA. Barcelona special.', count: 1,
      hp: 40, stamina: 40, useText: 'Crispy socarrat scraped off a pan wider than the table.' },
    { id: 'journal',      emoji: '📓', name: 'Travel Journal',  type: 'Key Item',    description: 'Half trip log, half napkin margins.' },
    { id: 'phrasebook',   emoji: '📖', name: 'Phrasebook',      type: 'Tool',        description: '+5 Communication. EN · FR · ES · Darija. Most-used page: food.' },
    { id: 'power_bank',   emoji: '🔋', name: 'Power Bank',      type: 'Tool',        description: '20000mAh brick. Heavier than the camera; saves every train day.' },
    { id: 'postcards',    emoji: '💌', name: 'Postcard Stack',  type: 'Collectible', description: 'Held together with a bakery rubber band.', count: 10 },
    { id: 'stroopwafel',  emoji: '🧇', name: 'Stroopwafel',     type: 'Consumable',  description: 'Restores 15 HP · 25 STA. Amsterdam canal-side fuel.', count: 4,
      hp: 15, stamina: 25, useText: 'Warm caramel softens on contact. Almost worth getting rung at by a cyclist.' },
    { id: 'espeto',       emoji: '🐟', name: 'Sardine Espeto',  type: 'Consumable',  description: 'Restores 30 HP · 25 STA. Skewered on a Málaga beach.', count: 3,
      hp: 30, stamina: 25, useText: 'Salt crust, olive-wood smoke, still sizzling straight off the boat grill.' },
    { id: 'travel_router', emoji: '📡', name: 'Travel Router',  type: 'Tool',        description: 'Beryl AX. Turns one hotel login into a whole squad\'s Wi-Fi.' },
    { id: 'surf_wax',     emoji: '🏄', name: 'Surfboard Wax',   type: 'Consumable',  description: 'Restores 35 STA. Halifax beach find.', count: 2,
      hp: 0, stamina: 35, useText: 'Smells like coconut and cold Atlantic salt. Grip restored.' },
  ],

  // ─── TRAVEL STATS ───────────────────────────────────────
  travelStats: [
    { label: 'Cities Visited', value: '' }, // counted from `cities` at the end of this file
    { label: 'Countries',      value: '5' },
    { label: 'Continents',     value: '3' },
    { label: 'Days Traveled',  value: '18' },
    { label: 'Photos Taken',   value: '3,412' },
    { label: 'Flights Taken',  value: '5' },
    { label: 'KM Walked',      value: '512' },
    { label: 'Meals Eaten',    value: '204' },
    { label: 'Friends Made',   value: '41' },
  ],

  // ─── QUEST LOG ──────────────────────────────────────────
  // status: 'active' | 'completed' | 'upcoming-main' | 'upcoming-side'
  // Each quest can have: name, nameArabic?, location, date, xp,
  //   narrative, objectives[]?, rewards[]?
  quests: [
    {
      status: 'upcoming-main',
      name: 'The Grand Continental',
      location: 'Paris → Italy → Switzerland → Nice → Rabat',
      date: 'SUMMER 2026',
      xp: 500,
      narrative: 'The big one. Sixteen days, four countries: Sacré-Cœur at dusk, Italian cliff trails, snow in July at Jungfraujoch, one more Riviera swim, then south to Rabat.',
      // Live in-game shift after RIVAL FATE's duel (state.tripYear === '2027')
      rescheduledDate: 'SUMMER 2027',
      rescheduledNarrative: 'A torn Achilles, surgery and a summer in a boot pushed it back a year. Same sixteen days, same line: Paris, Milan, Lake Como, La Spezia & the Cinque Terre, Interlaken & Jungfraujoch, Lucerne, the Riviera, Rabat. Summer 2027.',
      objectives: [
        { text: 'Sunset at Sacré-Cœur, Paris',            done: false },
        { text: 'Climb Milan\'s Duomo rooftop',            done: false },
        { text: 'Ferry across Lake Como',                  done: false },
        { text: 'Hike the Cinque Terre coastal trail',     done: false },
        { text: 'Reach Jungfraujoch — Top of Europe',      done: false },
        { text: 'Swim at Plage de la Gravette, Antibes',   done: false },
      ],
    },
    {
      status: 'completed',
      name: 'The Mediterranean Arc',
      location: 'Amsterdam → Nice → Barcelona → Málaga',
      date: 'SUMMER 2025',
      xp: 400,
      narrative: 'Nine days from Dutch bike bells to Andalusian olive smoke. Snorkeling clear Riviera coves, watching golden hour off Castle Hill and the Bunkers del Carmel, kayaking to the Maro waterfall in Nerja, losing track of time in Frigiliana, and stepping across the planks of the Caminito del Rey. An unreasonable number of sardine espetos.',
      objectives: [
        { text: 'Walk the Jordaan canals in Amsterdam',     done: true },
        { text: 'Hike Sentier Littoral to Paloma Beach',    done: true },
        { text: 'Coastal trail from Monaco to Plage de la Mala', done: true },
        { text: 'Sunset picnic at Bunkers del Carmel',      done: true },
        { text: 'Hike Camí de Ronda on the Costa Brava',    done: true },
        { text: 'Kayak to the Maro waterfall in Nerja',     done: true },
        { text: 'Wander Frigiliana\'s white-village lanes',  done: true },
        { text: 'Walk the Caminito del Rey gorge',          done: true },
      ],
      rewards: ['400 XP', '🎉 Title: Coastal Wanderer'],
    },
    {
      status: 'completed',
      name: 'The Pacific Crossing',
      questTypeOverride: 'side',
      location: 'Ottawa → Toronto → Vancouver → Nanaimo → Tofino → Victoria',
      date: 'SUMMER 2024',
      xp: 350,
      narrative: 'Coast-to-coast with the crew: Ottawa to Toronto\'s skyline, then west to cedar rain and Pacific swells. Ferries across to Vancouver Island, serious Nanaimo bar debates, cold Cox Bay surf with zero wetsuits, and harbour sunsets in Victoria.',
      objectives: [
        { text: 'CN Tower EdgeWalk with the squad in Toronto',          done: true },
        { text: 'Explore Kensington Market & grab street food together', done: true },
        { text: 'Bike the Stanley Park seawall in Vancouver',           done: true },
        { text: 'Crawl through Granville Island market as a group',     done: true },
        { text: 'Cross the Capilano Suspension Bridge',                 done: true },
        { text: 'Nanaimo bar tasting trail — rate every bakery',        done: true },
        { text: 'Group surf session at Cox Bay, Tofino',                done: true },
        { text: 'Beach bonfire under the stars in Tofino',              done: true },
        { text: 'Swim in the freezing Pacific — no wetsuits allowed',   done: true },
        { text: 'Hot Springs Cove boat trip & forest hike',             done: true },
        { text: 'Whale watching from Victoria\'s Inner Harbour',         done: true },
        { text: 'Sunset fish & chips at Fisherman\'s Wharf, Victoria',   done: true },
      ],
      rewards: ['350 XP', '🥶 Title: Polar Plunger'],
    },
    {
      status: 'completed',
      name: 'The Atlantic Road',
      questTypeOverride: 'side',
      location: 'Ottawa → Quebec City → Moncton → Halifax',
      date: 'SUMMER 2024',
      xp: 280,
      narrative: 'Seven days, five friends, one car, and the Trans-Canada. Québec City\'s stone walls, the Bay of Fundy emptying and refilling around the Hopewell Rocks, and a first wave off Nova Scotia that turned into a lasting problem: surfing.',
      objectives: [
        { text: 'Road trip Ottawa → Quebec City',          done: true },
        { text: 'Drive to Moncton, catch up with Aya',    done: true },
        { text: 'See Hopewell Rocks\' highest tides',      done: true },
        { text: 'Surf for the first time in Halifax',      done: true },
        { text: 'Catch a second surf session',             done: true },
        { text: 'Survive the 8h+ drive home',              done: true },
      ],
      rewards: ['280 XP', '🏄 Title: Wave Rider'],
    },
    {
      status: 'completed',
      name: 'Atlantic Coast Memories',
      nameArabic: 'ذكريات',
      location: 'Larache → Tangier, Morocco',
      date: 'WINTER 2024',
      xp: 180,
      narrative: 'An Atlantic town where clocks run on tide and tea. Grilled fish by the Larache port, salt air along the medina walls, and a day north to Tangier for the Kasbah and the Caves of Hercules.',
      objectives: [
        { text: 'Fresh fish at Larache port',            done: true },
        { text: 'Walk the old medina walls',             done: true },
        { text: 'Day trip to Tangier',                   done: true },
        { text: 'See the Caves of Hercules',             done: true },
        { text: 'Watch the Atlantic sunset',             done: true },
      ],
      rewards: ['180 XP', '🌅 Title: Atlantic Dreamer'],
    },
  ],

  // ─── MAP: CITIES ────────────────────────────────────────
  // status: 'home' | 'visited' | 'current' | 'planned'
  cities: [
    // Home
    { name: 'Ottawa',       lon: -75.7, lat: 45.4, status: 'home',    label: 'OTTAWA (HOME)' },
    // Maritimes road trip
    { name: 'Quebec City',  lon: -71.2, lat: 46.8, status: 'visited', label: 'QUEBEC CITY' },
    { name: 'Moncton',      lon: -64.8, lat: 46.1, status: 'visited', label: 'MONCTON' },
    { name: 'Fredericton',  lon: -66.6, lat: 45.9, status: 'visited', label: 'FREDERICTON' },
    { name: 'Halifax',      lon: -63.6, lat: 44.6, status: 'visited', label: 'HALIFAX' },
    // Mediterranean Arc
    { name: 'Amsterdam',    lon:   4.9, lat: 52.4, status: 'visited', label: 'AMSTERDAM' },
    { name: 'Nice',         lon:   7.3, lat: 43.7, status: 'visited', label: 'NICE / COTE D\'AZUR' },
    { name: 'Barcelona',    lon:   2.2, lat: 41.4, status: 'visited', label: 'BARCELONA' },
    { name: 'Málaga',       lon:  -4.4, lat: 36.7, status: 'visited', label: 'MÁLAGA' },
    { name: 'Nerja',        lon:  -3.9, lat: 36.7, status: 'visited', label: 'NERJA' },
    // Pacific Crossing
    { name: 'Toronto',      lon: -79.4, lat: 43.7, status: 'visited', label: 'TORONTO' },
    { name: 'Vancouver',    lon: -123.1, lat: 49.3, status: 'visited', label: 'VANCOUVER' },
    { name: 'Nanaimo',      lon: -123.9, lat: 49.2, status: 'visited', label: 'NANAIMO' },
    { name: 'Tofino',       lon: -125.9, lat: 49.2, status: 'visited', label: 'TOFINO' },
    { name: 'Victoria',     lon: -123.4, lat: 48.4, status: 'visited', label: 'VICTORIA' },
    // Atlantic Coast
    { name: 'Larache',      lon:  -6.2, lat: 35.2, status: 'visited', label: 'LARACHE' },
    { name: 'Tangier',      lon:  -5.8, lat: 35.8, status: 'visited', label: 'TANGIER' },
    // Planned — Europe 2026
    { name: 'Paris',        lon:   2.4, lat: 48.9, status: 'planned', label: 'PARIS (PLANNED)' },
    { name: 'Milan',        lon:   9.2, lat: 45.5, status: 'planned', label: 'MILAN (PLANNED)' },
    { name: 'Lucerne',      lon:   8.3, lat: 47.0, status: 'planned', label: 'LUCERNE (PLANNED)' },
    { name: 'Geneva',       lon:   6.1, lat: 46.2, status: 'planned', label: 'GENEVA (PLANNED)' },
    { name: 'Rabat',        lon:  -6.8, lat: 34.0, status: 'planned', label: 'RABAT (PLANNED)' },
  ],

  // ─── MAP: FLIGHTS ───────────────────────────────────────
  // Each entry: [fromCityName, toCityName]
  // Flights to 'planned' cities are drawn as dashed cyan lines.
  flights: [
    // Mediterranean Arc (Summer 2025)
    ['Ottawa', 'Amsterdam'],
    ['Amsterdam', 'Nice'],
    ['Nice', 'Barcelona'],
    ['Barcelona', 'Málaga'],
    ['Málaga', 'Nerja'],
    ['Málaga', 'Larache'],
    ['Larache', 'Tangier'],
    // Maritimes road trip (Summer 2024)
    ['Ottawa', 'Quebec City'],
    ['Quebec City', 'Moncton'],
    ['Moncton', 'Halifax'],
    ['Halifax', 'Fredericton'],
    ['Fredericton', 'Ottawa'],
    // Pacific Crossing (Summer 2024)
    ['Ottawa', 'Toronto'],
    ['Toronto', 'Vancouver'],
    ['Vancouver', 'Nanaimo'],
    ['Nanaimo', 'Tofino'],
    ['Tofino', 'Victoria'],
    // Planned — Europe 2026
    ['Ottawa', 'Paris'],
    ['Paris', 'Milan'],
    ['Milan', 'Lucerne'],
    ['Lucerne', 'Geneva'],
    ['Geneva', 'Nice'],
    ['Nice', 'Rabat'],
  ],

  // ─── MAP: CONTINENT POLYGONS ────────────────────────────
  // You probably don't need to edit these — they define the
  // landmass shapes on the world map. Each is an array of
  // [longitude, latitude] coordinate pairs.
  continents: [
    // ── North America (mainland) ──
    // Pacific coast with the Strait of Georgia (Vancouver on the mainland),
    // Baja & Mexico, the Gulf of Mexico, the Atlantic seaboard, the Bay of Fundy,
    // Nova Scotia (Halifax), the St. Lawrence estuary, Labrador and Hudson Bay.
    [
      [-141,69.6],[-141,60.3],[-137.5,59.1],[-136,58.3],[-135,57.3],[-134,56.6],[-133,56],[-132.3,55.3],
      [-131,54.7],[-130.3,54.2],[-129.6,53.4],[-128.7,52.7],[-128,52],[-127.6,51.4],[-127,51],[-126.2,50.8],
      [-125.4,50.4],[-124.8,50],[-124.2,49.7],[-123.6,49.45],[-123.28,49.33],[-123.25,49.22],[-123.1,49.02],[-122.8,48.85],
      [-122.55,48.4],[-122.4,47.8],[-122.4,47.3],[-122.8,47.1],[-122.75,47.6],[-122.65,48.05],[-123.1,48.15],[-123.7,48.17],
      [-124.4,48.3],[-124.72,48.38],[-124.65,47.9],[-124.2,47.1],[-124.05,46.6],[-123.95,46.2],[-123.97,45.6],[-124.05,44.8],
      [-124.15,44],[-124.45,42.9],[-124.25,42],[-124.1,41.2],[-124.4,40.4],[-123.8,39.6],[-123.4,38.8],[-122.95,38.1],
      [-122.5,37.75],[-122.45,37.2],[-121.9,36.6],[-121.5,36],[-120.9,35.3],[-120.6,34.55],[-119.5,34.4],[-118.5,34],
      [-118.1,33.75],[-117.3,33.1],[-117.1,32.5],[-116.7,31.6],[-116.2,30.6],[-115.6,29.8],[-114.6,28.9],[-115.1,27.85],
      [-114.1,27],[-112.8,26],[-112.1,24.8],[-110.9,24],[-109.9,22.9],[-109.45,23.3],[-110.3,24.2],[-111.4,25.9],
      [-112.2,27.2],[-113.1,28.5],[-114,29.8],[-114.8,31.8],[-113.5,31.3],[-111.9,28.8],[-110.9,27.9],[-109.05,25.6],
      [-106.4,23.2],[-105.3,21.5],[-105.7,20.4],[-104.3,19.1],[-102.2,17.95],[-99.9,16.85],[-96.5,15.67],[-95.2,16.17],
      [-92.3,14.6],[-91,13.9],[-89,13.5],[-87.5,13.2],[-86.8,12.3],[-85.7,10.8],[-85.6,9.9],[-84.6,9.6],
      [-83.6,8.6],[-82.9,8.1],[-81.5,7.6],[-80,7.4],[-79.5,8.9],[-78.3,8.3],[-77.4,7.9],[-77.3,8.7],
      [-78.9,9.5],[-79.9,9.35],[-81.2,8.8],[-82.2,9],[-83,9.95],[-83.6,10.9],[-83.7,12],[-83.5,13.3],
      [-83.2,15],[-84.5,15.9],[-86,15.95],[-87.9,15.85],[-88.6,15.7],[-88.3,16.5],[-88.3,18.5],[-87.45,20.2],
      [-86.8,21.1],[-87.1,21.6],[-89.65,21.3],[-90.4,20.9],[-90.5,19.85],[-91.8,18.65],[-94.4,18.15],[-96.1,19.2],
      [-97.4,21],[-97.85,22.25],[-97.75,23.8],[-97.15,25.95],[-97.3,27.6],[-94.8,29.3],[-93.85,29.7],[-92,29.6],
      [-90.5,29.1],[-89.2,29],[-89.6,30.2],[-88.1,30.3],[-85.7,30.1],[-85,29.6],[-83.1,29.1],[-82.7,27.6],
      [-81.9,26.5],[-81.1,25.1],[-80.15,25.75],[-80.03,26.7],[-80.6,28.4],[-81.4,30.4],[-80.9,32],[-79.9,32.75],
      [-78.9,33.6],[-77.95,33.85],[-75.5,35.25],[-76,36.9],[-75.9,37.1],[-75.1,38.4],[-74.95,38.95],[-74,40],
      [-74,40.5],[-72,41.1],[-71.4,41.45],[-70.6,41.5],[-69.95,41.7],[-70.5,42.05],[-70.9,42.4],[-70.6,43.1],
      [-70.2,43.65],[-69,44.1],[-68.2,44.35],[-67,44.85],[-66.9,45.1],[-66.05,45.25],[-65.3,45.5],[-64.78,45.6],
      [-64.6,45.82],[-64.35,45.72],[-64.95,45.33],[-65.4,45.05],[-65.9,44.65],[-66.2,44.35],[-66.15,43.85],[-65.65,43.45],
      [-65.3,43.7],[-64.75,44],[-64.3,44.3],[-63.95,44.45],[-63.6,44.47],[-63.35,44.62],[-62.6,44.75],[-61.9,45.05],
      [-61,45.3],[-61.35,45.6],[-61.9,45.65],[-62.7,45.68],[-63.65,45.85],[-63.95,46.05],[-64.55,46.25],[-64.85,46.7],
      [-65,47.1],[-64.5,47.95],[-65.65,47.65],[-66.7,48],[-66.1,48.1],[-65.25,48.03],[-64.2,48.5],[-64.2,48.9],
      [-65.5,49.25],[-66.6,49.12],[-68,48.6],[-69.5,47.8],[-70.2,47.25],[-70.5,47],[-70.45,47.35],[-69.7,48.15],
      [-68.15,49.2],[-67.3,49.35],[-66.4,50.2],[-64.5,50.25],[-61.8,50.2],[-59.5,50.5],[-57.1,51.42],[-56,52],
      [-55.7,52.6],[-56.3,53.6],[-57,53.7],[-59.2,55.1],[-61.7,56.5],[-62.2,57.5],[-62.6,58.2],[-63.5,59.2],
      [-64.4,60.4],[-65.8,59],[-67,58.3],[-68.4,58.1],[-69.3,58.8],[-69.6,59.8],[-70,60.9],[-71.5,61.2],
      [-73.5,62.2],[-75.6,62.25],[-77.9,62.45],[-78.2,61],[-77.6,60],[-78.1,58.45],[-77.4,56.5],[-77.75,55.3],
      [-79.1,53.8],[-78.8,52.6],[-78.5,52.25],[-79,51.5],[-80,51.25],[-80.5,51.4],[-81.5,52.2],[-82.4,52.93],
      [-82.3,55.15],[-84,55.3],[-85.5,55.3],[-87.6,56],[-89,56.8],[-91,57.2],[-92.4,57],[-93.5,58.3],
      [-94.2,58.77],[-94.7,59.8],[-94.1,61],[-93,62],[-92.1,62.8],[-90.7,63.4],[-89.5,64],[-87,65],
      [-86,66.5],[-88,67.5],[-92,68.5],[-95,68],[-100,68.5],[-105,68.5],[-110,68],[-115,68.5],
      [-120,69.5],[-125,69.5],[-130,70],[-135,69.5],[-141,69.6],
    ],
    // ── Vancouver Island (Victoria · Nanaimo · Tofino) ──
    [
      [-123.4,48.38],[-123.75,48.33],[-124.4,48.55],[-125.15,48.8],[-125.6,48.92],[-125.98,49.08],[-126.15,49.25],[-126.55,49.38],
      [-126.6,49.6],[-127.4,50],[-127.85,50.15],[-128.4,50.78],[-127.5,50.72],[-127.1,50.6],[-126,50.4],[-125.25,50.02],
      [-124.9,49.67],[-124.45,49.35],[-123.8,49.15],[-123.75,48.95],[-123.4,48.7],[-123.28,48.45],[-123.4,48.38],
    ],
    // ── Haida Gwaii ──
    [
      [-132.2,54.1],[-131.7,53.95],[-131.6,53],[-131,52.2],[-131.6,52.1],[-132.5,52.8],[-133.1,53.6],[-132.2,54.1],
    ],
    // ── Newfoundland ──
    [
      [-59.3,47.62],[-58.6,48.5],[-57.95,48.95],[-57.9,49.5],[-57.4,50.4],[-56.8,51.2],[-55.45,51.6],[-55.5,51.3],
      [-56,50.5],[-55.7,49.9],[-54.8,49.65],[-54.2,49.7],[-53.1,48.65],[-52.8,48.15],[-52.7,47.56],[-53.07,46.65],
      [-53.6,46.85],[-54,47.3],[-55.2,46.9],[-55.9,47.1],[-55.6,47.6],[-56.5,47.6],[-57.5,47.62],[-58.5,47.62],
      [-59.3,47.62],
    ],
    // ── Cape Breton Island ──
    [
      [-61.4,45.65],[-61.5,46.2],[-61.05,46.7],[-60.4,47.05],[-60,46.6],[-59.8,46.1],[-60.2,45.75],[-60.9,45.55],
      [-61.4,45.65],
    ],
    // ── Prince Edward Island ──
    [
      [-64,47.06],[-63.2,46.5],[-62,46.47],[-61.97,46.4],[-62.5,46],[-63.13,46.2],[-63.8,46.38],[-64.4,46.62],
      [-64,47.06],
    ],
    // ── Baffin Island (south) ──
    [
      [-65.2,61.9],[-66.5,62.5],[-69,62.8],[-72,63.6],[-76,64.3],[-78.3,64.8],[-81,66.5],[-85,69.5],
      [-90,71],[-85,73.5],[-78,72.5],[-70,70],[-67,68.5],[-62,66.8],[-64,65],[-65,63.5],
      [-65.2,61.9],
    ],
    // ── Southampton Island ──
    [
      [-80.5,64],[-82,62.9],[-84,62.6],[-86.5,63.6],[-86,65.5],[-84,66.2],[-81,65.4],[-80.5,64],
    ],
    // ── Alaska ──
    [
      [-168,65],[-165,62],[-162,60],[-160,59],[-156,58],[-153,58],[-150,59],
      [-148,60],[-146,61],[-143,62],[-141,60],[-138,59],[-135,57],[-131,55],
      [-133,56],[-136,58],[-140,60],[-142,62],[-145,64],[-148,65],[-152,66],
      [-155,67],[-158,68],[-162,68],[-165,67],[-168,68],[-170,70],[-168,72],
      [-165,72],[-160,70],[-165,68],[-168,65],
    ],
    // ── Greenland ──
    [
      [-55,60],[-52,62],[-48,61],[-44,60],[-42,60],[-38,62],[-32,64],[-28,66],
      [-22,68],[-20,70],[-18,72],[-18,76],[-20,78],[-22,80],[-28,82],[-35,83],
      [-40,84],[-46,83],[-50,82],[-52,80],[-54,78],[-55,76],[-56,74],[-56,72],
      [-58,70],[-60,68],[-58,66],[-56,64],[-55,62],[-55,60],
    ],
    // ── Cuba ──
    [
      [-85,22],[-83,23],[-81,23],[-79,22],[-77,20],[-75,20],[-74,20],
      [-76,20],[-78,21],[-80,22],[-82,23],[-84,23],[-85,22],
    ],
    // ── South America ──
    [
      [-80,10],[-78,8],[-76,7],[-75,5],[-74,4],[-72,2],[-70,2],[-68,1],
      [-65,1],[-62,2],[-60,3],[-56,2],[-52,2],[-50,1],[-48,0],[-46,-1],
      [-44,-2],[-42,-3],[-40,-3],[-38,-5],[-36,-6],[-35,-8],[-35,-10],
      [-36,-12],[-37,-14],[-38,-16],[-39,-18],[-40,-20],[-41,-22],[-43,-23],
      [-45,-24],[-47,-25],[-48,-27],[-50,-28],[-51,-30],[-52,-32],[-53,-33],
      [-54,-34],[-56,-35],[-58,-36],[-60,-38],[-62,-39],[-64,-42],[-65,-44],
      [-66,-46],[-67,-48],[-68,-50],[-68,-52],[-68,-54],[-68,-55],
      [-70,-53],[-72,-50],[-73,-48],[-74,-46],[-75,-44],[-75,-42],
      [-74,-40],[-73,-38],[-72,-36],[-72,-34],[-71,-32],[-71,-30],
      [-70,-28],[-70,-26],[-70,-24],[-70,-22],[-70,-20],[-70,-18],
      [-71,-16],[-72,-14],[-74,-12],[-75,-10],[-76,-8],[-76,-6],
      [-77,-4],[-78,-2],[-79,0],[-80,2],[-80,5],[-80,8],[-80,10],
    ],
    // ── Eurasia (single non-crossing outline — Europe + Asia mainland) ──
    // Detailed where the EUROPE & MOROCCO / WORLD views look: Iberia, France,
    // the Riviera, Liguria, Italy, the Adriatic, the Baltic and Scandinavia.
    [
      [-5.6,36.02],[-6,36.3],[-6.35,36.8],[-7,37.2],[-7.4,37.15],[-8,37],[-8.95,37],[-8.8,37.9],
      [-9,38.45],[-9.5,38.78],[-9.4,39.4],[-8.9,40.2],[-8.7,41.2],[-8.85,42],[-9.3,42.9],[-8.3,43.55],
      [-7.5,43.75],[-5.8,43.6],[-3.8,43.48],[-1.8,43.38],[-1.45,43.5],[-1.25,44.6],[-1.15,45.5],[-1.2,46.15],
      [-2.1,46.85],[-2.6,47.3],[-3.5,47.7],[-4.5,47.85],[-4.8,48.4],[-4,48.72],[-3,48.8],[-2,48.65],
      [-1.6,48.75],[-1.95,49.7],[-1.25,49.7],[-1.1,49.35],[0.2,49.45],[1.1,49.95],[1.6,50.4],[1.85,50.95],
      [2.5,51.1],[3.5,51.45],[4,51.95],[4.5,52.4],[4.75,52.95],[5.5,53.3],[6.9,53.4],[8,53.6],
      [8.6,53.9],[8.9,54.3],[8.6,55],[8.15,55.55],[8.1,56.5],[8.6,57.1],[10.6,57.75],[10.9,56.4],
      [10.2,56.15],[9.8,55],[10,54.5],[11,54],[12.2,54.2],[13.5,54.6],[14.2,53.9],[15.6,54.2],
      [17,54.75],[18.4,54.8],[18.6,54.4],[19.6,54.45],[20.5,54.95],[21.1,55.3],[21.05,56.1],[21.6,57.2],
      [22.6,57.75],[24.1,57],[24.3,58.2],[23.5,58.6],[23.5,59.2],[24.7,59.45],[26,59.6],[28,59.5],
      [29.7,59.9],[27,60.5],[25,60.2],[23,59.85],[22,60.4],[21.4,61],[21.5,62.2],[22.5,63.6],
      [24.5,64.8],[25.4,65],[24.5,65.8],[22.2,65.6],[21.3,64.7],[20.3,63.8],[18.6,63.2],[17.6,62.4],
      [17.3,61.3],[17.2,60.7],[18.6,60.2],[18.7,59.3],[17.9,58.8],[16.6,58.4],[16.5,57.3],[16.3,56.6],
      [15.6,56.15],[14.3,55.55],[12.9,55.4],[12.7,56.2],[12,57.3],[11.2,58.4],[11.1,59.1],[10.5,59.2],
      [9.6,59],[8.3,58.2],[7,58],[5.6,58.8],[5.2,59.6],[5,60.4],[5,61.6],[5.4,62.2],
      [6.6,62.8],[8,63.4],[10.6,64.6],[12,65.6],[13,66.8],[14.5,67.8],[15.6,68.6],[17.5,69.3],
      [19,69.9],[21,70.2],[23.5,70.7],[25.8,71.1],[28,71],[30.8,70.1],[33,69.4],[36.5,69],
      [41,67.6],[44,66.6],[44.3,68.3],[53,68.6],[60,68.8],[70,70],[80,72],[90,72],
      [100,72],[110,72],[120,72],[130,72],[140,72],[150,70.5],[160,69.5],[170,70],
      [180,68.5],[180,65],[170,64],[163,61],[160,58],[163,56],[160,53],[156.7,51],
      [156,53.5],[156,57.5],[152,59.2],[143,59.3],[137,54],[141,52.5],[140.5,48.5],[135,43.5],
      [132,42.8],[130,42.5],[129.5,40],[129.3,36],[128.5,35],[126.5,34.5],[126.5,37.5],[125,39.5],
      [121.5,40.8],[119,39.2],[118,39.1],[117.7,38.4],[119,37.2],[122.5,37.4],[120.5,36.1],[119.4,34.9],
      [121,32],[121.9,30.8],[121.5,28.5],[119.5,25.5],[116.5,23],[114,22.3],[111,21.5],[108.5,21.6],
      [106.7,20.3],[105.7,18.8],[106.5,17.3],[108.8,15.5],[109.3,12.5],[108.8,11.2],[106.7,10.4],[105,8.7],
      [104.8,10.4],[103.5,10.6],[102.3,12.2],[100.9,12.7],[100.5,13.5],[100,12.5],[99.2,10.3],[100.3,8.3],
      [101.3,6.9],[102.2,6.2],[103.4,4.8],[103.4,2.8],[104.2,1.4],[103.5,1.3],[101.3,2.8],[100.3,5.3],
      [98.3,7.9],[98.6,9.9],[97.6,15.4],[97.2,16.8],[94.3,16],[94.2,18.9],[92.4,20.7],[91.8,22.3],
      [90.5,22],[89,21.7],[87,21.5],[86.9,20.4],[85,19.3],[82.3,17],[80.3,15.5],[80.2,13],
      [79.8,10.3],[78.2,8.9],[77.5,8.1],[76.5,9.5],[75.8,11.5],[74.7,13.5],[73.5,16],[72.8,19],
      [72.7,21.2],[72.3,22.2],[70.3,21],[69,22.4],[68.4,23.6],[67,24.8],[62,25.2],[57.3,25.8],
      [56.4,27.1],[54,26.7],[51.4,27.9],[50.2,30.1],[48.5,30],[47.9,29.4],[44,30.5],[36.5,30.8],
      [35,29.5],[34.25,31.3],[34.9,32.4],[35,32.8],[35.5,33.9],[35.9,35.5],[36,36.6],[35.5,36.6],
      [34.6,36.8],[33.5,36.2],[32.5,36.1],[31,36.8],[30.5,36.3],[29.4,36.25],[28.2,36.7],[27.4,37.05],
      [27.2,37.8],[26.4,38.3],[26.8,39],[26.1,39.5],[26.2,40.05],[26.1,40.6],[26,40.85],[25,40.95],
      [24,40.75],[23.7,40.2],[22.9,40.5],[22.6,40],[23.1,39.3],[23.6,38.4],[24.1,38],[23.2,37.6],
      [22.8,37],[22.5,36.45],[22.1,36.9],[21.7,36.8],[21.6,37.4],[21.1,37.85],[21.3,38.25],[20.7,39.1],
      [20.2,39.6],[19.95,39.95],[19.4,40.4],[19.45,41],[19.5,41.8],[18.9,42.3],[18.1,42.65],[17,43.3],
      [16.2,43.5],[15.6,43.9],[15.1,44.5],[14.5,45.1],[13.9,44.8],[13.6,45.1],[13.75,45.65],[13,45.65],
      [12.3,45.4],[12.4,44.9],[12.3,44.2],[13.5,43.6],[14.2,42.45],[15.1,41.95],[16.2,41.9],[15.9,41.5],
      [16.9,41.1],[18,40.65],[18.5,40.1],[18.2,39.85],[17.2,40.45],[16.5,39.6],[17.15,39.05],[16.5,38.4],
      [16.05,37.95],[15.65,38],[15.65,38.25],[15.85,38.65],[15.8,39.5],[15.65,40.05],[15,40.25],[14.4,40.6],
      [14.25,40.83],[13.7,41.25],[12.9,41.4],[12.2,41.75],[11.65,42.4],[11.1,42.45],[10.5,43],[10.3,43.55],
      [10.2,43.9],[9.98,44.04],[9.83,44.03],[9.45,44.22],[8.93,44.4],[8.45,44.28],[8,43.88],[7.5,43.78],
      [7.45,43.72],[7.32,43.66],[7.2,43.64],[7.02,43.5],[6.9,43.42],[6.65,43.18],[6.15,43.05],[5.4,43.2],
      [4.85,43.35],[4.2,43.45],[3.5,43.27],[3.05,42.9],[3.2,42.45],[3.3,42.3],[3.15,41.85],[2.6,41.6],
      [2,41.22],[1.2,41.05],[0.9,40.7],[0.1,40],[-0.3,39.45],[0.2,38.75],[-0.5,38.3],[-0.75,37.6],
      [-1.6,37.25],[-2.1,36.73],[-3,36.68],[-3.9,36.7],[-4.4,36.66],[-4.9,36.48],[-5.3,36.2],[-5.6,36.02],
    ],
    // ── Funen ──
    [
      [9.7,55.5],[10.5,55.6],[10.8,55.1],[10.2,55],[9.7,55.5],
    ],
    // ── Zealand ──
    [
      [11,55.7],[11.8,56.1],[12.6,56.05],[12.5,55.4],[12,55],[11.2,55.2],[11,55.7],
    ],
    // ── Mallorca ──
    [
      [2.35,39.6],[3,39.95],[3.45,39.75],[3.25,39.35],[2.7,39.35],[2.35,39.6],
    ],
    // ── Menorca ──
    [
      [3.8,40.05],[4.3,39.95],[4.25,39.82],[3.85,39.92],[3.8,40.05],
    ],
    // ── Ibiza ──
    [
      [1.2,38.95],[1.6,39.1],[1.55,38.85],[1.2,38.95],
    ],
    // ── Corsica ──
    [
      [8.55,41.4],[8.6,42.35],[9.4,43],[9.55,42.1],[9.2,41.35],[8.55,41.4],
    ],
    // ── Sardinia ──
    [
      [8.4,39],[8.15,40],[8.2,40.9],[9.1,41.25],[9.8,40.6],[9.6,39.2],[9,39],[8.4,39],
    ],
    // ── Sicily ──
    [
      [12.4,37.8],[13.3,38.2],[15.6,38.25],[15.1,37.3],[15.1,36.65],[14.3,37],[12.6,37.55],[12.4,37.8],
    ],
    // ── Crete ──
    [
      [23.5,35.3],[24.5,35.6],[26.3,35.3],[25.5,35],[24,35.2],[23.5,35.3],
    ],
    // ── UK (Great Britain) ──
    [
      [-5.7,50.05],[-5.2,49.95],[-4.2,50.35],[-3.5,50.6],[-2.5,50.6],[-1.3,50.75],[0.2,50.75],[1.4,51.15],
      [0.9,51.4],[0.9,51.75],[1.6,52.1],[1.75,52.6],[1.3,52.95],[0.35,52.95],[0.15,53.6],[-0.1,54.1],
      [-0.6,54.5],[-1.2,54.65],[-1.5,55.1],[-1.6,55.6],[-2.3,56],[-2.6,56.3],[-2,57.15],[-1.8,57.6],
      [-3.4,57.7],[-3.9,57.9],[-3.05,58.65],[-5,58.6],[-5.3,58.2],[-5.6,57.6],[-5.8,57],[-5.7,56.5],
      [-5.6,55.3],[-4.9,55.8],[-4.7,55.5],[-5,55],[-4.4,54.85],[-3.6,54.9],[-3.4,54.4],[-3,53.9],
      [-3,53.4],[-4.6,53.3],[-4.2,52.9],[-4.1,52.3],[-5.1,51.8],[-4.2,51.6],[-3.2,51.45],[-3,51.2],
      [-4.2,51.2],[-5,50.6],[-5.7,50.05],
    ],
    // ── Ireland ──
    [
      [-6.4,52.15],[-6,53],[-6.2,53.35],[-6.1,54],[-5.6,54.6],[-5.9,55.2],[-6.9,55.25],[-7.6,55.35],
      [-8.3,55.15],[-8.5,54.6],[-8.7,54.3],[-10,54.2],[-9.9,53.5],[-9,53.2],[-9.9,52.6],[-10.4,52.1],
      [-10,51.65],[-9.5,51.5],[-8.4,51.7],[-7.5,52],[-6.4,52.15],
    ],
    // ── Iceland ──
    [
      [-24,64],[-22,64],[-18,65],[-14,66],[-14,65],[-18,64],
      [-22,63],[-24,64],
    ],
    // ── Africa ──
    // Morocco's Atlantic coast (Rabat, Larache, Tangier) and the Maghreb in detail.
    [
      [-17.1,20.9],[-16,23.7],[-14.5,26.1],[-13.2,27.7],[-12,28],[-11,28.6],[-10.2,29.3],[-9.65,30.4],
      [-9.9,30.6],[-9.8,31.5],[-9.3,32.3],[-8.6,33.2],[-7.6,33.6],[-6.7,34.25],[-6.3,35.2],[-6.05,35.5],
      [-5.95,35.8],[-5.75,35.82],[-5.5,35.88],[-5.32,35.88],[-5.25,35.55],[-4.8,35.2],[-4.3,35.2],[-3,35.3],
      [-2,35.1],[-1.3,35.3],[-0.6,35.75],[0.1,35.9],[1.2,36.5],[2.5,36.6],[3.05,36.78],[4,36.9],
      [5.1,36.7],[6.6,37.1],[7.8,36.95],[8.6,36.95],[9.8,37.35],[10.3,36.9],[11.05,37.05],[10.55,36.4],
      [10.8,35.78],[11.15,35.25],[10.7,34.7],[10.1,33.9],[10.95,33.7],[11.5,33.15],[12.5,32.85],[13.2,32.9],
      [14.3,32.6],[15.3,32.3],[15.8,31.5],[17.5,30.9],[18.8,30.4],[19.6,30.5],[20.1,31],[20,31.9],
      [21,32.7],[22.5,32.9],[23.2,32.3],[24,32],[25.15,31.6],[26.5,31.4],[28,31.1],[29.9,31.2],
      [31,31.6],[32.3,31.25],[33.8,31.15],[32.5,29.9],[33.6,27.5],[35.5,24],[37.2,21],[38.5,18],
      [39.7,15.5],[43.3,12.5],[44.5,10.4],[51.2,11.8],[50.8,9.5],[49,6],[46.5,2.5],[42,-1],
      [40,-3],[39.3,-6.8],[40.4,-10.5],[40.5,-15],[35.5,-24],[32.6,-26],[31,-29.5],[27.5,-33.5],
      [22,-34],[18.5,-34.3],[18.2,-32],[17,-29.5],[15,-27],[14.5,-23],[12,-17.5],[13.6,-12],
      [13.2,-9],[11.8,-3.5],[9.5,0],[9.8,3],[8.6,4.5],[6,4.3],[3,6.4],[1.2,6.1],
      [-2,4.8],[-4,5.2],[-7.5,4.4],[-10.5,6.5],[-13,8.4],[-15,10.9],[-16.7,12.4],[-17.5,14.7],
      [-16.5,16.2],[-16.2,19.3],[-17.1,20.9],
    ],
    // ── Madagascar ──
    [
      [44,-12],[46,-15],[48,-20],[48,-24],[46,-26],[44,-26],
      [43,-22],[43,-16],[44,-12],
    ],
    // ── Arabian Peninsula ──
    [
      [34,30],[36,28],[40,24],[42,18],[44,14],[48,16],[52,20],
      [56,24],[56,26],[54,26],[50,24],[48,26],[44,30],
      [40,32],[36,34],[34,32],[34,30],
    ],
    // ── India ──
    [
      [68,30],[72,26],[76,20],[78,14],[80,8],
      [78,8],[76,12],[72,20],[68,26],[68,30],
    ],
    // ── Sri Lanka ──
    [
      [80,6],[82,8],[82,10],[80,10],[80,6],
    ],
    // ── SE Asia peninsula (Indochina) ──
    [
      [98,18],[100,14],[102,10],[104,6],[104,2],[106,2],[108,8],
      [108,14],[106,16],[104,18],[102,18],[100,16],[98,18],
    ],
    // ── Japan (Honshu) ──
    [
      [130,31],[132,34],[136,36],[140,40],[143,44],[144,46],
      [143,45],[140,42],[138,38],[134,34],[130,31],
    ],
    // ── Japan (Hokkaido) ──
    [
      [140,42],[142,43],[145,44],[145,43],[142,42],[140,42],
    ],
    // ── Korea ──
    [
      [126,34],[127,36],[128,38],[130,38],[129,36],[128,34],[126,34],
    ],
    // ── Philippines ──
    [
      [118,10],[120,14],[122,18],[121,16],[119,12],[118,10],
    ],
    // ── Taiwan ──
    [
      [120,22],[122,24],[122,26],[120,24],[120,22],
    ],
    // ── Borneo ──
    [
      [108,0],[112,2],[116,6],[118,6],[118,4],
      [116,0],[112,-2],[108,0],
    ],
    // ── Sumatra ──
    [
      [96,4],[100,2],[104,-2],[106,-6],
      [104,-6],[100,-2],[96,2],[96,4],
    ],
    // ── Java ──
    [
      [106,-6],[110,-7],[114,-8],[116,-8],
      [114,-9],[110,-8],[106,-7],[106,-6],
    ],
    // ── Papua / New Guinea ──
    [
      [130,-2],[136,-5],[140,-6],[144,-4],[148,-7],[150,-6],
      [146,-4],[142,-2],[138,-4],[134,-3],[130,-2],
    ],
    // ── Australia ──
    [
      [114,-12],[116,-14],[118,-14],[120,-14],[122,-14],[124,-14],
      [126,-13],[128,-12],[130,-12],[132,-12],[134,-12],[136,-12],
      [138,-14],[140,-16],[142,-16],[144,-16],[146,-18],[148,-20],
      [150,-22],[152,-24],[154,-26],[154,-28],[152,-30],[150,-32],
      [148,-34],[146,-36],[144,-38],[142,-38],[140,-38],[138,-36],
      [136,-36],[134,-36],[132,-34],[130,-34],[128,-32],[126,-32],
      [124,-34],[122,-34],[120,-34],[118,-32],[116,-30],[114,-28],
      [114,-26],[114,-24],[114,-22],[114,-20],[114,-18],[114,-16],
      [114,-14],[114,-12],
    ],
    // ── Tasmania ──
    [
      [144,-40],[146,-42],[148,-44],[148,-42],[146,-40],[144,-40],
    ],
    // ── New Zealand (North Island) ──
    [
      [172,-34],[174,-36],[178,-38],[178,-40],[176,-40],[174,-38],
      [172,-36],[172,-34],
    ],
    // ── New Zealand (South Island) ──
    [
      [168,-42],[170,-44],[172,-46],[172,-44],[170,-42],[168,-42],
    ],
    // ── Svalbard ──
    [
      [12,76],[16,78],[20,80],[24,80],[22,78],[18,76],[14,76],[12,76],
    ],
    // ── Novaya Zemlya ──
    [
      [50,70],[52,72],[54,74],[56,76],[54,76],[52,74],[50,72],[50,70],
    ],
    // ── Kamchatka ──
    [
      [156,52],[158,54],[160,56],[162,58],[160,60],[158,58],[156,56],[156,52],
    ],
  ],

  // ─── MAP: LAKES ─────────────────────────────────────────
  // Water cut back out of the continents (the Great Lakes & Lake Winnipeg),
  // same [longitude, latitude] rings.
  lakes: [
    // ── Lake Superior ──
    [
      [-92.1,46.75],[-91.65,47.05],[-89.7,47.95],[-89.25,48.4],[-88.25,48.95],[-86.4,48.75],[-85,47.95],[-84.75,47.2],
      [-84.6,46.55],[-84.95,46.75],[-86.65,46.42],[-87.4,46.55],[-88.6,46.95],[-90.9,46.6],[-92.1,46.75],
    ],
    // ── Lake Michigan ──
    [
      [-84.75,45.85],[-85.6,46],[-86.6,45.9],[-87.6,45.15],[-87.75,44],[-87.9,43],[-87.6,41.85],[-87,41.65],
      [-86.5,42.1],[-86.2,42.8],[-86.45,43.9],[-86.1,44.95],[-85.5,45.25],[-85,45.75],[-84.75,45.85],
    ],
    // ── Lake Huron & Georgian Bay ──
    [
      [-84.6,45.85],[-83.5,46.1],[-81.5,46.1],[-80.6,45.9],[-80.1,45.2],[-80.05,44.55],[-80.9,44.65],[-81.65,45.25],
      [-81.45,44.55],[-81.7,44.15],[-81.75,43.3],[-82.4,43],[-82.5,43.6],[-82.65,44],[-83,44.05],[-83.9,43.65],
      [-83.4,44.3],[-83.4,45.05],[-84.1,45.55],[-84.6,45.85],
    ],
    // ── Lake Erie ──
    [
      [-83.45,41.7],[-82.7,41.45],[-81.7,41.5],[-80.1,42.15],[-78.9,42.85],[-80.4,42.55],[-81.3,42.6],[-82.5,41.95],
      [-83.1,42.05],[-83.45,41.7],
    ],
    // ── Lake Ontario ──
    [
      [-79.8,43.3],[-79.4,43.6],[-78,43.9],[-77.2,43.9],[-76.5,44.15],[-76.2,43.95],[-76.25,43.5],[-77.6,43.25],
      [-78.8,43.3],[-79.1,43.25],[-79.8,43.3],
    ],
    // ── Lake Winnipeg ──
    [
      [-96.9,50.4],[-96.4,50.9],[-96.4,51.6],[-96.7,52.5],[-97.4,53.6],[-98.1,53.8],[-98.6,53.3],[-97.5,52.3],
      [-97.2,51.5],[-97.2,50.6],[-96.9,50.4],
    ],
  ],

  // ─── MAP: TERRAIN BIOMES ───────────────────────────────
  // type: 'forest' | 'jungle' | 'desert' | 'mountain' | 'tundra' | 'savanna'
  // Each terrain zone is a polygon of [lon, lat] pairs drawn on top of land.
  terrain: [
    // ═══ DESERTS ═══

    // Sahara
    { type: 'desert', poly: [
      [-14,28],[-10,30],[-5,33],[0,33],[5,32],[10,32],[15,30],[20,28],
      [25,26],[30,24],[32,22],[34,20],[30,16],[25,14],[20,14],[15,16],
      [10,18],[5,20],[0,22],[-5,22],[-10,24],[-14,26],[-14,28],
    ]},
    // Arabian Desert
    { type: 'desert', poly: [
      [36,28],[40,26],[44,22],[48,18],[52,20],[56,22],[56,26],
      [52,26],[48,26],[44,28],[40,30],[36,30],[36,28],
    ]},
    // Gobi Desert
    { type: 'desert', poly: [
      [90,48],[95,48],[100,46],[105,44],[110,42],[112,42],
      [112,44],[108,46],[104,48],[100,50],[95,50],[90,48],
    ]},
    // Australian Outback
    { type: 'desert', poly: [
      [122,-20],[126,-18],[130,-18],[134,-20],[138,-22],[140,-24],
      [142,-26],[140,-28],[138,-30],[136,-32],[134,-32],[130,-30],
      [126,-28],[124,-26],[122,-24],[122,-20],
    ]},
    // Sonoran / Chihuahuan (SW USA / Mexico)
    { type: 'desert', poly: [
      [-118,36],[-114,34],[-112,32],[-110,32],[-108,30],[-106,28],
      [-104,28],[-102,26],[-104,26],[-108,28],[-112,30],[-116,32],
      [-118,34],[-118,36],
    ]},
    // Karakum / Central Asian desert
    { type: 'desert', poly: [
      [54,40],[58,42],[62,42],[66,40],[68,38],[64,36],[60,36],[56,38],[54,40],
    ]},
    // Thar Desert (India/Pakistan)
    { type: 'desert', poly: [
      [66,28],[70,28],[72,26],[72,24],[70,22],[68,24],[66,26],[66,28],
    ]},
    // Patagonian steppe
    { type: 'desert', poly: [
      [-72,-40],[-70,-42],[-68,-46],[-66,-48],[-68,-50],[-70,-48],
      [-72,-46],[-74,-44],[-74,-42],[-72,-40],
    ]},
    // Kalahari
    { type: 'desert', poly: [
      [18,-20],[22,-20],[26,-22],[28,-26],[26,-28],[22,-28],
      [20,-26],[18,-24],[18,-20],
    ]},

    // ═══ FORESTS / TAIGA ═══

    // Canadian boreal forest
    { type: 'forest', poly: [
      [-135,58],[-125,55],[-115,54],[-105,54],[-95,52],[-85,50],
      [-80,48],[-75,48],[-70,48],[-65,50],[-60,52],[-58,54],
      [-60,56],[-65,58],[-70,60],[-80,62],[-90,64],[-100,66],
      [-110,66],[-120,64],[-130,62],[-135,60],[-135,58],
    ]},
    // Scandinavian / Russian taiga
    { type: 'forest', poly: [
      [10,62],[15,60],[20,58],[25,58],[30,58],[35,58],[40,58],
      [50,58],[60,58],[70,58],[80,58],[90,58],[100,58],[110,58],
      [120,58],[130,58],[140,58],[145,58],
      [145,62],[140,64],[130,64],[120,62],[110,62],[100,62],
      [90,62],[80,62],[70,62],[60,62],[50,62],[40,62],
      [30,62],[20,64],[15,64],[10,62],
    ]},
    // Eastern US / Appalachian forest
    { type: 'forest', poly: [
      [-85,46],[-82,44],[-80,40],[-78,38],[-76,36],[-78,34],
      [-80,34],[-82,36],[-84,38],[-86,40],[-88,44],[-85,46],
    ]},
    // European temperate forest
    { type: 'forest', poly: [
      [6,52],[10,52],[14,52],[18,52],[22,52],[24,50],[22,48],
      [18,48],[14,48],[10,50],[8,50],[6,52],
    ]},
    // Pacific Northwest
    { type: 'forest', poly: [
      [-126,50],[-124,48],[-122,46],[-122,44],[-124,42],
      [-126,44],[-128,48],[-126,50],
    ]},
    // Siberian taiga (east)
    { type: 'forest', poly: [
      [130,58],[135,56],[140,54],[145,52],[150,54],[155,56],
      [155,60],[150,62],[145,62],[140,60],[135,58],[130,58],
    ]},

    // ═══ JUNGLES / TROPICAL FOREST ═══

    // Amazon rainforest
    { type: 'jungle', poly: [
      [-76,-2],[-74,0],[-70,2],[-66,2],[-62,0],[-58,-2],[-54,-4],
      [-50,-4],[-48,-6],[-48,-10],[-50,-12],[-52,-14],[-56,-14],
      [-60,-12],[-64,-10],[-68,-8],[-72,-6],[-76,-4],[-76,-2],
    ]},
    // Congo rainforest
    { type: 'jungle', poly: [
      [10,4],[14,4],[18,4],[22,4],[26,2],[30,0],[30,-4],
      [28,-6],[24,-6],[20,-4],[16,-2],[12,0],[10,2],[10,4],
    ]},
    // SE Asian rainforest (mainland)
    { type: 'jungle', poly: [
      [96,18],[100,16],[104,14],[106,12],[108,10],[106,8],
      [104,6],[100,8],[98,12],[96,16],[96,18],
    ]},
    // Indonesian / Borneo jungle
    { type: 'jungle', poly: [
      [108,2],[112,4],[116,4],[118,4],[116,0],[112,-2],[108,0],[108,2],
    ]},
    // Central American jungle
    { type: 'jungle', poly: [
      [-92,18],[-90,16],[-88,14],[-86,12],[-84,10],[-82,10],
      [-84,12],[-86,14],[-88,16],[-90,18],[-92,18],
    ]},
    // West African forest
    { type: 'jungle', poly: [
      [-14,6],[-10,8],[-6,8],[-2,6],[2,5],[6,5],[10,5],
      [10,4],[6,3],[2,4],[-2,4],[-6,5],[-10,6],[-14,6],
    ]},

    // ═══ MOUNTAINS ═══

    // Rocky Mountains
    { type: 'mountain', poly: [
      [-118,50],[-116,48],[-114,46],[-112,44],[-110,42],[-108,40],
      [-106,38],[-106,36],[-108,36],[-110,38],[-112,40],[-114,42],
      [-116,44],[-118,46],[-120,48],[-118,50],
    ]},
    // Andes
    { type: 'mountain', poly: [
      [-78,-2],[-76,-6],[-74,-10],[-72,-14],[-70,-18],[-70,-22],
      [-70,-28],[-70,-34],[-72,-38],[-72,-42],[-74,-42],
      [-74,-38],[-72,-34],[-72,-28],[-72,-22],[-72,-18],
      [-74,-14],[-76,-10],[-78,-6],[-80,-2],[-78,-2],
    ]},
    // Alps
    { type: 'mountain', poly: [
      [6,46],[8,47],[10,47],[12,47],[14,47],[16,48],
      [16,46],[14,46],[12,45],[10,46],[8,46],[6,46],
    ]},
    // Himalayas
    { type: 'mountain', poly: [
      [72,36],[76,34],[80,32],[84,30],[88,28],[92,28],
      [96,28],[96,30],[92,30],[88,30],[84,32],[80,34],
      [76,36],[72,36],
    ]},
    // Ural Mountains
    { type: 'mountain', poly: [
      [58,52],[60,54],[60,58],[60,62],[60,66],[58,66],
      [58,62],[58,58],[58,54],[58,52],
    ]},
    // Atlas Mountains
    { type: 'mountain', poly: [
      [-6,34],[-4,34],[-2,34],[0,34],[2,34],[4,34],
      [4,32],[2,32],[0,32],[-2,34],[-4,34],[-6,34],
    ]},
    // Caucasus
    { type: 'mountain', poly: [
      [38,42],[40,42],[42,43],[44,42],[46,42],
      [46,40],[44,40],[42,41],[40,40],[38,42],
    ]},
    // Carpathians
    { type: 'mountain', poly: [
      [18,48],[20,49],[22,48],[24,48],[26,47],[26,46],
      [24,46],[22,46],[20,47],[18,48],
    ]},
    // Japanese Alps / spine
    { type: 'mountain', poly: [
      [136,34],[138,36],[140,38],[140,40],[138,40],
      [136,38],[134,36],[136,34],
    ]},
    // East African Rift / Ethiopian Highlands
    { type: 'mountain', poly: [
      [34,14],[36,12],[38,10],[40,8],[38,6],[36,4],
      [34,2],[32,4],[34,8],[34,12],[34,14],
    ]},
    // Appalachians
    { type: 'mountain', poly: [
      [-82,38],[-80,40],[-78,42],[-76,44],[-74,42],
      [-76,40],[-78,38],[-80,36],[-82,36],[-82,38],
    ]},
    // Scandinavian Mountains
    { type: 'mountain', poly: [
      [8,60],[10,62],[12,64],[14,66],[16,68],[14,68],
      [12,66],[10,64],[8,62],[6,60],[8,60],
    ]},
    // New Zealand Southern Alps
    { type: 'mountain', poly: [
      [168,-43],[170,-44],[172,-46],[172,-44],[170,-43],[168,-43],
    ]},

    // ═══ TUNDRA ═══

    // Canadian Arctic tundra
    { type: 'tundra', poly: [
      [-130,68],[-120,66],[-110,66],[-100,68],[-90,68],[-80,66],
      [-70,64],[-65,62],[-60,60],[-58,62],[-60,64],
      [-65,66],[-70,68],[-80,70],[-90,72],[-100,72],[-110,72],
      [-120,72],[-130,72],[-130,68],
    ]},
    // Siberian tundra
    { type: 'tundra', poly: [
      [60,66],[70,66],[80,68],[90,70],[100,72],[110,72],
      [120,72],[130,72],[140,68],[150,66],[160,64],
      [155,62],[145,62],[135,64],[125,64],[115,64],
      [105,64],[95,64],[85,64],[75,64],[65,64],[60,66],
    ]},
    // Greenland interior ice
    { type: 'tundra', poly: [
      [-50,64],[-45,62],[-40,64],[-35,68],[-30,72],[-25,76],
      [-28,80],[-35,82],[-42,80],[-48,76],[-52,72],[-54,68],[-50,64],
    ]},

    // ═══ SAVANNA ═══

    // African savanna (East/South)
    { type: 'savanna', poly: [
      [28,14],[32,10],[36,6],[38,2],[38,-4],[36,-8],
      [34,-12],[30,-14],[26,-14],[22,-10],[20,-6],
      [22,-2],[24,2],[26,6],[28,10],[28,14],
    ]},
    // Brazilian cerrado
    { type: 'savanna', poly: [
      [-48,-8],[-46,-10],[-44,-14],[-44,-18],[-46,-20],[-48,-20],
      [-50,-18],[-52,-16],[-52,-12],[-50,-10],[-48,-8],
    ]},
    // Indian Deccan savanna
    { type: 'savanna', poly: [
      [74,20],[78,18],[80,16],[80,12],[78,10],[76,12],
      [74,14],[72,18],[74,20],
    ]},
    // Australian savanna (north)
    { type: 'savanna', poly: [
      [126,-14],[130,-14],[134,-14],[138,-16],[140,-18],
      [138,-18],[134,-16],[130,-16],[126,-16],[126,-14],
    ]},
  ],

  // ─── ACHIEVEMENTS ───────────────────────────────────────
  // locked: true  → grayed out with 🔒 icon
  // locked: false → unlocked, shows the icon and date
  achievements: [
    // ── Unlocked ──────────────────────────────────────────
    { icon: '🌍', name: 'Globe Trotter',     description: 'Visit 3+ continents',                            locked: false, date: 'Unlocked Summer 2025' },
    { icon: '📸', name: 'Shutterbug',        description: 'Take 3000+ travel photos',                       locked: false, date: 'Unlocked Summer 2025' },
    { icon: '✈️', name: 'Sky Rider',         description: 'Take 10+ flights',                               locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🌊', name: 'Coastal Wanderer',  description: 'Visit 4+ coastal cities in one trip',             locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🏔️', name: 'Cliffhanger',      description: 'Survive the Caminito del Rey gorge walk',         locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🗺️', name: 'Cartographer',     description: 'Visit 10+ cities around the world',              locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🤝', name: 'Social Butterfly',  description: 'Make 40+ friends while traveling',               locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🥘', name: 'Gastronaut',        description: 'Eat 200+ meals across different countries',      locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🏄', name: 'Wave Rider',        description: 'Catch your first wave',                          locked: false, date: 'Unlocked Summer 2024' },
    { icon: '🥶', name: 'Polar Plunger',     description: 'Swim in a freezing Pacific beach and survive',   locked: false, date: 'Unlocked Summer 2024' },
    { icon: '🚗', name: 'Road Warrior',      description: 'Complete a 1000+ km road trip',                  locked: false, date: 'Unlocked Summer 2024' },
    { icon: '🐋', name: 'Leviathan Spotter', description: 'Go whale watching in the wild',                  locked: false, date: 'Unlocked Summer 2024' },
    { icon: '🌅', name: 'Atlantic Dreamer',  description: 'Watch a sunset over the Atlantic Ocean',         locked: false, date: 'Unlocked Winter 2024' },
    { icon: '🕳️', name: 'Myth Explorer',    description: 'Discover the Caves of Hercules in Tangier',      locked: false, date: 'Unlocked Winter 2024' },
    { icon: '🥾', name: 'Trail Blazer',      description: 'Walk 500+ km on foot across all trips',          locked: false, date: 'Unlocked Summer 2025' },
    { icon: '🛶', name: 'Waterfall Chaser',  description: 'Kayak to a hidden waterfall',                    locked: false, date: 'Unlocked Summer 2025' },
    // ── Locked ────────────────────────────────────────────
    { icon: '🔒', name: 'Summit Seeker',     description: 'Reach Jungfraujoch, Top of Europe',              locked: true },
    { icon: '🔒', name: 'Aurora Hunter',     description: 'Witness the Northern Lights',                    locked: true },
    { icon: '🔒', name: 'Seven Seas',        description: 'Visit all 7 continents',                         locked: true },
    { icon: '🔒', name: 'La Dolce Vita',     description: 'Complete a road trip through Italy',              locked: true },
    { icon: '🔒', name: 'Cinque Terre',      description: 'Hike the full Italian coastal trail',             locked: true },
    { icon: '🔒', name: 'Sahara Nightwalker',description: 'Camp under the stars in the Sahara desert',      locked: true },
    { icon: '🔒', name: 'Polyglot',          description: 'Speak 5+ languages at conversational level',     locked: true },
    { icon: '🔒', name: 'Century Club',      description: 'Visit 100 cities across the world',              locked: true },
    { icon: '🔒', name: 'Silk Road',         description: 'Travel overland across 3+ countries in one trip',locked: true },
  ],

  // ─── SKILL TREE ──────────────────────────────────────
  // Each skill: { emoji, name, level (1-5), maxLevel, desc }
  skills: [
    { emoji: '🏄', name: 'Surfing',       level: 2, maxLevel: 5, desc: 'Halifax waves' },
    { emoji: '🥾', name: 'Hiking',        level: 4, maxLevel: 5, desc: 'Caminito del Rey' },
    { emoji: '🛶', name: 'Kayaking',      level: 1, maxLevel: 5, desc: 'Maro cliffs' },
    { emoji: '🏊', name: 'Swimming',      level: 3, maxLevel: 5, desc: 'Côte d\'Azur' },
    { emoji: '🍽️', name: 'Local Cuisine', level: 4, maxLevel: 5, desc: 'Espetos & socca' },
    { emoji: '🗣️', name: 'Languages',     level: 3, maxLevel: 5, desc: 'EN · FR · ES · Darija' },
    { emoji: '📷', name: 'Photography',   level: 3, maxLevel: 5, desc: '3,412 shots' },
    { emoji: '🚗', name: 'Road Trip',     level: 2, maxLevel: 5, desc: 'Trans-Canada' },
  ],

  // ─── MAGNET COLLECTION ──────────────────────────────────
  // Pixel-art fridge magnets from every city.
  // collected: true = visited, false = planned (Upcoming 2026)
  // quest + memory appear in the overworld's sticker fanfare and Stickerdex
  magnets: [
    // Canada
    { city: 'Montreal',    country: 'Canada',      image: 'montreal.webp',    collected: true,  region: 'CANADA',
      quest: 'The Atlantic Road',
      memory: 'First stop on every road east of home: cobbled Old Montréal, Notre-Dame\'s twin towers glowing blue, a warm sesame bagel straight from the wood-fired oven, and the Lachine Canal at dusk.' },
    { city: 'Quebec City', country: 'Canada',      image: 'quebec_city.webp', collected: true,  region: 'CANADA',
      quest: 'The Atlantic Road',
      memory: 'Day one of the seven-day road trip — five friends, one car, one playlist on repeat. Château Frontenac\'s copper roofs, cobbled lanes inside the old stone walls, and \'bonjour\' at every door.' },
    { city: 'Moncton',    country: 'Canada',       image: 'moncton.webp',     collected: true,  region: 'CANADA',
      quest: 'The Atlantic Road',
      memory: 'Aya\'s kettle was on before we parked. Next morning we walked the ocean floor around the Hopewell Rocks — then watched the Bay of Fundy\'s record tide swallow the path we\'d just walked.' },
    { city: 'Halifax',    country: 'Canada',        image: 'halifax.webp',     collected: true,  region: 'CANADA',
      quest: 'The Atlantic Road',
      memory: 'Paddled out under the red-and-white lighthouse and caught my very first wave — then went straight back out for a second session. Salt in the hair, grin for days. A new obsession: surfing.' },
    { city: 'Vancouver',  country: 'Canada',        image: 'vancouver.webp',   collected: true,  region: 'CANADA',
      quest: 'The Pacific Crossing',
      memory: 'Biked the Stanley Park seawall with mountains on one side and ocean on the other, crawled Granville Island market sample by sample with the crew, and held on tight across the swaying Capilano Suspension Bridge.' },
    { city: 'Tofino',     country: 'Canada',        image: 'tofino.webp',      collected: true,  region: 'CANADA',
      quest: 'The Pacific Crossing',
      memory: 'Cox Bay with the whole crew: surfing until our arms gave out, a crackling beach bonfire under more stars than Ottawa has ever seen, and a freezing Pacific plunge — no wetsuits allowed. Teeth still chattering.' },
    { city: 'Nanaimo',    country: 'Canada',        image: 'nanaimo.webp',     collected: true,  region: 'CANADA',
      quest: 'The Pacific Crossing',
      memory: 'Ferry spray, island air, and a very serious Nanaimo bar tasting trail — every bakery rated out of ten, notes compared, arguments had. The winner is still disputed.' },
    // Europe — visited
    { city: 'Amsterdam',  country: 'Netherlands',   image: 'amsterdam.webp',   collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Jet-lagged and happy, wandering the Jordaan canals as bicycle bells rang from every direction. A warm stroopwafel in hand — the opening chapter of a nine-day arc down to Andalusia.' },
    { city: 'Nice',       country: 'France',        image: 'nice.webp',        collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Castle Hill at sunset with the whole Baie des Anges turning pink, socca in the old town, and the Sentier Littoral to Paloma Beach — snorkeling coves so clear the fish looked like they were floating in air.' },
    { city: 'Cannes',     country: 'France',        image: 'cannes.webp',      collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Strolled La Croisette past the Palais steps (no red carpet for me — yet), then cooled off in turquoise Riviera water under palm-lined promenades.' },
    { city: 'Monaco',     country: 'Monaco',        image: 'monaco.webp',      collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'A harbour stacked with impossible yachts, then the coastal trail from Monaco to Plage de la Mala — a hidden cove at the bottom of the cliffs and one of the best swims of the trip.' },
    { city: 'Barcelona',  country: 'Spain',         image: 'barcelona.webp',   collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Picnic at the Bunkers del Carmel as golden hour lit up the whole city, Sagrada Família\'s spires below — then cliffside coves on the Camí de Ronda and paella from a pan the size of a table.' },
    { city: 'Málaga',     country: 'Spain',         image: 'malaga.webp',      collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Walked the vertigo-inducing Caminito del Rey — wooden planks bolted to a gorge wall, 100 m of air below — then refuelled on sardine espetos charred over olive wood right on the beach.' },
    { city: 'Nerja',      country: 'Spain',         image: 'nerja.webp',       collected: true,  region: 'EUROPE',
      quest: 'The Mediterranean Arc',
      memory: 'Kayaked along the cliffs until the Maro waterfall appeared, pouring straight into the Mediterranean. Afterwards: Frigiliana\'s white lanes, blue doors and bougainvillea everywhere.' },
    // Africa — visited
    { city: 'Larache',    country: 'Morocco',       image: 'larache.webp',     collected: true,  region: 'AFRICA',
      quest: 'Atlantic Coast Memories',
      memory: 'Fresh fish grilled at the port, a slow walk along the old medina walls, sweet nana mint tea poured from a great height, and Atlantic sunsets that paint the whole sky. Time moves differently here.' },
    // Europe — planned (Grand Continental 2026)
    { city: 'Paris',      country: 'France',        image: 'paris.webp',       collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: croissants for breakfast, a chess game at a tiny café table, and the steps of Sacré-Cœur at sunset — the opening act of the Grand Continental.',
      memory2027: 'Rebooked for Summer 2027: croissants for breakfast, a chess game at a tiny café table, and the steps of Sacré-Cœur at sunset — climbed one stair at a time on a rebuilt Achilles. The opening act, one year later and even sweeter.' },
    { city: 'Milan',      country: 'Italy',         image: 'milan.webp',       collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: climb the Duomo\'s rooftop and wander a forest of white marble spires high above the piazza.',
      memory2027: 'Rebooked for Summer 2027: climb the Duomo\'s rooftop and wander a forest of white marble spires high above the piazza — every step a thank-you to physio.' },
    { city: 'Lake Como',  country: 'Italy',         image: 'lake_como.webp',   collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: a slow ferry across Lake Como, villa-hopping between pastel towns tucked under the Alps.',
      memory2027: 'Rebooked for Summer 2027: a slow ferry across Lake Como, villa-hopping between pastel towns tucked under the Alps. The perfect low-impact day for a comeback ankle.' },
    { city: 'La Spezia',  country: 'Italy',         image: 'la_spezia.webp',   collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: hike the Cinque Terre coastal trail from La Spezia, five cliff villages and a swim at every one.',
      memory2027: 'Rebooked for Summer 2027: hike the Cinque Terre coastal trail from La Spezia, five cliff villages and a swim at every one — the tendon\'s final exam.' },
    { city: 'Interlaken', country: 'Switzerland',   image: 'interlaken.webp',  collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: ride up to Jungfraujoch — the Top of Europe — with snow in July and glaciers in every direction.',
      memory2027: 'Rebooked for Summer 2027: ride up to Jungfraujoch — the Top of Europe — with snow in July and glaciers in every direction. A year late, and standing taller for it.' },
    { city: 'Lucerne',    country: 'Switzerland',   image: 'lucerne.webp',     collected: false, region: 'EUROPE',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: cross the old wooden Chapel Bridge, board a lake steamer, and breathe that crisp alpine air.',
      memory2027: 'Rebooked for Summer 2027: cross the old wooden Chapel Bridge, board a lake steamer, and breathe that crisp alpine air — no boot, no rush.' },
    // Africa — planned
    { city: 'Rabat',      country: 'Morocco',       image: 'rabat.webp',       collected: false, region: 'AFRICA',
      quest: 'The Grand Continental',
      memory: 'Planned for Summer 2026: the Grand Continental\'s final chapter — Hassan Tower\'s unfinished minaret, the blue lanes of the Kasbah of the Udayas, and the Atlantic crashing below.',
      memory2027: 'Rebooked for Summer 2027: the Grand Continental\'s final chapter — Hassan Tower\'s unfinished minaret, the blue lanes of the Kasbah of the Udayas, and the Atlantic crashing below. Some stories are worth finishing late.' },
  ],

  // ─── OVERWORLD SIDE QUESTS ──────────────────────────────
  // Playable in the /travels overworld. Each step id is advanced by
  // the matching NPC `flag`, building `action`, photo spot, or a
  // progress check (continents / discoveries / encounters).
  sideQuests: [
    {
      id: 'ottawa_launch',
      name: 'Ottawa Launchpad',
      region: 'CANADA',
      giver: 'PROF. ATLAS',
      summary: 'Before setting off across the world, check your home desk, stop by the uOttawa Graph Lab, and grab your first city sticker.',
      xp: 90,
      titleReward: 'Homeward Bound',
      steps: [
        { id: 'check_house',   label: 'Check the 47-item packing list at Youssef\'s house' },
        { id: 'visit_uottawa', label: 'Visit the uOttawa Graph Lab' },
        { id: 'first_sticker', label: 'Collect your first city sticker' },
      ],
    },
    {
      id: 'pacific_crew',
      name: 'Pacific Crew Memories',
      region: 'CANADA',
      giver: 'SURFER',
      summary: 'Relive the coast-to-coast summer with the crew: rate a Nanaimo bar, survive the wetsuit-free Tofino plunge, and spot Victoria\'s orcas.',
      xp: 120,
      titleReward: 'Polar Plunger',
      steps: [
        { id: 'rate_nanaimo',  label: 'Taste & rate a Nanaimo bar at the bakery' },
        { id: 'tofino_plunge', label: 'Brave the freezing Pacific plunge at Tofino' },
        { id: 'spot_orcas',    label: 'Talk to the Harbour Captain & spot Victoria\'s orcas' },
      ],
    },
    {
      id: 'maritime_road',
      name: 'Five Friends, One Car',
      region: 'CANADA',
      giver: 'AYA',
      summary: 'Follow the Atlantic road trip east: visit Aya in Moncton, see the Hopewell Rocks, check the Halifax surf, and cross the Atlantic.',
      xp: 130,
      titleReward: 'Wave Rider',
      steps: [
        { id: 'visit_aya',      label: 'Catch up with Aya in Moncton' },
        { id: 'see_hopewell',   label: 'Visit Hopewell Rocks in the Bay of Fundy' },
        { id: 'halifax_surf',   label: 'Inspect the Halifax surf & lighthouse' },
        { id: 'cross_atlantic', label: 'Reach Europe across the Atlantic' },
      ],
    },
    {
      id: 'a7iii_roll',
      name: 'Sony A7III Postcard Roll',
      region: 'WORLD',
      giver: 'YOUSSEF',
      summary: 'Use the camera at 6 viewpoints around the world and fill the postcard album.',
      xp: 180,
      titleReward: 'A7III Shutterbug',
      steps: [
        { id: 'photo_ottawa',  label: 'Snap Parliament Hill in Ottawa' },
        { id: 'photo_tofino',  label: 'Snap the Cox Bay bonfire in Tofino' },
        { id: 'photo_paris',   label: 'Snap the Eiffel Tower in Paris' },
        { id: 'photo_nerja',   label: 'Snap the Maro Waterfall in Nerja' },
        { id: 'photo_tangier', label: 'Snap the Caves of Hercules in Tangier' },
        { id: 'photo_rabat',   label: 'Snap Hassan Tower in Rabat' },
      ],
    },
    {
      id: 'mint_tea_trail',
      name: 'The Mint Tea Trail',
      region: 'AFRICA',
      giver: 'OLD FRIEND',
      summary: 'From Andalusian sardine espetos across the Strait of Gibraltar to Larache mint tea and Rabat\'s kasbah.',
      xp: 140,
      titleReward: 'Atay Connoisseur',
      steps: [
        { id: 'malaga_chef',   label: 'Sample sardine espetos with the Málaga Chef' },
        { id: 'hercules_cave', label: 'Inspect the Caves of Hercules in Tangier' },
        { id: 'larache_tea',   label: 'Pour fresh Mint Tea at Larache\'s Tea Stall' },
        { id: 'rabat_story',   label: 'Meet the Storyteller by Hassan Tower in Rabat' },
      ],
    },
    {
      id: 'proper_triangulation',
      name: 'Proper Triangulation',
      region: 'WORLD',
      giver: 'LAB MATE',
      summary: 'Prove Youssef\'s travel graph is connected: visit all 3 continents, discover 18+ towns & regions, and log 5 wildlife sightings.',
      xp: 160,
      titleReward: 'Graph Theorist',
      steps: [
        { id: 'three_continents', label: 'Set foot in Canada, Europe, and Morocco' },
        { id: 'discover_18',      label: 'Discover 18 towns & regions' },
        { id: 'sightings_5',      label: 'Log 5 wild encounters in the Field Guide' },
      ],
    },
    // Story quest: hidden until RIVAL FATE's duel (state.injuryStage !== 'none').
    // rehab_rest → Youssef's House · rehab_physio → Ottawa Ortho Clinic ·
    // rebook_2027 → Ottawa Air Terminal (world buildings' `comeback` field).
    {
      id: 'the_comeback',
      name: 'The Comeback (2026 → 2027)',
      region: 'CANADA',
      giver: 'DR. SAMI',
      story: true,
      hiddenUntilInjured: true,
      summary: 'An Achilles tear and surgery forced you to cancel Summer 2026. Rest at home, clear physio at Ottawa Ortho Clinic, and rebook The Grand Continental for 2027.',
      xp: 200,
      titleReward: 'Achilles Reborn',
      steps: [
        { id: 'rehab_rest',   label: 'Rest & ice at Youssef\'s House in Ottawa' },
        { id: 'rehab_physio', label: 'Clear physio & lose the boot at Ottawa Ortho Clinic' },
        { id: 'rebook_2027',  label: 'Rebook The Grand Continental for 2027 at Ottawa Air Terminal' },
      ],
    },
  ],

  // ─── WILDLIFE FIELD GUIDE ───────────────────────────────
  // Tall-grass encounters, keyed by the overworld region name.
  // intro: the one-line sighting · photoLine / snackLine /
  // waveLine: what happens when YOUSSEF photographs, feeds or waves.
  wildlife: [
    // PACIFIC COAST
    { id: 'raccoon', region: 'PACIFIC COAST', emoji: '🦝', name: 'RACCOON',
      intro: 'Two small hands are already inside your backpack\'s front pocket. Expert work.',
      photoLine: 'Click. Caught mid-heist, mask and all.',
      acceptsSnack: true,
      snackLine: 'It accepted one trail-mix almond… then took the whole bag.',
      waveLine: 'It waved back. Or it was still holding your zip.' },
    { id: 'banana_slug', region: 'PACIFIC COAST', emoji: '🐌', name: 'BANANA SLUG',
      intro: 'Something bright yellow is crossing the trail. Started yesterday, probably.',
      photoLine: 'Perfect focus — it hasn\'t moved in four minutes.',
      acceptsSnack: false,
      snackLine: 'It ignored your snack. It will get back to you next week.',
      feisty: 'You stepped in the slime trail and sat down hard in the ferns.',
      waveLine: 'You waved. It slowly raised one eyestalk. Respect.' },
    { id: 'bald_eagle', region: 'PACIFIC COAST', emoji: '🦅', name: 'BALD EAGLE',
      intro: 'A shadow slides over the cedar canopy, then the bird that owns it.',
      photoLine: 'The A7III caught it mid-dive. Wallpaper material.',
      acceptsSnack: false,
      snackLine: 'It prefers salmon. Your granola bar was politely declined.',
      waveLine: 'It let out a cry that echoed off the mountains.' },
    { id: 'sea_otter', region: 'PACIFIC COAST', emoji: '🦦', name: 'SEA OTTER',
      intro: 'Floating on its back in the kelp, cracking a clam on its own chest.',
      photoLine: 'Click. Holding paws with a friend so neither drifts off.',
      acceptsSnack: false,
      snackLine: 'It already has a clam, thanks. Wild otters don\'t need your snacks.',
      waveLine: 'It waved a tiny paw, then spun in the kelp.' },
    // ROCKY MOUNTAINS
    { id: 'mountain_goat', region: 'ROCKY MOUNTAINS', emoji: '🐐', name: 'MOUNTAIN GOAT',
      intro: 'A white shape on a ledge nothing should be able to stand on.',
      photoLine: 'Click. It is standing on what is, technically, a wall.',
      acceptsSnack: false,
      snackLine: 'It sniffed your snack and went back to licking salt off the rocks. Wild goats stay wild.',
      waveLine: 'It stared. Unbothered. Elevation: very.' },
    { id: 'elk', region: 'ROCKY MOUNTAINS', emoji: '🦌', name: 'ELK',
      intro: 'A bugle rolls down the valley. Somewhere in the trees, six hundred pounds of antler.',
      photoLine: 'Antlers against the peaks. Background, foreground, done.',
      acceptsSnack: false,
      snackLine: 'Parks Canada says no snacks. You respect the rules.',
      waveLine: 'It bugled back. The whole pass heard it.' },
    { id: 'pika', region: 'ROCKY MOUNTAINS', emoji: '🐭', name: 'PIKA',
      intro: 'A squeak from the rock pile. Something the size of a fist, holding flowers.',
      photoLine: 'Click. A small potato holding a bouquet.',
      acceptsSnack: true,
      snackLine: 'It filed one crumb in its hay pile for winter. Very organised.',
      waveLine: 'EEP! It vanished between the rocks.' },
    // EASTERN CANADA
    { id: 'canada_goose', region: 'EASTERN CANADA', emoji: '🪿', name: 'CANADA GOOSE',
      intro: 'A Canada goose steps onto the path, lowers its neck, and dares you to cross.',
      photoLine: 'Click. It held eye contact for the whole exposure.',
      acceptsSnack: false,
      snackLine: 'Bad idea. It hissed at your snack — and brought friends.',
      feisty: 'It hissed and nipped your ankle! Classic Canada Goose.',
      waveLine: 'It honked once. You take the long way round.' },
    { id: 'beaver', region: 'EASTERN CANADA', emoji: '🦫', name: 'BEAVER',
      intro: 'Fresh-chewed stumps along the bank, and their engineer, still at work.',
      photoLine: 'A fellow engineer. Better load paths than most bridges.',
      acceptsSnack: false,
      snackLine: 'Bark and branches only. It took your pencil for the dam instead.',
      waveLine: 'It slapped its tail on the water. Very official.' },
    { id: 'chipmunk', region: 'EASTERN CANADA', emoji: '🐿️', name: 'CHIPMUNK',
      intro: 'An almond from your trail mix is gone. So is the chipmunk. No, there it is.',
      photoLine: 'Click. Cheeks at full capacity.',
      acceptsSnack: true,
      snackLine: 'It stuffed in three more almonds. Cheek capacity: unknown.',
      waveLine: 'It chittered and zipped up a maple tree.' },
    { id: 'poutine', region: 'EASTERN CANADA', emoji: '🍟', name: 'POUTINE',
      intro: 'A fresh styrofoam box of squeaky curds and hot gravy blocks the sidewalk.',
      photoLine: 'Curds, gravy, steam. Eat it before the photo goes soggy.',
      acceptsSnack: true,
      snackLine: 'You traded a snack for a fork. The curds squeaked. No regrets.',
      waveLine: 'Steam rose from the gravy in greeting.' },
    // THE MARITIMES
    { id: 'puffin', region: 'THE MARITIMES', emoji: '🐦', name: 'ATLANTIC PUFFIN',
      intro: 'Orange feet, a striped beak, and six small fish held crosswise like a moustache.',
      photoLine: 'Click. That beak was made for the A7III.',
      acceptsSnack: false,
      snackLine: 'It has plenty of capelin, thanks.',
      waveLine: 'It flapped furiously and flew off like a wind-up toy.' },
    { id: 'lobster', region: 'THE MARITIMES', emoji: '🦞', name: 'LOBSTER',
      intro: 'Two claws rise out of a Fundy tide pool, open, and stay open.',
      photoLine: 'Click. The tide left it behind. It is not happy about it.',
      acceptsSnack: false,
      snackLine: 'You carried it back to the water instead. Good karma.',
      feisty: 'It pinched your finger on the way back to the tide pool!',
      waveLine: 'It waved a claw. Menacingly.' },
    { id: 'harbour_seal', region: 'THE MARITIMES', emoji: '🦭', name: 'HARBOUR SEAL',
      intro: 'A round grey head surfaces beside the break and watches your pop-up.',
      photoLine: 'Click. Big wet eyes, judging your pop-up.',
      acceptsSnack: false,
      snackLine: 'It would prefer herring. Wild seals catch their own.',
      waveLine: 'It rolled over and floated, belly to the sky.' },
    // ATLANTIC CROSSING
    { id: 'dolphin', region: 'ATLANTIC CROSSING', emoji: '🐬', name: 'DOLPHIN',
      intro: 'A dorsal fin, then another, cutting along the swell beside the boardwalk.',
      photoLine: 'Click. Mid-air, sharp to the fin. Best frame of the crossing.',
      acceptsSnack: false,
      snackLine: 'It chirped and chased a school of fish instead.',
      waveLine: 'Three more fins came up beside it. The whole pod.' },
    { id: 'sea_turtle', region: 'ATLANTIC CROSSING', emoji: '🐢', name: 'SEA TURTLE',
      intro: 'A shell the size of a café table drifts under the pier, in no hurry.',
      photoLine: 'Click. A hundred years old, maybe, and not one bad angle.',
      acceptsSnack: false,
      snackLine: 'Jellyfish only, please. It cruised on.',
      waveLine: 'It blinked slowly. Very wise.' },
    { id: 'gannet', region: 'ATLANTIC CROSSING', emoji: '🐦', name: 'NORTHERN GANNET',
      intro: 'A white bird folds its wings and drops into the sea like a thrown dart.',
      photoLine: 'Click. Wings folded, 1/4000 of a second. Got it.',
      acceptsSnack: false,
      snackLine: 'It caught its own mackerel, thank you very much.',
      waveLine: 'It wheeled overhead and called across the open sea.' },
    // WESTERN EUROPE
    { id: 'canal_heron', region: 'WESTERN EUROPE', emoji: '🪶', name: 'CANAL HERON',
      intro: 'A grey heron on a houseboat roof, as still as the canal under it.',
      photoLine: 'Click. Gabled houses upside down in the water behind it.',
      acceptsSnack: false,
      snackLine: 'It eyes the fishmonger\'s herring stall instead.',
      waveLine: 'It didn\'t move a single feather. Professional.' },
    { id: 'bike_bell', region: 'WESTERN EUROPE', emoji: '🚲', name: 'BICYCLE BELL',
      intro: 'Ring-ring. You are standing in the bike lane. You have been for a while.',
      photoLine: 'Click. A blur of omafietsen and one very annoyed rider.',
      acceptsSnack: true,
      snackLine: 'The cyclist snagged your stroopwafel and kept pedalling.',
      waveLine: 'You waved. They rang again. You are standing in the bike lane.' },
    { id: 'paris_pigeon', region: 'WESTERN EUROPE', emoji: '🕊️', name: 'PARIS PIGEON',
      intro: 'A pigeon walks down the boulevard like it pays rent on it.',
      photoLine: 'Click. Eiffel Tower in the background, pigeon in focus.',
      acceptsSnack: true,
      snackLine: 'It took your croissant crumbs with an air of disdain.',
      waveLine: 'It cooed. In French, probably.' },
    // SWISS ALPS
    { id: 'marmot', region: 'SWISS ALPS', emoji: '🐹', name: 'MARMOT',
      intro: 'A sharp whistle off a sun-warmed rock. The alarm has been raised. About you.',
      photoLine: 'Click. A fluffy loaf of bread against a glacier.',
      acceptsSnack: false,
      snackLine: 'You don\'t feed wildlife at altitude. It whistles anyway, offended.',
      waveLine: 'It whistled to its family. Five more marmots popped up.' },
    { id: 'alpine_cow', region: 'SWISS ALPS', emoji: '🐄', name: 'BELL COW',
      intro: 'A bell the size of a lunchbox comes round the bend, with a cow attached.',
      photoLine: 'Click. Snow, pasture, cow. The postcard writes itself.',
      acceptsSnack: false,
      snackLine: 'It prefers alpine clover. Fair.',
      waveLine: 'It nodded. The bell answered for it. Dong.' },
    { id: 'ibex', region: 'SWISS ALPS', emoji: '🐐', name: 'ALPINE IBEX',
      intro: 'Curved horns on a cliff edge, above a drop you\'d rather not measure.',
      photoLine: 'Click. Horns against the Jungfrau, sharp as a pencil sketch.',
      acceptsSnack: false,
      snackLine: 'It\'s busy licking minerals off the rock face.',
      waveLine: 'It looked down at you. From very, very high up.' },
    // MEDITERRANEAN
    { id: 'gecko', region: 'MEDITERRANEAN', emoji: '🦎', name: 'GECKO',
      intro: 'On the whitewashed wall, a gecko holds perfectly still and assumes you can\'t see it.',
      photoLine: 'Click. Blue door, white wall, one small lizard. Frigiliana.',
      acceptsSnack: true,
      snackLine: 'It licked one crumb, then did a push-up about it.',
      waveLine: 'It did three little push-ups at you.' },
    { id: 'octopus', region: 'MEDITERRANEAN', emoji: '🐙', name: 'COVE OCTOPUS',
      intro: 'One eye watches you from a crack in the cove rock. Then two arms. Then all of it.',
      photoLine: 'Click. It changed colour three times during the exposure.',
      acceptsSnack: false,
      snackLine: 'It took your snorkel instead. You negotiate. You lose.',
      waveLine: 'It waved with all eight arms. Show-off.' },
    { id: 'cicada', region: 'MEDITERRANEAN', emoji: '🦗', name: 'CICADA CHORUS',
      intro: 'Noon. The olive trees switch on like a power line.',
      photoLine: 'You photographed an olive tree. It is very loud.',
      acceptsSnack: false,
      snackLine: 'They sing louder. That\'s summer in the south.',
      feisty: 'Noon sun and cicada noise. Your head spins. Find shade.',
      waveLine: 'They paused for one second. Then resumed at full volume.' },
    // MOROCCO
    { id: 'stray_cat', region: 'MOROCCO', emoji: '🐈', name: 'MEDINA CAT',
      intro: 'A medina cat sits square in the alley and waits for its scratch.',
      photoLine: 'Click. Blue doorway, late light, judgmental cat.',
      acceptsSnack: true,
      snackLine: 'It accepted a sardine from the port. You\'re on its list now.',
      waveLine: 'It slow-blinked. The highest honour.' },
    { id: 'white_stork', region: 'MOROCCO', emoji: '🪺', name: 'WHITE STORK',
      intro: 'Beak-clattering from a nest on the kasbah wall, loud as a typewriter.',
      photoLine: 'Click. Nest, minaret and sunset, all in one frame.',
      acceptsSnack: false,
      snackLine: 'It prefers frogs from the Loukkos river.',
      waveLine: 'Clack-clack-clack! It clattered back.' },
    { id: 'camel', region: 'MOROCCO', emoji: '🐪', name: 'CAMEL',
      intro: 'A camel turns its head and looks at you, slowly and without approval.',
      photoLine: 'Click. Still unimpressed. Possibly more so.',
      acceptsSnack: false,
      snackLine: 'It sniffed your snack and went back to chewing. Camels don\'t take treats from strangers.',
      waveLine: 'It chewed slowly. That\'s camel for hello.' },
  ],

  // ─── REAL-WORLD FLY COORDINATES ─────────────────────────
  // [longitude, latitude] of every overworld fly point (world.flyPoints ids),
  // so the World Map / Fly tab can pin each town at its true location and
  // compute real great-circle (Haversine) flight distances in km.
  flyGeo: {
    ottawa:      [-75.70, 45.42],
    vancouver:   [-123.12, 49.28],
    nanaimo:     [-123.94, 49.17],
    tofino:      [-125.91, 49.15],
    victoria:    [-123.37, 48.43],
    toronto:     [-79.38, 43.65],
    montreal:    [-73.57, 45.50],
    quebec_city: [-71.21, 46.81],
    moncton:     [-64.78, 46.09],
    halifax:     [-63.57, 44.65],
    port:        [-9.14, 38.72],   // Atlantic Port — Lisbon, Iberia's Atlantic coast
    paris:       [2.35, 48.86],
    amsterdam:   [4.90, 52.37],
    interlaken:  [7.86, 46.69],
    lucerne:     [8.31, 47.05],
    lake_como:   [9.26, 45.99],    // Bellagio, at the fork of the lake
    milan:       [9.19, 45.46],
    la_spezia:   [9.82, 44.10],
    cannes:      [7.02, 43.55],
    nice:        [7.26, 43.70],
    monaco:      [7.42, 43.74],
    barcelona:   [2.17, 41.39],
    malaga:      [-4.42, 36.72],
    nerja:       [-3.88, 36.75],
    tangier:     [-5.81, 35.76],
    larache:     [-6.16, 35.19],
    rabat:       [-6.84, 34.02],
  },

  // ─── MAIN CAMPAIGN: THE 4 ACTS ──────────────────────────
  // Acts I–III can be cleared in any order (the order shapes your style —
  // see orderSynergies / firstArcPassives). Act IV unlocks once all three
  // are cleared. `stickers` together cover all 22 magnets exactly once.
  arcs: [
    {
      id: 'pacific', num: 'I', name: 'The Pacific Crossing', short: 'Pacific', region: 'CANADA',
      color: '#4cb8e4', badge: '🌊 Pacific Badge',
      summary: 'Head west over the Rockies to Vancouver, Nanaimo, Victoria, and Tofino — defeat the Tide Warden at Cox Bay.',
      stickers: ['vancouver', 'nanaimo', 'tofino'],
      bossId: 'tide_warden', startFly: 'vancouver', rewardMove: 'cox_bay_swell',
    },
    {
      id: 'atlantic', num: 'II', name: 'The Atlantic Road', short: 'Atlantic', region: 'CANADA',
      color: '#4a7ad8', badge: '🧭 Atlantic Badge',
      summary: 'Road-trip east through Montréal, Québec City, Moncton & Hopewell Rocks to Halifax — defeat the Gale Captain.',
      stickers: ['montreal', 'quebec_city', 'moncton', 'halifax'],
      bossId: 'gale_captain', startFly: 'montreal', rewardMove: 'fundy_tidebreak',
    },
    {
      id: 'med', num: 'III', name: 'Mediterranean & Morocco', short: 'Med & Morocco', region: 'EUROPE',
      color: '#e0883a', badge: '🌅 Med-Atlas Badge',
      summary: 'Cross the Atlantic to Amsterdam, the French Riviera, Barcelona, Málaga, Nerja, and Larache — defeat the Gorge Guardian & Atlas Mirage.',
      stickers: ['amsterdam', 'nice', 'cannes', 'monaco', 'barcelona', 'malaga', 'nerja', 'larache'],
      midBossId: 'gorge_guardian', bossId: 'atlas_mirage', startFly: 'amsterdam', rewardMove: 'caminito_strike',
    },
    {
      id: 'grand', num: 'IV', name: 'The Grand Continental', short: 'Grand Continental', region: 'WORLD',
      color: '#f2c23e', badge: '🏆 Continental Crown', lockedUntilAllThree: true,
      summary: 'Clear all 3 travel arcs in any order to unlock your 2026 Grand Continental boarding clearance across Paris, Italy, Switzerland, and Rabat…',
      stickers: ['paris', 'milan', 'lake_como', 'la_spezia', 'interlaken', 'lucerne', 'rabat'],
      startFly: 'paris',
    },
  ],

  // Signature moves earned by beating each arc's boss (arcs[].rewardMove).
  // Same shape duel.js battle() accepts: label · type · power · heal · hits ·
  // crit (0–1 chance) · effect ('dazzle' | 'boost' | 'pierce' | 'guard').
  arcMoves: {
    cox_bay_swell: {
      id: 'cox_bay_swell', label: 'COX BAY SWELL', type: 'WAVE', power: 30, effect: 'dazzle',
      desc: 'A freezing Pacific set rolls in — big hit + dazzles the foe!',
      line: 'A wall of ice-cold Cox Bay surf crashes down!',
    },
    fundy_tidebreak: {
      id: 'fundy_tidebreak', label: 'FUNDY TIDEBREAK', type: 'WAVE', power: 18, hits: 2,
      desc: 'The highest tides on Earth surge in and out — strikes twice!',
      line: 'The Bay of Fundy rushes in… and rushes in again!',
    },
    caminito_strike: {
      id: 'caminito_strike', label: 'CAMINITO STRIKE', type: 'GRIT', power: 34, effect: 'pierce',
      desc: '100 m up a gorge wall, zero fear — pierces any guard!',
      line: 'Fearless footwork straight off the Caminito del Rey!',
    },
  },

  // ─── DUEL TRAINERS ──────────────────────────────────────
  // Battle specs for the 6 visible trainers in the overworld (world.duelists
  // shares the ids). Tuned for a level ~8–16 YOUSSEF with ~100 HP and moves
  // in the 20–36 power range: a focused battle lasts 3–5 turns, foes hit for
  // roughly 12–26, and every trainer has one "tell" move (guard / dazzle /
  // heal) so there's something to play around. `label` is what duel.js
  // shows; `name` mirrors it for older readers.
  duelists: {
    tide_warden: {
      id: 'tide_warden', name: 'TIDE WARDEN', title: 'COX BAY SWELL', arc: 'pacific', role: 'boss',
      type: 'WAVE',
      level: 12, maxHp: 110, xp: 220, badge: '🌊 Pacific Badge', perk: 'Unlocks COX BAY SWELL',
      intro: 'The Tide Warden plants a longboard in the sand. "Cox Bay in July is still ten degrees. Paddle out."',
      victoryLine: 'The Tide Warden shakes off the spray. "Not bad, grom. You read that set like a local."',
      defeatLine: 'Wiped out by the swell! Warm up by the bonfire and paddle back out.',
      rematchLine: '"Back for another set? The swell is always bigger the second time."',
      moves: [
        { id: 'cold_plunge', label: 'COLD PLUNGE', name: 'COLD PLUNGE', type: 'WAVE', power: 18, line: 'An ice-cold wave knocks the wind out of you!' },
        { id: 'rip_current', label: 'RIP CURRENT', name: 'RIP CURRENT', type: 'WAVE', power: 12, effect: 'dazzle', line: 'The current drags you sideways — you can\'t see the shore!' },
        { id: 'sea_foam', label: 'SEA-FOAM WALL', name: 'SEA-FOAM WALL', type: 'WAVE', power: 0, effect: 'guard', line: 'The Tide Warden ducks behind a wall of whitewater!' },
        { id: 'surf_slam', label: 'SURF SLAM', name: 'SURF SLAM', type: 'WAVE', power: 24, line: 'A full-speed longboard carve slams into you!' },
      ],
    },
    gale_captain: {
      id: 'gale_captain', name: 'GALE CAPTAIN', title: 'FUNDY SQUALL', arc: 'atlantic', role: 'boss',
      type: 'WAVE',
      level: 14, maxHp: 120, xp: 240, badge: '🧭 Atlantic Badge', perk: 'Unlocks FUNDY TIDEBREAK',
      intro: 'The Gale Captain turns up her collar. "Fog like chowder and a tide with opinions. Still want my Atlantic?"',
      victoryLine: '"Ha! Sea legs after all." The Gale Captain salutes. "Fair winds, sailor. You earned that."',
      defeatLine: 'Blown back to the pier! Dry off at the Harbour Terminal and try again.',
      rematchLine: '"The noon gun\'s loaded and the fog\'s rolling in. Again?"',
      moves: [
        { id: 'fundy_squall', label: 'FUNDY SQUALL', name: 'FUNDY SQUALL', type: 'WAVE', power: 20, line: 'A howling squall sweeps in off the Bay of Fundy!' },
        { id: 'noon_gun', label: 'NOON GUN', name: 'NOON GUN', type: 'GRIT', power: 26, line: 'BOOM! The Citadel\'s noon gun rattles your bones!' },
        { id: 'foghorn', label: 'FOGHORN', name: 'FOGHORN', type: 'GEAR', power: 10, effect: 'dazzle', line: 'A deafening foghorn — and a wall of fog rolls in!' },
        { id: 'batten_down', label: 'BATTEN DOWN', name: 'BATTEN DOWN', type: 'WAVE', power: 0, effect: 'guard', line: 'The Gale Captain battens down the hatches!' },
      ],
    },
    gorge_guardian: {
      id: 'gorge_guardian', name: 'GORGE GUARDIAN', title: 'CAMINITO DEL REY', arc: 'med', role: 'midboss',
      type: 'GRIT',
      level: 13, maxHp: 100, xp: 180, perk: 'Opens the road to the Atlas Mirage',
      intro: 'The Gorge Guardian clips into the cable. "A hundred metres of nothing under these planks. Still keen?"',
      victoryLine: '"Not even a wobble." The Gorge Guardian unclips. "Go on. The Strait of Gibraltar is waiting."',
      defeatLine: 'Vertigo wins this round. Catch your breath with an espeto on the beach.',
      rematchLine: '"The gorge doesn\'t get any shallower. Ready?"',
      moves: [
        { id: 'plank_walk', label: 'PLANK WALK', name: 'PLANK WALK', type: 'GRIT', power: 16, line: 'The planks creak and sway under your feet!' },
        { id: 'vertigo', label: 'VERTIGO', name: 'VERTIGO', type: 'GRIT', power: 8, effect: 'dazzle', line: 'You glance down. Big mistake. The world spins!' },
        { id: 'canyon_echo', label: 'CANYON ECHO', name: 'CANYON ECHO', type: 'GRIT', power: 9, hits: 2, line: 'The shout bounces off both gorge walls!' },
        { id: 'gorge_gust', label: 'GORGE GUST', name: 'GORGE GUST', type: 'SPEED', power: 20, line: 'A gust funnels up the gorge at full force!' },
      ],
    },
    atlas_mirage: {
      id: 'atlas_mirage', name: 'ATLAS MIRAGE', title: 'STRAIT OF GIBRALTAR', arc: 'med', role: 'boss',
      type: 'MIXED',
      level: 16, maxHp: 130, xp: 280, badge: '🌅 Med-Atlas Badge', perk: 'Unlocks CAMINITO STRIKE',
      intro: 'A figure in indigo and saffron steps out of the heat. "Two continents, fourteen kilometres of sea. Which shore is real?"',
      victoryLine: 'The mirage settles into an old friend\'s smile. "Marhba. You see it now. Both shores are real."',
      defeatLine: 'Lost in the shimmer! Sit down for a mint tea and let the heat pass.',
      rematchLine: '"The sun is lower now. The mirage is stronger. Shall we?"',
      moves: [
        { id: 'sirocco', label: 'SIROCCO', name: 'SIROCCO', type: 'GRIT', power: 20, line: 'A hot desert wind blasts sand everywhere!' },
        { id: 'mirage_veil', label: 'MIRAGE VEIL', name: 'MIRAGE VEIL', type: 'DELAY', power: 10, effect: 'dazzle', line: 'The air ripples — which one is the real Atlas Mirage?' },
        { id: 'strait_current', label: 'STRAIT CURRENT', name: 'STRAIT CURRENT', type: 'WAVE', power: 24, line: 'Atlantic meets Mediterranean in one crushing current!' },
        { id: 'atay_pour', label: 'ATAY POUR', name: 'ATAY POUR', type: 'SOUL', power: 0, heal: 18, line: 'The Atlas Mirage pours mint tea from a great height, and sips.' },
      ],
    },
    tower_ace: {
      id: 'tower_ace', name: 'TOWER ACE', title: 'SKYLINE RIVAL', arc: 'pacific', role: 'rival',
      type: 'SPEED',
      level: 10, maxHp: 90, xp: 140,
      intro: 'Tower Ace flips up a crimson visor. "356 metres, hands-free, leaning back. Twice. Your turn."',
      victoryLine: '"Okay, okay. You\'ve got a head for heights." Ace grins. "See you at the top of the next skyline."',
      defeatLine: 'Tower Ace laps you on the EdgeWalk! Grab a snack at Kensington and run it back.',
      rematchLine: '"Rematch? I\'ve been training on the stairs. All 1,776 of them."',
      moves: [
        { id: 'edgewalk', label: 'EDGEWALK', name: 'EDGEWALK', type: 'SPEED', power: 16, line: 'Tower Ace leans out over the edge and lunges!' },
        { id: 'skyline_glare', label: 'SKYLINE GLARE', name: 'SKYLINE GLARE', type: 'GEAR', power: 8, effect: 'dazzle', line: 'Sunlight bounces off a hundred glass towers into your eyes!' },
        { id: 'window_seat', label: 'WINDOW SEAT', name: 'WINDOW SEAT', type: 'SPEED', power: 0, effect: 'boost', line: 'Tower Ace calls dibs on the window seat. Confidence: maximum!' },
        { id: 'drop_356', label: '356M DROP', name: '356M DROP', type: 'GRIT', power: 22, line: 'A 356-metre power dive!' },
      ],
    },
    canal_racer: {
      id: 'canal_racer', name: 'CANAL RACER', title: 'JORDAAN SPRINT', arc: 'med', role: 'rival',
      type: 'SPEED',
      level: 11, maxHp: 95, xp: 150,
      intro: '*TRING TRING!* The Canal Racer skids to a stop on a cobbled bridge. "Red lane is MY lane. Three bridges, two canals, one winner. Go!"',
      victoryLine: '"Faster than a tram!" The Canal Racer tosses you a stroopwafel. "Respect, tourist. Real respect."',
      defeatLine: 'Out-pedalled on the Prinsengracht! Catch your breath by the windmill.',
      rematchLine: '"Fresh tyres, fresh legs. Once more round the canal ring?"',
      moves: [
        { id: 'bell_ring', label: 'BELL RING', name: 'BELL RING', type: 'GEAR', power: 8, effect: 'dazzle', line: '*TRING TRING!* You flinch out of the bike lane!' },
        { id: 'tram_swerve', label: 'TRAM SWERVE', name: 'TRAM SWERVE', type: 'SPEED', power: 18, line: 'A hairpin swerve around a tram — straight at you!' },
        { id: 'canal_sprint', label: 'CANAL SPRINT', name: 'CANAL SPRINT', type: 'SPEED', power: 10, hits: 2, line: 'Two lightning laps of the canal ring!' },
        { id: 'stroopwafel_break', label: 'STROOPWAFEL BREAK', name: 'STROOPWAFEL BREAK', type: 'SOUL', power: 0, heal: 15, line: 'The Canal Racer munches a warm stroopwafel. Caramel power!' },
      ],
    },
  },

  // ─── ORDER SYNERGIES ────────────────────────────────────
  // The order you clear Acts I–III (arc ids joined by '>') grants a
  // signature Synergy Move (Slot 1) and a travel style.
  orderSynergies: {
    'pacific>atlantic>med': {
      style: 'Coast-to-Coast Classic',
      move: { id: 'double_ocean', label: 'DOUBLE OCEAN', type: 'WAVE', power: 22, hits: 2, desc: 'Pacific surf + Atlantic gale fused — strikes twice!', line: 'Twin ocean swells crash in from both coasts!' },
    },
    'pacific>med>atlantic': {
      style: 'Sun & Swell',
      move: { id: 'solar_riptide', label: 'SOLAR RIPTIDE', type: 'WAVE', power: 36, effect: 'dazzle', desc: 'Riviera sun meets Cox Bay surf — heavy hit + dazzles foe!', line: 'Blinding Mediterranean sun rides a Pacific riptide!' },
    },
    'atlantic>pacific>med': {
      style: 'Trans-Canada Express',
      move: { id: 'road_rush', label: 'ROAD TRIP RUSH', type: 'SPEED', power: 32, effect: 'boost', desc: 'Five friends, one car — fast strike + boosts next attack!', line: 'Full-throttle Trans-Canada momentum!' },
    },
    'atlantic>med>pacific': {
      style: 'Old World Pioneer',
      move: { id: 'strait_breaker', label: 'STRAIT BREAKER', type: 'GRIT', power: 40, effect: 'pierce', desc: 'Halifax to Gibraltar — shatters any guard!', line: 'The Atlantic pier and Strait of Gibraltar collide!' },
    },
    'med>pacific>atlantic': {
      style: 'Nomad Reversed',
      move: { id: 'medina_tempest', label: 'MEDINA TEMPEST', type: 'SOUL', power: 26, heal: 12, desc: 'Larache clarity + Pacific wind — deals damage & heals 12 HP!', line: 'Warm mint-tea focus turns into a coastal tempest!' },
    },
    'med>atlantic>pacific': {
      style: 'Sunset Chaser',
      move: { id: 'horizon_gambit', label: 'HORIZON GAMBIT', type: 'SPEED', power: 34, crit: 0.65, desc: 'Chasing Atlantic sunsets west — huge critical chance!', line: 'Golden-hour precision from Larache to Tofino!' },
    },
  },

  // Passive trait from whichever arc you clear FIRST (duel.js passive kinds).
  firstArcPassives: {
    pacific: { name: 'Saltwater Grit', desc: '+15% damage on WAVE-type attacks', kind: 'wave_boost' },
    atlantic: { name: 'Open-Road Tempo', desc: '+15% critical hit chance on every attack', kind: 'crit_boost' },
    med: { name: 'Medina Calm', desc: 'Recovers +6 HP at the end of every battle turn', kind: 'regen' },
  },

  // ─── WEATHER (fallback — overridden by live fetch) ─────
  weather: {
    icon: '🌤️',
    temp: '--°C',
    description: 'Loading...',
    location: 'DETECTING...',
  },
};

// Keep "Cities Visited" in sync with the cities list
const visitedCitiesStat = config.travelStats.find(s => s.label === 'Cities Visited');
if (visitedCitiesStat) {
  visitedCitiesStat.value = String(config.cities.filter(c => c.status === 'visited').length);
}

export default config;
