// The app's small line icons (STYLES.md section 7). They use currentColor, so they follow the
// theme, and they're hidden from screen readers: the button or label next to them names them.

const ICON_PROPS = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** A screen: "follow my device" in the theme toggle. */
export function MonitorIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export function SunIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

/** An envelope, for email fields. */
export function MailIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M22 7l-10 6L2 7" />
    </svg>
  );
}

/** A padlock, for password fields. */
export function LockIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

/** A person, for username fields. */
export function UserIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

/** A speaker with sound waves or a slash, depending on the mute state. */
export function SpeakerIcon({ isMuted }: { isMuted: boolean }) {
  return (
    <svg {...ICON_PROPS}>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {isMuted ? <path d="M3 3l18 18" /> : <path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
    </svg>
  );
}

/** A shield, for two-factor login code fields. */
export function ShieldIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

/** Two people: a room's members. */
export function UsersIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6" />
    </svg>
  );
}

/** A globe: a public room. */
export function GlobeIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

/** An arrow pointing left: "previous". */
export function ArrowLeftIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

/** An arrow pointing right: "next". */
export function ArrowRightIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

/** A small arrow pointing down: "opens a list". */
export function ChevronDownIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** A ticket: an invite code. */
export function TicketIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2M13 11v2M13 17v2" />
    </svg>
  );
}

/** A clock: time left before a prediction locks. */
export function ClockIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

/** A check mark: the correct answer, or "Copied!". */
export function CheckIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** Two chain links: copy an invite link. */
export function LinkIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/** An X: remove something from a list. */
export function CloseIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/** A flag on a pole: a minigame (the pig race's finish line). */
export function FlagIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 22V4" />
      <path d="M4 4h13l-3 4 3 4H4" />
    </svg>
  );
}
