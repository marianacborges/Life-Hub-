/**
 * Junta três versões dos dados (a última sincronizada, a deste aparelho e a da nuvem)
 * sem perder o que foi feito em cada aparelho:
 * - listas com itens identificados (metas, hábitos, treinos, diário…) são juntadas item a item;
 *   adições dos dois lados entram, exclusões só valem se o outro lado não editou o item;
 * - valores simples (configurações, nome, aparência…) ficam com o lado que mudou;
 *   se os dois mudaram a mesma coisa, vale o mais recente.
 */

type Json = unknown;
type Rec = Record<string, Json>;

const isObj = (v: Json): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
/**
 * Texto do valor com as chaves dos objetos em ordem alfabética. O banco (jsonb) devolve os campos
 * em outra ordem; comparar sem isso faria dados iguais parecerem diferentes.
 */
export function stableStringify(v: Json): string {
  if (Array.isArray(v))
    return `[${v.map((x) => stableStringify(x === undefined ? null : x)).join(",")}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`)
      .join(",")}}`;
  return JSON.stringify(v) ?? "null";
}
export const sameData = (a: Json, b: Json) => stableStringify(a) === stableStringify(b);
const eq = sameData;

function itemKey(item: Json): string {
  if (isObj(item)) {
    if (typeof item["id"] === "string") return `id:${item["id"]}`;
    if (typeof item["habit_id"] === "string" && typeof item["day"] === "string")
      return `log:${item["habit_id"]}|${item["day"]}`;
  }
  return `json:${stableStringify(item)}`;
}

function isItemList(v: Json): v is Json[] {
  return Array.isArray(v) && v.every(isObj);
}

/** Regra para um valor simples. */
function pick(base: Json, local: Json, remote: Json, preferLocal: boolean): Json {
  if (eq(local, remote)) return local;
  if (eq(local, base)) return remote;
  if (eq(remote, base)) return local;
  return preferLocal ? local : remote;
}

function mergeList(
  base: Json[] | undefined,
  local: Json[] | undefined,
  remote: Json[] | undefined,
  preferLocal: boolean,
): Json[] {
  const b = new Map((base ?? []).map((x) => [itemKey(x), x]));
  const l = new Map((local ?? []).map((x) => [itemKey(x), x]));
  const r = new Map((remote ?? []).map((x) => [itemKey(x), x]));
  // Ordem: a do lado preferido, com os itens novos do outro lado no fim.
  const order = preferLocal ? [...l.keys(), ...r.keys()] : [...r.keys(), ...l.keys()];
  const out: Json[] = [];
  const seen = new Set<string>();
  for (const k of order) {
    if (seen.has(k)) continue;
    seen.add(k);
    const inB = b.has(k),
      inL = l.has(k),
      inR = r.has(k);
    if (inL && inR) out.push(pick(b.get(k), l.get(k), r.get(k), preferLocal));
    else if (inL) {
      // Só existe aqui: é novo, ou foi apagado no outro aparelho.
      if (!inB || !eq(l.get(k), b.get(k))) out.push(l.get(k));
    } else if (inR) {
      if (!inB || !eq(r.get(k), b.get(k))) out.push(r.get(k));
    }
  }
  return out;
}

export function mergeData<T extends object>(
  base: T | null | undefined,
  local: T,
  remote: T,
  preferLocal: boolean,
): T {
  const B = (base ?? {}) as Rec;
  const L = local as Rec;
  const R = remote as Rec;
  const out: Rec = {};
  for (const k of new Set([...Object.keys(L), ...Object.keys(R)])) {
    const bv = B[k],
      lv = L[k],
      rv = R[k];
    if (lv === undefined && rv === undefined) continue;
    const listy =
      (isItemList(lv) || lv === undefined) &&
      (isItemList(rv) || rv === undefined) &&
      (isItemList(bv) || bv === undefined);
    if (
      listy &&
      (lv !== undefined || rv !== undefined) &&
      (Array.isArray(lv) || Array.isArray(rv))
    ) {
      out[k] = mergeList(
        bv as Json[] | undefined,
        lv as Json[] | undefined,
        rv as Json[] | undefined,
        preferLocal,
      );
    } else {
      const v = pick(bv, lv, rv, preferLocal);
      if (v !== undefined) out[k] = v;
    }
  }
  return out as T;
}
