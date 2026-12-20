import { useEffect, useState } from "react";
import { queryOptions } from "@tanstack/react-query";
import { readData, writeData, nowISO, type StoredData } from "./store";
import { queryClient } from "./query-client";
import { connectedUserId, supabaseClient } from "./cloud-sync";

/**
 * Foto do dia (Diário → Foto do dia): uma foto por dia, com uma legenda opcional.
 *
 * - O que vai no store (e sincroniza como o resto): `day_photos`, uma entrada pequena por dia
 *   (id = AAAA-MM-DD), com `v` = versão da foto (muda a cada troca) e a legenda.
 * - A foto em si NÃO vai no store (seria pesado demais): fica no IndexedDB do aparelho e, com a
 *   conta conectada, no Storage do Supabase em `<conta>/<dia>-<v>.jpg` (bucket privado
 *   `fotos-do-dia`, cada conta só acessa a própria pasta). Outro aparelho vê a nova `v` pela
 *   sincronização e baixa a foto.
 * - Sem internet: salva no aparelho e envia depois (fila em localStorage).
 */

export interface DayPhoto {
  /** Dia, AAAA-MM-DD. */
  id: string;
  /** Versão da foto; null = só legenda, sem foto. */
  v: string | null;
  caption?: string | undefined;
  updated_at: string;
}

const BUCKET = "fotos-do-dia";
const MAX_SIDE = 1080;

/* ------------------------------ regras puras ------------------------------ */

const list = (d: StoredData): DayPhoto[] => (d.day_photos ??= []);

export function setDayPhoto(d: StoredData, day: string, v: string): string | null {
  const all = list(d);
  const cur = all.find((p) => p.id === day);
  const old = cur?.v ?? null;
  if (cur) Object.assign(cur, { v, updated_at: nowISO() });
  else all.push({ id: day, v, updated_at: nowISO() });
  return old;
}

export function setDayCaption(d: StoredData, day: string, caption: string): void {
  const text = caption.trim().slice(0, 60);
  const all = list(d);
  const cur = all.find((p) => p.id === day);
  if (cur) {
    cur.caption = text || undefined;
    cur.updated_at = nowISO();
    if (!cur.v && !text) d.day_photos = all.filter((p) => p.id !== day);
  } else if (text) all.push({ id: day, v: null, caption: text, updated_at: nowISO() });
}

/** Tira a foto do dia; a legenda fica, se existir. Devolve a versão que saiu. */
export function clearDayPhoto(d: StoredData, day: string): string | null {
  const all = list(d);
  const cur = all.find((p) => p.id === day);
  if (!cur) return null;
  const old = cur.v;
  if (cur.caption) Object.assign(cur, { v: null, updated_at: nowISO() });
  else d.day_photos = all.filter((p) => p.id !== day);
  return old;
}

/** Semanas do mês começando na segunda; null nas casas fora do mês. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const pad = (n: number) => String(n).padStart(2, "0");
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = domingo
  const lead = (first + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 1; i <= days; i++) cells.push(`${year}-${pad(month)}-${pad(i)}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/* --------------------------- fotos no aparelho --------------------------- */

const blobKey = (day: string, v: string) => `${day}|${v}`;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("life-hub-fotos", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("fotos");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Não foi possível abrir as fotos."));
  });
}

async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction("fotos", mode);
    const req = fn(tx.objectStore("fotos"));
    tx.oncomplete = () => resolve(req.result as T);
    tx.onerror = () => reject(tx.error ?? new Error("Não foi possível guardar a foto."));
  }).finally(() => db.close());
}

const getBlob = (key: string) => idb<Blob | undefined>("readonly", (s) => s.get(key));
const putBlob = (key: string, b: Blob) => idb<IDBValidKey>("readwrite", (s) => s.put(b, key));
const delBlob = (key: string) => idb<undefined>("readwrite", (s) => s.delete(key));

/* ------------------------------ fila de envio ------------------------------ */

const PENDING_UP = "life-hub:fotos-enviar";
const PENDING_DEL = "life-hub:fotos-apagar";
const readQueue = (k: string): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(k) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const writeQueue = (k: string, keys: string[]) =>
  localStorage.setItem(k, JSON.stringify([...new Set(keys)]));
