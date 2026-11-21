import { UsersIcon } from "../../components/Icons";
import { TextInput } from "../../components/TextInput";
import { useSiteConfig } from "../../hooks/useSiteConfig";

// The smallest room: you and one friend (backend MEMBER_LIMIT_LOWEST).
const MEMBER_LIMIT_LOWEST = 2;

type Props = {
  value: string;
  onChange: (value: string) => void;
};

/** How many people fit in the room, from 2 to the free room limit, for making a room and its settings. */
export function MemberLimitField({ value, onChange }: Props) {
  const siteConfig = useSiteConfig();
  const highestMemberLimit = siteConfig.data?.limits.free_room_member_limit;

  return (
    <div className="space-y-2">
      <TextInput
        label="Member limit"
        icon={<UsersIcon />}
        type="number"
        name="member-limit"
        inputMode="numeric"
        min={MEMBER_LIMIT_LOWEST}
        max={highestMemberLimit}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {highestMemberLimit !== undefined && (
        <p className="text-sm text-ink-faint">
          {MEMBER_LIMIT_LOWEST} to {highestMemberLimit} people, you included.
        </p>
      )}
    </div>
  );
}
