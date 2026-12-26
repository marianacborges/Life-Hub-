import { addDaysISO } from "./inbox-dates";
import { isReminderList, type StoredChecklist } from "./checklists";
import { upsertItem, removeItem } from "./planner";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/**
 * Caixa de entrada do Painel: a pessoa escreve uma frase e o app decide para onde ela vai.
 *
 * - Com data ou horário ("sexta", "amanhã às 15h", "dia 10", "10/01") → Agenda, naquele dia.
 * - "ler …" → Leituras (lista do que quero ler).
 * - "comprar …" → a lista de compras (ou uma lista com o nome escrito depois de #).
 * - "#nome …" → a lista (ou lista de lembretes) com esse nome.
 * - "pagar, ligar, cancelar, renovar…" → Lembretes.
 * - "estudar, revisar, treinar, fazer…" → Agenda de hoje.
 * - Sem palavra-chave → Lembretes.
 * Tudo aqui é puro (fácil de testar); `saveInbox` grava e devolve um recibo para desfazer.
 */

export type InboxDest =
  | { kind: "agenda"; date: string; time: string | null; area: string | null }
  | { kind: "lembrete"; listId: string | null; listTitle: string }
  | { kind: "lista"; listId: string | null; listTitle: string }
  | { kind: "leitura" };

export interface InboxPlan {
  title: string;
  dest: InboxDest;
  /** Explica em uma frase por que foi para lá. */
  reason: string;
}

export interface InboxContext {
  today: string;
  lists: StoredChecklist[];
  areas: { id: string; label: string }[];
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const KEYWORDS = {
  leitura: ["ler", "reler"],
  compra: ["comprar"],
  lembrete: [
    "pagar",
    "ligar",
    "cancelar",
    "renovar",
    "lembrar",
    "devolver",
    "responder",
    "mandar",
    "enviar",
    "marcar",
    "agendar",
    "buscar",
    "levar",
    "retirar",
    "assinar",
    "avisar",
    "trocar",
  ],
  agenda: [
    "estudar",
    "revisar",
    "treinar",
    "fazer",
    "terminar",
    "escrever",
    "entregar",
    "gravar",
    "postar",
    "limpar",
    "arrumar",
    "organizar",
    "preparar",
    "ir",
  ],
} as const;

const AREA_HINTS: { words: string[]; area: RegExp }[] = [
  {
    words: ["estudar", "revisar", "prova", "aula", "faculdade", "trabalho", "reuniao", "entregar"],
    area: /estud|carreira|facul|trabalh/,
  },
  {
    words: ["treinar", "academia", "medico", "dentista", "consulta", "corrida", "exame", "terapia"],
    area: /saude/,
  },
  { words: ["pagar", "banco", "fatura", "boleto", "conta", "pix"], area: /financ/ },
];

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const pad = (n: number) => String(n).padStart(2, "0");
const CONNECTOR = "(?:(?:na|no|nesta|neste|nessa|nesse|proxima|proximo|para|pra|ate|em|de)\\s+)*";

/** Acha data e horário na frase. Devolve o que achou e a frase sem esses pedaços. */
export function findWhen(
  text: string,
  today: string,
): { date: string | null; time: string | null; rest: string } {
  let rest = ` ${text} `;
  const n = () => norm(rest);
  let date: string | null = null;
  let time: string | null = null;
  const cut = (re: RegExp) => {
    const m = re.exec(n());
    if (!m) return null;
    rest = rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length);
    return m;
  };

  // horário: "às 15h", "as 9", "15h30", "15:30", "15h"
  const t =
    cut(new RegExp(`\\s(?:as|a partir das)\\s+(\\d{1,2})(?:[:h](\\d{2}))?h?\\b`)) ??
    cut(/\s(\d{1,2})(?::(\d{2})|h(\d{2})?)(?=\s)/);
  if (t) {
    const h = Number(t[1]);
    const min = Number(t[2] ?? t[3] ?? 0);
    if (h < 24 && min < 60) time = `${pad(h)}:${pad(min)}`;
  }

