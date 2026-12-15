import { PixelArt } from "../../../components/PixelArt";
import { FOOD_COLORS, pigFartFood } from "./pigFartFood";

export function FoodSprite({ feedCount, scale = 5 }: { feedCount: number; scale?: number }) {
  return <PixelArt pixels={pigFartFood(feedCount).pixels} colors={FOOD_COLORS} scale={scale} />;
}