const remotePath = (uid: string, key: string) => `${uid}/${key.replace("|", "-")}.jpg`;

let flushing: Promise<void> | null = null;
/** Envia as fotos pendentes e apaga as trocadas. Sem conta ou sem internet, tenta de novo depois. */
export function flushPhotoQueue(): Promise<void> {
  flushing ??= (async () => {
    const uid = connectedUserId();
    if (!uid || !navigator.onLine) return;
    const storage = supabaseClient().storage.from(BUCKET);
    for (const key of readQueue(PENDING_UP)) {
      const blob = await getBlob(key).catch(() => undefined);
      if (blob) {
        const { error } = await storage.upload(remotePath(uid, key), blob, {
          upsert: true,
          contentType: "image/jpeg",
        });
        if (error) continue;
      }
      writeQueue(
        PENDING_UP,
        readQueue(PENDING_UP).filter((k) => k !== key),
      );
    }
    const dels = readQueue(PENDING_DEL);
    if (dels.length) {
      const { error } = await storage.remove(dels.map((k) => remotePath(uid, k)));
      if (!error)
        writeQueue(
          PENDING_DEL,
          readQueue(PENDING_DEL).filter((k) => !dels.includes(k)),
        );
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/* ------------------------------ imagem ------------------------------ */

/** Diminui a foto (lado maior até 1080 px) e grava em JPEG, para caber bem no aparelho e na nuvem. */
export async function prepareImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Não foi possível abrir essa imagem.");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível preparar a foto.");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Não foi possível preparar a foto."))),
      "image/jpeg",
      0.82,
    ),
  );
}

/* --------------------------- consultas e gravações --------------------------- */

export function dayPhotosQueryOptions() {
  return queryOptions({
    queryKey: ["day-photos"],
    queryFn: async () => readData().day_photos ?? [],
  });
}

const refresh = () => queryClient.invalidateQueries({ queryKey: ["day-photos"] });

export async function saveDayPhoto(day: string, file: File): Promise<void> {
  const blob = await prepareImage(file);
  const v = crypto.randomUUID().slice(0, 8);
  const key = blobKey(day, v);
  await putBlob(key, blob);
  let old = null as string | null;
  writeData((d) => {
    old = setDayPhoto(d, day, v);
  });
  writeQueue(PENDING_UP, [...readQueue(PENDING_UP), key]);
  if (old) await forget(day, old);
  await refresh();
  void flushPhotoQueue();
}

export async function removeDayPhoto(day: string): Promise<void> {
  let old = null as string | null;
  writeData((d) => {
    old = clearDayPhoto(d, day);
  });
  if (old) await forget(day, old);
  await refresh();
  void flushPhotoQueue();
}

export async function saveDayCaption(day: string, caption: string): Promise<void> {
  writeData((d) => setDayCaption(d, day, caption));
  await refresh();
}

/** Apaga a versão antiga no aparelho e marca para apagar na nuvem. */
async function forget(day: string, v: string) {
  const key = blobKey(day, v);
  await delBlob(key).catch(() => undefined);
  writeQueue(
    PENDING_UP,
    readQueue(PENDING_UP).filter((k) => k !== key),
  );
  writeQueue(PENDING_DEL, [...readQueue(PENDING_DEL), key]);
}

/** Endereço para mostrar a foto: do aparelho ou, se faltar, baixada da nuvem e guardada. */
export function usePhotoUrl(day: string, v: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!v) return;
    let alive = true;
    let made: string | null = null;
    const key = blobKey(day, v);
    void (async () => {
      let blob = await getBlob(key).catch(() => undefined);
      const uid = connectedUserId();
      if (!blob && uid) {
        const { data } = await supabaseClient().storage.from(BUCKET).download(remotePath(uid, key));
        if (data) {
          blob = data;
          await putBlob(key, data).catch(() => undefined);
        }
      }
      if (blob && alive) {
        made = URL.createObjectURL(blob);
        setUrl(made);
      }
    })();
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [day, v]);
  return url;
}
