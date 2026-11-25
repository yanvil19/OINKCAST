import { useId } from "react";

import { CHOICE_CHIP_CLASSES } from "../../components/choiceChip";

type Props = {
  sizes: number[];
  size: number;
  onChange: (size: number) => void;
};

/** How big the frame is. Chips wrap, so it fits however many sizes a player has. */
export function SizePicker({ sizes, size, onChange }: Props) {
  const groupName = useId();

  return (
    <fieldset>
      <legend className="mb-2 mono-label text-ink-faint">Frame size</legend>
      <div className="flex flex-wrap gap-2">
        {sizes.map((sizeOption) => (
          <label key={sizeOption} className={CHOICE_CHIP_CLASSES}>
            <input
              type="radio"
              name={groupName}
              value={sizeOption}
              checked={sizeOption === size}
              onChange={() => onChange(sizeOption)}
              className="sr-only"
            />
            <span className="font-medium">
              {sizeOption}x{sizeOption}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