  // data
  let m: RegExpExecArray | null;
  if ((m = cut(new RegExp(`\\s${CONNECTOR}depois de amanha(?=\\s)`)))) date = addDaysISO(today, 2);
  else if ((m = cut(new RegExp(`\\s${CONNECTOR}amanha(?=\\s)`)))) date = addDaysISO(today, 1);
  else if ((m = cut(new RegExp(`\\s${CONNECTOR}hoje(?=\\s)`)))) date = today;
  else if ((m = cut(/\s(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/))) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Number(today.slice(0, 4));
    let iso = `${y}-${pad(mo)}-${pad(d)}`;
    if (!m[3] && iso < today) iso = `${++y}-${pad(mo)}-${pad(d)}`;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) date = iso;
  } else if ((m = cut(new RegExp(`\\s${CONNECTOR}dia\\s+(\\d{1,2})(?=\\s)`)))) {
    const d = Number(m[1]);
    let y = Number(today.slice(0, 4));
    let mo = Number(today.slice(5, 7));
    if (d < Number(today.slice(8, 10))) {
      mo += 1;
      if (mo > 12) {
        mo = 1;
        y += 1;
      }
    }
    if (d >= 1 && d <= 31) date = `${y}-${pad(mo)}-${pad(d)}`;
  } else {
    const re = new RegExp(`\\s${CONNECTOR}(${WEEKDAYS.join("|")})(?:-feira)?(?=\\s)`);
    if ((m = cut(re))) {
      const target = WEEKDAYS.indexOf(m[1]!);
      const now = new Date(`${today}T12:00:00Z`).getUTCDay();
      date = addDaysISO(today, (target - now + 7) % 7);
    }
  }
  if (time && !date) date = today;
  return { date, time, rest: rest.replace(/\s+/g, " ").trim() };
}

const capital = (s: string) => (s ? s[0]!.toLocaleUpperCase("pt-BR") + s.slice(1) : s);

function areaFor(words: string[], areas: InboxContext["areas"]): string | null {
  for (const h of AREA_HINTS)
    if (h.words.some((w) => words.includes(w)))
      return areas.find((a) => h.area.test(norm(a.label)))?.id ?? null;
  return null;
}

/** Decide para onde a frase vai (sem gravar nada). */
export function planInbox(text: string, ctx: InboxContext): InboxPlan | null {
  const raw = text.trim().replace(/\s+/g, " ");
  if (!raw) return null;

  // "#nome" escolhe a lista pelo nome
  let tagged: StoredChecklist | undefined;
  let body = raw;
  const tag = /(^|\s)#([^\s#]+)/.exec(raw);
  if (tag) {
    const want = norm(tag[2]!);
    tagged = ctx.lists.find((l) => norm(l.title).replace(/\s+/g, "").startsWith(want));
    body = (raw.slice(0, tag.index) + " " + raw.slice(tag.index + tag[0].length))
      .replace(/\s+/g, " ")
      .trim();
  }

  const when = findWhen(body, ctx.today);
  const words = norm(when.rest)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const first = words[0] ?? "";
  const reminders = ctx.lists.filter(isReminderList);
  const toReminders = (title: string, reason: string): InboxPlan => ({
    title: capital(title),
    dest: {
      kind: "lembrete",
      listId: reminders[0]?.id ?? null,
      listTitle: reminders[0]?.title ?? "Lembretes",
    },
    reason,
  });

  if (tagged && !when.date) {
    const title = capital(when.rest);
    return isReminderList(tagged)
      ? {
          title,
          dest: { kind: "lembrete", listId: tagged.id, listTitle: tagged.title },
          reason: `#${tag![2]} escolhe a lista “${tagged.title}”`,
        }
      : {
          title,
          dest: { kind: "lista", listId: tagged.id, listTitle: tagged.title },
          reason: `#${tag![2]} escolhe a lista “${tagged.title}”`,
        };
  }
  if (when.date)
    return {
      title: capital(when.rest),
      dest: { kind: "agenda", date: when.date, time: when.time, area: areaFor(words, ctx.areas) },
      reason: when.time ? "tem dia e horário: vai para a agenda" : "tem data: vai para a agenda",
    };
  if ((KEYWORDS.leitura as readonly string[]).includes(first)) {
    const title = when.rest.replace(/^\S+\s+/, "").replace(/^(o |a )?livro\s+/i, "");
    return {
      title: capital(title),
      dest: { kind: "leitura" },
      reason: `“${first}” vai para Leituras`,
    };
  }
  if ((KEYWORDS.compra as readonly string[]).includes(first)) {
    const shop = ctx.lists.find((l) => !isReminderList(l) && /compra|mercado/.test(norm(l.title)));
    return {
      title: capital(when.rest.replace(/^\S+\s+/, "")),
      dest: { kind: "lista", listId: shop?.id ?? null, listTitle: shop?.title ?? "Compras" },
      reason: "“comprar” vai para a lista de compras",
    };
  }
  if ((KEYWORDS.lembrete as readonly string[]).includes(first))
    return toReminders(when.rest, `“${first}” vai para Lembretes`);
  if ((KEYWORDS.agenda as readonly string[]).includes(first))
    return {
      title: capital(when.rest),
      dest: { kind: "agenda", date: ctx.today, time: null, area: areaFor(words, ctx.areas) },
      reason: `“${first}” vira tarefa de hoje na agenda`,
    };
  return toReminders(when.rest, "sem palavra-chave: vai para Lembretes");
}

