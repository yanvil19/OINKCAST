import type { ReactNode } from "react";

import type { RoomVisibility } from "../../api/rooms";
import { GlobeIcon, LockIcon } from "../../components/Icons";
import { TextInput } from "../../components/TextInput";

// The server's longest room name (backend ROOM_NAME_MAX_LENGTH).
const ROOM_NAME_MAX_LENGTH = 40;

type Props = {
  name: string;
  onNameChange: (name: string) => void;
  visibility: RoomVisibility;
  onVisibilityChange: (visibility: RoomVisibility) => void;
};

/** The room's name and whether it's private or public, for making a room and its settings. */
export function RoomDetailsFields({ name, onNameChange, visibility, onVisibilityChange }: Props) {
  return (
    <>
      <TextInput
        label="Room name"
        name="room-name"
        autoComplete="off"
        maxLength={ROOM_NAME_MAX_LENGTH}
        required
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
      />

      <fieldset className="space-y-3">
        <legend className="mb-3 mono-label text-ink-faint">Who can join?</legend>
        <VisibilityOption
          value="private"
          chosenValue={visibility}
          onChoose={onVisibilityChange}
          icon={<LockIcon />}
          title="Private"
          description="Only people with the invite link or room code."
        />
        <VisibilityOption
          value="public"
          chosenValue={visibility}
          onChoose={onVisibilityChange}
          icon={<GlobeIcon />}
          title="Public"
          description="Anyone can find it in Explore and join."
        />
      </fieldset>
    </>
  );
}

type OptionProps = {
  value: RoomVisibility;
  chosenValue: RoomVisibility;
  onChoose: (visibility: RoomVisibility) => void;
  icon: ReactNode;
  title: string;
  description: string;
};

/** A radio button as a card: the whole card is clickable, and the chosen one gets an Ink border. */
function VisibilityOption({ value, chosenValue, onChoose, icon, title, description }: OptionProps) {
  return (
    <label className="pixel-button flex cursor-pointer items-start gap-3 rounded-md p-4 button-edge-line button-fill-page has-checked:button-edge-ink has-checked:button-fill-surface">
      <input
        type="radio"
        name="visibility"
        value={value}
        checked={value === chosenValue}
        onChange={() => onChoose(value)}
        className="mt-1 size-5 shrink-0 accent-ink"
      />
      <span className="space-y-1">
        <span className="flex items-center gap-2 font-medium text-ink">
          {icon}
          {title}
        </span>
        <span className="block text-sm text-ink-soft">{description}</span>
      </span>
    </label>
  );
}
