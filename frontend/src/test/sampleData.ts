import type { MetricsOverview } from "../api/adminMetrics";
import type { DrawingKit, OwnDesign } from "../api/designs";
import type { LandingStats } from "../api/landing";
import type { Me } from "../api/me";
import type { Page } from "../api/pagination";
import type { Prediction } from "../api/predictions";
import type { Member, MyRoomsPage, RoomCard, RoomDetail } from "../api/rooms";
import type { SiteConfig } from "../api/siteConfig";
import type { PixelDesign } from "../components/pixelDesign";

const SAMPLE_SERVER_TIME = "2026-11-20T12:00:00Z";

/** GET /api/config as the local backend answers it. */
export function sampleSiteConfig(overrides: Partial<SiteConfig> = {}): SiteConfig {
  return {
    registration_open: true,
    maintenance_mode: false,
    maintenance_message: "",
    minimum_age: 18,
    terms_version: "2026-11-25",
    ai_features_enabled: false,
    login_providers: [],
    support_email: "support@oinkcast.com",
    limits: {
      prediction_timer_min_seconds: 30,
      prediction_timer_max_seconds: 604800,
      max_owned_rooms: 3,
      free_room_member_limit: 30,
      max_coins_per_pick: 1000,
      new_account_max_coins_per_pick: 50,
      new_account_days: 3,
      daily_gift_coins: 50,
      welcome_coins: 100,
      ai_helper_daily_limit: 5,
    },
    server_time: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

/** GET /api/me for a player who finished the welcome step. */
export function sampleMe(overrides: Partial<Me> = {}): Me {
  return {
    id: 1,
    username: "oinker",
    email: "oinker@example.com",
    avatar_url: null,
    country: "",
    frame: null,
    my_frame_design: null,
    onboarding: {
      needs_onboarding: false,
      needs_username: false,
      needs_age_confirmation: false,
      needs_terms: false,
      minimum_age: 18,
      terms_version: "2026-11-25",
    },
    balance: 150,
    gift_ready: false,
    next_gift_at: "2026-11-21T12:00:00Z",
    daily_gift_coins: 50,
    is_admin: false,
    is_super_admin: false,
    has_two_factor: false,
    admin_session_ready: false,
    has_password: true,
    login_providers: [],
    username_change_available_at: null,
    ai_helper_uses_left: 5,
    max_coins_per_pick: 1000,
    is_new_account: false,
    joined_at: "2026-11-01T12:00:00Z",
    server_time: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

/** GET /api/me for a new player right after their first login: the welcome step isn't done. */
export function sampleNewPlayer(overrides: Partial<Me> = {}): Me {
  return sampleMe({
    // The server picks a temporary username until the player chooses one.
    username: "piggy_7ctzkn",
    balance: 0,
    is_new_account: true,
    onboarding: {
      needs_onboarding: true,
      needs_username: true,
      needs_age_confirmation: true,
      needs_terms: true,
      minimum_age: 18,
      terms_version: "2026-11-25",
    },
    ...overrides,
  });
}

/** GET /api/me for an Oinkcast Admin who has 2FA and logged in with it, so the admin area is open. */
export function sampleReadyAdmin(overrides: Partial<Me> = {}): Me {
  return sampleMe({
    username: "test_admin",
    email: "admin@example.com",
    is_admin: true,
    has_two_factor: true,
    admin_session_ready: true,
    ...overrides,
  });
}

/** GET /api/me for the Super Admin, with 2FA and a session that logged in with it. */
export function sampleReadySuperAdmin(overrides: Partial<Me> = {}): Me {
  return sampleReadyAdmin({
    username: "test_superadmin",
    email: "superadmin@example.com",
    is_super_admin: true,
    ...overrides,
  });
}

/** One page of a list holding exactly `items` (the whole list, unless `count` says there's more). */
export function samplePage<Item>(items: Item[], overrides: Partial<Page<Item>> = {}): Page<Item> {
  return {
    items,
    count: items.length,
    page: 1,
    page_size: 20,
    server_time: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

/** One page of my rooms, holding all of them. I own the ones where my role is owner. */
export function sampleMyRoomsPage(rooms: RoomCard[] = []): MyRoomsPage {
  const ownedRooms = rooms.filter((room) => room.my_role === "owner");
  return { ...samplePage(rooms), owned_room_count: ownedRooms.length };
}

/** A private room with the default coin, as room lists show it. */
export function sampleRoomCard(overrides: Partial<RoomCard> = {}): RoomCard {
  return {
    id: 7,
    name: "Movie night",
    visibility: "private",
    member_count: 4,
    member_limit: 10,
    my_role: "member",
    coin: null,
    created_at: "2026-11-18T09:00:00Z",
    ...overrides,
  };
}

/** A private room I'm a member of, as the room page gets it. */
export function sampleRoomDetail(overrides: Partial<RoomDetail> = {}): RoomDetail {
  return {
    id: 7,
    name: "Movie night",
    visibility: "private",
    tier: "free",
    member_count: 4,
    member_limit: 10,
    effective_member_limit: 10,
    is_full: false,
    my_role: "member",
    invite_code: null,
    coin: null,
    my_coin_design: null,
    viewer_is_admin: false,
    created_at: "2026-11-18T09:00:00Z",
    server_time: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

export function sampleMember(overrides: Partial<Member> = {}): Member {
  return {
    user: { id: 2, username: "sunny_lemon", avatar_url: null },
    frame: null,
    role: "member",
    joined_at: "2026-11-18T09:00:00Z",
    ...overrides,
  };
}

/**
 * An open Yes/No prediction in room 7 that locks an hour after the sample server time:
 * 30 coins on Yes (2 people), 10 on No (1 person), and no pick from me.
 */
export function samplePrediction(overrides: Partial<Prediction> = {}): Prediction {
  return {
    id: 11,
    room_id: 7,
    kind: "question",
    question: "Will the movie start on time?",
    rules: "",
    status: "open",
    is_locked: false,
    locks_at: "2026-11-20T13:00:00Z",
    created_at: "2026-11-20T11:00:00Z",
    created_by: { id: 2, username: "sunny_lemon", avatar_url: null },
    answers: [
      { id: 21, text: "Yes", order: 0, total_coins: 30, picker_count: 2 },
      { id: 22, text: "No", order: 1, total_coins: 10, picker_count: 1 },
    ],
    total_coin_pool: 40,
    correct_answer_id: null,
    resolved_at: null,
    cancelled_at: null,
    cancel_reason: null,
    was_refunded: false,
    overdue_refund_at: "2026-11-27T13:00:00Z",
    my_pick: null,
    minigame: null,
    server_time: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

export function sampleMetricsOverview(overrides: Partial<MetricsOverview> = {}): MetricsOverview {
  return {
    users: { total: 1234, new_today: 12, active_today: 87, active_last_7_days: 402, banned: 3 },
    rooms: { total: 210, public: 64, created_today: 5 },
    predictions: { open: 41, created_today: 18, resolved_today: 9, picks_today: 133 },
    coins: { in_circulation: 98765, picked_today: 4200, gifts_collected_today: 70 },
    ai: { prediction_helper_today: 22, coin_checks_today: 6, frame_checks_today: 5, text_checks_today: 31 },
    emails: { sent_last_24_hours: 120, failed_last_24_hours: 1, skipped_last_24_hours: 0, daily_limit: 300 },
    needs_attention: { open_reports: 2, pending_coin_designs: 4, pending_frames: 3, open_flagged_content: 1 },
    calculated_at: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

/** The colors of the sample palette. */
export const SAMPLE_MINT = "#D0E8C5";
export const SAMPLE_INK = "#2E2440";

/** A design all in one color, 8x8 unless told otherwise. */
export function sampleDesign(color: string = SAMPLE_MINT, size = 8): PixelDesign {
  return { size, pixels: Array.from({ length: size * size }, () => color) };
}

/** My newest design (a coin or my frame), all Mint. */
export function sampleOwnDesign(overrides: Partial<OwnDesign> = {}): OwnDesign {
  return {
    ...sampleDesign(),
    id: 1,
    status: "approved",
    ai_flag_reason: null,
    updated_at: SAMPLE_SERVER_TIME,
    ...overrides,
  };
}

/** GET /api/me/drawing-kit: the free 8x8 frame, a small palette, and a template with an Ink top row. */
export function sampleDrawingKit(overrides: Partial<DrawingKit> = {}): DrawingKit {
  const firstRow = 8;
  const heartPixels = Array.from({ length: 64 }, (_unused, index) => (index < firstRow ? SAMPLE_INK : null));
  return {
    sizes: [8],
    palettes: [
      {
        id: "default",
        name: "Pastel",
        colors: [
          { name: "Mint", hex: SAMPLE_MINT },
          { name: "Ink", hex: SAMPLE_INK },
        ],
      },
    ],
    templates: [{ id: 1, name: "Heart", size: 8, pixels: heartPixels }],
    ...overrides,
  };
}

/** GET /api/landing: coins in every piggy bank, and 3 players online (2 in the Philippines, 1 without a country). */
export function sampleLandingStats(overrides: Partial<LandingStats> = {}): LandingStats {
  return {
    total_coins: 12_345,
    players_online: 3,
    countries: [{ country: "PH", players_online: 2 }],
    ...overrides,
  };
}
