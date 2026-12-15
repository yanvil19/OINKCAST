const FOODS = [
  {
    name: "Apple",
    pixels: [
      "....o...",
      "...ol...",
      "....o...",
      ".oooooo.",
      "orrrrrro",
      "orrpprro",
      "orrrrrro",
      ".orrrro.",
      "..oooo..",
    ],
  },
  {
    name: "Carrot",
    pixels: [
      "......lo",
      ".....llo",
      "....olo.",
      "....oo..",
      "...oaao.",
      "..oaao..",
      ".oaao...",
      ".oao....",
      "oo......",
    ],
  },
  {
    name: "Bread",
    pixels: [
      "........",
      "..oooo..",
      ".oaaaao.",
      "oapppaao",
      "oappaaao",
      ".oapaaao",
      ".oaaaaao",
      "..ooooo.",
      "........",
    ],
  },
] as const;

export const FOOD_COLORS = {
  o: "fill-coin-ink",
  l: "fill-mint",
  r: "fill-rose",
  a: "fill-peach",
  p: "fill-lemon",
};

export function pigFartFood(feedCount: number) {
  return FOODS[feedCount % FOODS.length] ?? FOODS[0];
}
