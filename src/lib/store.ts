import type { Appearance } from "./preferences";
import type { ReminderSettings } from "./queries";
import { AREAS, type StoredArea } from "./areas";
import { toISODate } from "./dates";
import type { StoredCountdown } from "./countdowns";

export interface JourneyPeriod { start_date: string; end_date: string }
export function defaultPeriod(now = new Date()): JourneyPeriod {
  return { start_date: toISODate(new Date(now.getFullYear(), 0, 1)), end_date: toISODate(new Date(now.getFullYear(), 11, 31)) };
}

/**
 * Account data is cached in memory and synced to the cloud. The legacy browser
 * key remains available for importing progress on first sign-in.
 */
export interface StoredGoal {
  id: string;
  title: string;
  description: string;
  area: string;
  completed_at?: string | null;
  start_date?: string | null;
  countdown_id?: string | null;
  due_date: string | null;
  original_due_date: string | null;
  status: string;
  paused_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface StoredStep {
  id: string;
  goal_id: string;
  title: string;
  done: boolean;
  done_at: string | null;
  position: number;
  created_at: string;
}
export interface StoredHabit {
  id: string;
  name: string;
  area: string;
  reminder_time: string | null;
  reminder_enabled: boolean;
  created_at: string;
}
export interface StoredData {
  period: JourneyPeriod;
  areas: StoredArea[];
  countdowns?: StoredCountdown[];
  display_name: string;
  appearance?: Appearance;
  customize?: import("./customize").Customization;
  app_name?: string;
  app_logo?: string | null;
  checklists?: { id: string; title: string; items: { id: string; text: string; done: boolean }[]; created_at: string }[];
  goals: StoredGoal[];
  steps: StoredStep[];
  habits: StoredHabit[];
  logs: { habit_id: string; day: string }[];
  journal: { id: string; body: string; mood: string; created_at: string }[];
  reminders: ReminderSettings | null;
}

const KEY = "constelacao:v1";

function empty(): StoredData {
  return { period: defaultPeriod(), areas: AREAS.map(({ id, label, token }) => ({ id, label, token })), display_name: "", goals: [], steps: [], habits: [], logs: [], journal: [], reminders: null };
}

let cache: StoredData | null = null;
let cloudUser: string | null = null;

/** Loads the signed-in user's data from the cloud into memory. First sign-in uploads this browser's data. */
export async function loadCloudData(userId: string): Promise<void> {
  if (cloudUser === userId && cache) return;
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.from("user_app_data").select("data").eq("user_id", userId).maybeSingle();
  cloudUser = userId;
  if (data?.data && Object.keys(data.data as object).length) {
    cache = { ...empty(), ...(data.data as Partial<StoredData>) };
  } else {
    cache = readLocal();
    await supabase.from("user_app_data").upsert({ user_id: userId, data: cache as never });
  }
}

export function clearCloudData(): void {
  clearTimeout(timer);
  cache = null;
  cloudUser = null;
}

let timer: ReturnType<typeof setTimeout> | undefined;
function pushCloud() {
  if (!cloudUser || !cache) return;
  const uid = cloudUser;
  const snapshot = structuredClone(cache);
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    if (cloudUser !== uid) return;
    await supabase.from("user_app_data").upsert({ user_id: uid, data: snapshot as never, updated_at: new Date().toISOString() });
  }, 400);
}

export function readData(): StoredData {
  if (cache) return structuredClone(cache);
  return readLocal();
}

function readLocal(): StoredData {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<StoredData>) } : empty();
  } catch {
    return empty();
  }
}

export function writeData(update: (d: StoredData) => void): void {
  const data = readData();
  update(data);
  if (cache) {
    cache = data;
    pushCloud();
    return;
  }
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowISO(): string {
  return new Date().toISOString();
}