/** O que foi criado, para poder desfazer. */
export type InboxReceipt =
  | { kind: "agenda"; id: string }
  | { kind: "lista"; listId: string; itemId: string; createdList: boolean }
  | { kind: "leitura"; id: string };

export function applyInbox(d: StoredData, plan: InboxPlan): InboxReceipt {
  const dest = plan.dest;
  if (dest.kind === "agenda") {
    const id = upsertItem(d, {
      date: dest.date,
      title: plan.title,
      time: dest.time,
      notes: "",
      area: dest.area,
    });
    return { kind: "agenda", id };
  }
  if (dest.kind === "leitura") {
    d.book_tbr ??= [];
    const id = newId();
    d.book_tbr.push({
      id,
      title: plan.title,
      author: "",
      genre: "Outros",
      priority: "media",
      read: false,
      created_at: nowISO(),
    });
    return { kind: "leitura", id };
  }
  d.checklists ??= [];
  let list = dest.listId ? d.checklists.find((l) => l.id === dest.listId) : undefined;
  let createdList = false;
  if (!list) {
    list = {
      id: newId(),
      title: dest.listTitle,
      kind: "reset",
      ...(dest.kind === "lembrete" ? { group: "lembretes" as const } : {}),
      items: [],
      created_at: nowISO(),
    };
    d.checklists.unshift(list);
    createdList = true;
  }
  const itemId = newId();
  list.items.push({ id: itemId, text: plan.title, done: false, done_on: null });
  return { kind: "lista", listId: list.id, itemId, createdList };
}

export function undoInbox(d: StoredData, r: InboxReceipt): void {
  if (r.kind === "agenda") removeItem(d, r.id);
  else if (r.kind === "leitura") d.book_tbr = (d.book_tbr ?? []).filter((t) => t.id !== r.id);
  else {
    const list = (d.checklists ?? []).find((l) => l.id === r.listId);
    if (!list) return;
    list.items = list.items.filter((i) => i.id !== r.itemId);
    if (r.createdList && list.items.length === 0)
      d.checklists = (d.checklists ?? []).filter((l) => l.id !== r.listId);
  }
}

const KEYS = [["planner-items"], ["checklists"], ["book-tbr"]];
const refresh = () =>
  Promise.all(KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

export async function saveInbox(plan: InboxPlan): Promise<InboxReceipt> {
  let receipt: InboxReceipt | undefined;
  writeData((d) => {
    receipt = applyInbox(d, plan);
  });
  await refresh();
  return receipt!;
}

export async function undoInboxSave(r: InboxReceipt): Promise<void> {
  writeData((d) => undoInbox(d, r));
  await refresh();
}

export const inboxContext = (today: string, areas: InboxContext["areas"]): InboxContext => ({
  today,
  lists: readData().checklists ?? [],
  areas,
});
