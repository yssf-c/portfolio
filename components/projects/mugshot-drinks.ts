/** The app's shelf of ready-cut drinks, in the order they sit in `drinks/shelf.webp`. */
export const DRINKS = [
  { id: "americano", name: "Iced americano", caffeine: 95 },
  { id: "ribbed", name: "Iced latte", caffeine: 120 },
  { id: "cup", name: "Flat white", caffeine: 130 },
  { id: "coldbrew", name: "Cold brew", caffeine: 200 },
  { id: "mango", name: "Mango matcha", caffeine: 70 },
  { id: "foam", name: "Cortado", caffeine: 90 },
  { id: "strawberry", name: "Strawberry matcha", caffeine: 70 },
  { id: "dalgona", name: "Dalgona", caffeine: 120 },
  { id: "black", name: "Black coffee", caffeine: 95 },
  { id: "espresso", name: "Espresso", caffeine: 65 },
  { id: "cappuccino", name: "Cappuccino", caffeine: 65 },
  { id: "caramel", name: "Caramel macchiato", caffeine: 85 },
  { id: "layered", name: "Vanilla latte", caffeine: 120 },
  { id: "milklatte", name: "Milk latte", caffeine: 130 },
  { id: "swirl", name: "Milk cold brew", caffeine: 200 },
  { id: "mocha", name: "Iced mocha", caffeine: 100 },
  { id: "whip", name: "Caramel frappe", caffeine: 95 },
  { id: "pistachio", name: "Pistachio matcha", caffeine: 70 },
  { id: "ube", name: "Ube latte", caffeine: 70 },
  { id: "berrymatcha", name: "Berry matcha", caffeine: 70 },
  { id: "matcha", name: "Iced matcha", caffeine: 70 },
  { id: "lemontea", name: "Lemon tea", caffeine: 45 },
] as const;

export type DrinkId = (typeof DRINKS)[number]["id"];

/** The shelf picture: every drink in a 200 px cell, six to a row. */
export const SHELF = { src: "/mugshot/drinks/shelf.webp", cell: 200, columns: 6, rows: 4 };
