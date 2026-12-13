import { PixelArt } from "../../../components/PixelArt";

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

const FOOD_COLORS = {
  o: "fill-coin-ink",
  l: "fill-mint",
  r: "fill-rose",
  a: "fill-peach",
  p: "fill-lemon",
};

export function pigFartFood(feedCount: number) {
  return FOODS[feedCount % FOODS.length] ?? FOODS[0];
}

export function FoodSprite({ feedCount, scale = 5 }: { feedCount: number; scale?: number }) {
  return <PixelArt pixels={pigFartFood(feedCount).pixels} colors={FOOD_COLORS} scale={scale} />;
}
