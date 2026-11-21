import type {
  NumberSettingName,
  SettingName,
  SwitchSettingName,
  SystemSettingValues,
  TextSettingName,
} from "../../api/adminSettings";

type SettingUnit = "coins" | "days" | "seconds" | "rooms" | "members" | "years" | "uses";

export type NumberSettingField = {
  kind: "number";
  name: NumberSettingName;
  label: string;
  description: string;
  unit: SettingUnit;
};

export type SwitchSettingField = {
  kind: "switch";
  name: SwitchSettingName;
  label: string;
  description: string;
  /** Shown while the switch is off, when turning it off changes how the site works. */
  offNotice?: string;
};

export type TextSettingField = {
  kind: "text";
  name: TextSettingName;
  label: string;
  description: string;
};

export type SettingField = NumberSettingField | SwitchSettingField | TextSettingField;

export type SettingGroup = {
  heading: string;
  fields: SettingField[];
};

/** Every system setting, in the groups the settings page shows (FRONTEND.md section 20). */
export const SETTING_GROUPS: SettingGroup[] = [
  {
    heading: "Coins",
    fields: [
      {
        kind: "number",
        name: "daily_gift_coins",
        label: "Daily gift",
        description: "Coins a player collects from the gift box once a day.",
        unit: "coins",
      },
      {
        kind: "number",
        name: "welcome_coins",
        label: "Welcome coins",
        description: "Coins a new player gets after the welcome step.",
        unit: "coins",
      },
      {
        kind: "number",
        name: "max_coins_per_pick",
        label: "Max coins per pick",
        description: "The most coins a player can put on one prediction.",
        unit: "coins",
      },
      {
        kind: "number",
        name: "new_account_days",
        label: "New account days",
        description: "How long an account counts as new and has the lower pick limit below.",
        unit: "days",
      },
      {
        kind: "number",
        name: "new_account_max_coins_per_pick",
        label: "Max coins per pick for new accounts",
        description: "Can't be above the normal max coins per pick.",
        unit: "coins",
      },
    ],
  },
  {
    heading: "Predictions",
    fields: [
      {
        kind: "number",
        name: "prediction_timer_min_seconds",
        label: "Shortest timer (seconds)",
        description: "The shortest time a prediction can stay open for picks.",
        unit: "seconds",
      },
      {
        kind: "number",
        name: "prediction_timer_max_seconds",
        label: "Longest timer (seconds)",
        description: "The longest time a prediction can stay open. Must be longer than the shortest timer.",
        unit: "seconds",
      },
      {
        kind: "number",
        name: "overdue_refund_days",
        label: "Refund forgotten predictions after (days)",
        description: "Days after a prediction locks without a result before everyone gets their coins back.",
        unit: "days",
      },
    ],
  },
  {
    heading: "Rooms",
    fields: [
      {
        kind: "number",
        name: "max_owned_rooms",
        label: "Max owned rooms",
        description: "How many rooms one player can own.",
        unit: "rooms",
      },
      {
        kind: "number",
        name: "free_room_member_limit",
        label: "Room member limit",
        description: "The most members a room can have.",
        unit: "members",
      },
    ],
  },
  {
    heading: "AI",
    fields: [
      {
        kind: "switch",
        name: "ai_features_enabled",
        label: "AI features on",
        description: "The AI checks room text and coin designs, and runs the AI helper.",
        offNotice:
          "While AI is off, new coin designs wait for review and public text goes to the review queue.",
      },
      {
        kind: "number",
        name: "ai_helper_daily_limit",
        label: "AI helper uses per day",
        description: "How many times each player can use the AI helper every day.",
        unit: "uses",
      },
    ],
  },
  {
    heading: "Accounts",
    fields: [
      {
        kind: "number",
        name: "minimum_age",
        label: "Minimum age",
        description: "Players must be at least this old to make an account.",
        unit: "years",
      },
      {
        kind: "switch",
        name: "registration_open",
        label: "Sign-ups open",
        description: "When off, nobody new can make an account.",
      },
    ],
  },
  {
    heading: "Site",
    fields: [
      {
        kind: "switch",
        name: "maintenance_mode",
        label: "Maintenance mode",
        description:
          "Pauses picks, gifts, new rooms and new predictions. Results and refunds still work, so no coins get stuck.",
      },
      {
        kind: "text",
        name: "maintenance_message",
        label: "Maintenance message",
        description: "Shown in the banner at the top of every page during maintenance.",
      },
    ],
  },
];

// [one, many]: "1 coin", "80 coins".
const UNIT_WORDS: Record<SettingUnit, [string, string]> = {
  coins: ["coin", "coins"],
  days: ["day", "days"],
  seconds: ["second", "seconds"],
  rooms: ["room", "rooms"],
  members: ["member", "members"],
  years: ["year", "years"],
  uses: ["use", "uses"],
};

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

/** The field for a setting name, e.g. to label a change in the review table. */
export function findSettingField(name: SettingName): SettingField {
  for (const group of SETTING_GROUPS) {
    for (const field of group.fields) {
      if (field.name === name) {
        return field;
      }
    }
  }
  throw new Error(`No settings field is called "${name}".`);
}

/** A saved value as people read it: "80 coins", "7 days", "On", "No message". */
export function describeSettingValue(field: SettingField, values: SystemSettingValues): string {
  if (field.kind === "number") {
    return describeAmount(values[field.name], field.unit);
  }
  if (field.kind === "switch") {
    return describeSwitch(values[field.name]);
  }
  return describeText(values[field.name]);
}

/** "1 coin", "1,000 coins". Seconds become the biggest whole unit: 604800 is "7 days". */
export function describeAmount(amount: number, unit: SettingUnit): string {
  if (unit === "seconds") {
    return describeSeconds(amount);
  }
  return countWithWord(amount, UNIT_WORDS[unit]);
}

/** 30 is "30 seconds", 3600 is "1 hour", 5400 is "90 minutes", 604800 is "7 days". */
function describeSeconds(seconds: number): string {
  if (seconds > 0 && seconds % SECONDS_PER_DAY === 0) {
    return countWithWord(seconds / SECONDS_PER_DAY, ["day", "days"]);
  }
  if (seconds > 0 && seconds % SECONDS_PER_HOUR === 0) {
    return countWithWord(seconds / SECONDS_PER_HOUR, ["hour", "hours"]);
  }
  if (seconds > 0 && seconds % SECONDS_PER_MINUTE === 0) {
    return countWithWord(seconds / SECONDS_PER_MINUTE, ["minute", "minutes"]);
  }
  return countWithWord(seconds, ["second", "seconds"]);
}

function countWithWord(count: number, [oneWord, manyWord]: [string, string]): string {
  let word = manyWord;
  if (count === 1) {
    word = oneWord;
  }
  return `${count.toLocaleString("en")} ${word}`;
}

function describeSwitch(isOn: boolean): string {
  if (isOn) {
    return "On";
  }
  return "Off";
}

function describeText(text: string): string {
  if (text === "") {
    return "No message";
  }
  return text;
}
