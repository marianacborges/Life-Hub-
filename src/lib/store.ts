import type { Appearance } from "./preferences";
import type { ReminderSettings } from "./queries";
import { AREAS, type StoredArea } from "./areas";
import { toISODate } from "./dates";
import type { StoredCountdown } from "./countdowns";

export interface JourneyPeriod { start_date: string; end_date: string }
export function defaultPeriod(now = new Date()): JourneyPeriod {
  return { start_date: toISODate(new Date(now.getFullYear(), 0, 1)), end_date: toISODate(new Date(now.getFullYear(), 11, 31)) };
}

/** All data lives in this browser's localStorage (no account, no server). */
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
  /** Fica de fora dos dias de pausa: sem marcação, o dia de pausa conta como não feito. */
  pause_exempt?: boolean | undefined;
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
  /** Listas da aba Hábitos (Checklist diário ou Reset). */
  checklists?: import("./checklists").StoredChecklist[];
  goals: StoredGoal[];
  steps: StoredStep[];
  habits: StoredHabit[];
  logs: { habit_id: string; day: string }[];
  journal: { id: string; body: string; mood: string; created_at: string }[];
  reminders: ReminderSettings | null;
  /** Aba Treinos. Ausente em dados antigos: os treinos de exemplo aparecem até a primeira edição. */
  workouts?: import("./workouts").StoredWorkout[];
  workout_settings?: Partial<import("./workouts").WorkoutSettings>;
  workout_session?: import("./workouts").WorkoutSession | null;
  workout_history?: import("./workouts").WorkoutLog[];
  /** Planner: compromissos/tarefas por dia e nota do dia. */
  planner_items?: import("./planner").PlannerItem[];
  planner_notes?: import("./planner").PlannerNote[];
  planner_week_goals?: import("./planner").WeekGoal[];
  planner_events?: import("./calendar-events").CalendarEvent[];
  planner_settings?: Partial<import("./planner").PlannerSettings>;
  /** Tracker de leituras: livros, lista TBR e ajustes (gêneros próprios, metas, aparência). */
  books?: import("./books").Book[];
  book_tbr?: import("./books").TbrItem[];
  /** Foto do dia: uma entrada por dia (a foto fica no aparelho e no Storage, não aqui). */
  day_photos?: import("./day-photos").DayPhoto[];
  /** Dias de pausa (Doente/Compromisso): hábitos ficam neutros nesses dias. */
  pause_days?: import("./pause-days").PauseDay[];
  /** Registros do ano (Diário → Registros do ano) e os dias marcados neles. */
  trackers?: import("./trackers").Tracker[];
  tracker_days?: import("./trackers").TrackerDay[];
  /** Mini Painel: blocos e aparência escolhidos em Configurações. */
  mini_painel?: Partial<import("./mini").MiniSettings>;
  book_settings?: Partial<import("./books").BookSettings>;
  /** Frase-resumo opcional no topo da aba Metas. */
  goals_summary?: string;
  /** Lista de desejos (aba Metas). */
  wishes?: import("./wishes").Wish[];
}

const KEY = "constelacao:v1";

function empty(): StoredData {
  return { period: defaultPeriod(), areas: AREAS.map(({ id, label, token }) => ({ id, label, token })), display_name: "", goals: [], steps: [], habits: [], logs: [], journal: [], reminders: null };
}

export function readData(): StoredData {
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

const REV_KEY = "life-hub:rev";
export const DATA_CHANGED_EVENT = "life-hub:data-changed";

/** Contador de alterações deste aparelho; a sincronização compara com o último enviado. */
export function localRevision(): { rev: number; modified_at: number } {
  if (typeof window === "undefined") return { rev: 0, modified_at: 0 };
  try {
    const raw = JSON.parse(window.localStorage.getItem(REV_KEY) ?? "null") as { rev?: number; modified_at?: number } | null;
    return { rev: raw?.rev ?? 0, modified_at: raw?.modified_at ?? 0 };
  } catch {
    return { rev: 0, modified_at: 0 };
  }
}

function markChanged() {
  const { rev } = localRevision();
  window.localStorage.setItem(REV_KEY, JSON.stringify({ rev: rev + 1, modified_at: Date.now() }));
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

export function writeData(update: (d: StoredData) => void): void {
  const data = readData();
  update(data);
  window.localStorage.setItem(KEY, JSON.stringify(data));
  markChanged();
}

/** Troca todos os dados (usado pela sincronização) sem contar como alteração feita aqui. */
export function replaceData(data: StoredData): void {
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Full backup as JSON text, to download and keep safe. */
export function exportBackup(): string {
  return JSON.stringify({ app: "life-hub", version: 1, exported_at: nowISO(), data: readData() }, null, 2);
}

/** Replaces this browser's data with a backup made by exportBackup (or the raw stored data). */
export function importBackup(text: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Arquivo inválido: não é um backup do Life Hub.");
  }
  const raw = (parsed && typeof parsed === "object" && "data" in parsed ? (parsed as { data: unknown }).data : parsed) as Partial<StoredData> | null;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.goals)) throw new Error("Arquivo inválido: não é um backup do Life Hub.");
  window.localStorage.setItem(KEY, JSON.stringify({ ...empty(), ...raw }));
  markChanged();
}
