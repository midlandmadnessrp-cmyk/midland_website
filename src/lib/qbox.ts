import "server-only";
import type { RowDataPacket } from "mysql2";
import { db, json } from "./db";
import { LOCAL_UNLINKED_ID, localPlayer } from "./session";
import { SITE_URL } from "./site";
import { DEMO_CHARACTERS, DEMO_COIN_HISTORY, DEMO_EXTRAS, DEMO_INVENTORY, DEMO_ITEMS, DEMO_ORDERS, DEMO_VEHICLES, isDemo } from "./demo";

/* ---------- Shapes ---------- */

export interface Character {
  citizenid: string;
  name: string;
  firstname: string;
  lastname: string;
  birthdate: string | null;
  nationality: string | null;
  phone: string | null;
  cash: number;
  bank: number;
  job: { name: string; label: string; grade: string; level: number; onduty: boolean; isboss: boolean };
  gang: { name: string; label: string; grade: string; level: number; isboss: boolean } | null;
  /** Active VIP perk from metadata.vip; expires is a unix timestamp. */
  vip: { tier: string; expires: number } | null;
  lastSeen: string | null;
  bloodtype: string | null;
  account: string | null;
  callsign: string | null;
  /** All 0-100. */
  vitals: { health: number; armour: number; hunger: number; thirst: number; stress: number };
  licences: { label: string; held: boolean }[];
}

export interface CharacterExtras {
  /** Other jobs and gangs from player_groups (the active ones are on the character). */
  groups: { name: string; label: string; type: string; level: number }[];
  properties: { id: number; name: string }[];
}

export interface InventoryItem {
  slot: number;
  label: string;
  count: number;
  detail: string | null;
  weapon: boolean;
}

export interface CoinEntry {
  id: number;
  delta: number;
  balance: number;
  reason: "tebex" | "redeem" | "refund" | "admin";
  note: string | null;
  createdAt: string;
}

export type VehicleState = "out" | "garaged" | "impounded";

export interface Vehicle {
  id: number;
  model: string;
  plate: string;
  garage: string | null;
  state: VehicleState;
  fuel: number;
  engine: number;
  body: number;
}

export type VipCategory = "perk" | "plate" | "vehicle";

export interface VipItem {
  id: string;
  name: string;
  description: string;
  category: VipCategory;
  price: number;
  image: string | null;
  stock: number | null;
  perPlayerLimit: number | null;
  /** What the bridge delivers, e.g. { type: "vehicle", model: "sultanrs" }. */
  payload: { type: string; [k: string]: unknown };
}

export interface Redemption {
  id: number;
  itemName: string;
  price: number;
  citizenid: string;
  status: "pending" | "processing" | "delivered" | "failed" | "refunded";
  error: string | null;
  createdAt: string;
}

/** Like query(), but a missing table or column counts as empty: schema.sql and the housing script are optional. */
async function optionalRows(sql: string, params: unknown[] = []): Promise<RowDataPacket[]> {
  try {
    const [rows] = await db().query<RowDataPacket[]>(sql, params);
    return rows;
  } catch (err) {
    if (["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"].includes((err as { code?: string }).code ?? "")) return [];
    throw err;
  }
}

/** "WEAPON_PISTOL" / "lockpick_advanced" -> "Pistol" / "Lockpick Advanced" */
const pretty = (s: string) =>
  s
    .replace(/^weapon_/i, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
const pct = (v: unknown, max: number) => Math.max(0, Math.min(100, Math.round(((Number(v) || 0) / max) * 100)));

/* ---------- Identity ---------- */

/**
 * Every Rockstar licence tied to a Cfx.re account. Qbox's `users` table stores the
 * `fivem:` identifier next to license/license2; mmrp_app_links is filled by the bridge on join
 * and covers older Qbox builds without that table.
 */
async function linkedIdentity(fivemId: string) {
  const licenses = new Set<string>();
  const userIds = new Set<number>();

  const links = await optionalRows("SELECT license, license2 FROM mmrp_app_links WHERE fivem_id = ?", [fivemId]);
  links.forEach((r) => [r.license, r.license2].forEach((l) => l && licenses.add(l)));

  try {
    const [users] = await db().query<RowDataPacket[]>("SELECT userId, license, license2 FROM users WHERE fivem = ?", [`fivem:${fivemId}`]);
    users.forEach((r) => {
      userIds.add(Number(r.userId));
      [r.license, r.license2].forEach((l) => l && licenses.add(l));
    });
  } catch (err) {
    if ((err as { code?: string }).code !== "ER_NO_SUCH_TABLE") throw err;
  }

  return { licenses: [...licenses], userIds: [...userIds] };
}

/* ---------- Characters ---------- */

type CharInfo = { firstname?: string; lastname?: string; birthdate?: string; nationality?: string; phone?: string; account?: string };
type Money = { cash?: number; bank?: number };
type Job = { name?: string; label?: string; onduty?: boolean; isboss?: boolean; grade?: { name?: string; level?: number } };
/** `vip` is written by mmrp_app_bridge when a VIP perk is redeemed. */
type Meta = {
  vip?: { tier?: string; expires?: number };
  health?: number;
  armor?: number;
  hunger?: number;
  thirst?: number;
  stress?: number;
  bloodtype?: string;
  callsign?: string;
  licences?: Record<string, unknown>;
};

function toCharacter(r: RowDataPacket): Character {
  const info = json<CharInfo>(r.charinfo, {});
  const money = json<Money>(r.money, {});
  const job = json<Job>(r.job, {});
  const gang = json<Job>(r.gang, {});
  const meta = json<Meta>(r.metadata, {});
  const first = info.firstname?.trim() || "Unknown";
  const last = info.lastname?.trim() || "";

  return {
    citizenid: r.citizenid,
    name: `${first} ${last}`.trim(),
    firstname: first,
    lastname: last,
    birthdate: info.birthdate ?? null,
    nationality: info.nationality ?? null,
    phone: info.phone ?? null,
    cash: Number(money.cash) || 0,
    bank: Number(money.bank) || 0,
    job: {
      name: job.name ?? "unemployed",
      label: job.label ?? "Civilian",
      grade: job.grade?.name ?? "Freelancer",
      level: Number(job.grade?.level) || 0,
      onduty: Boolean(job.onduty),
      isboss: Boolean(job.isboss),
    },
    gang:
      gang.name && gang.name !== "none"
        ? { name: gang.name, label: gang.label ?? gang.name, grade: gang.grade?.name ?? "Member", level: Number(gang.grade?.level) || 0, isboss: Boolean(gang.isboss) }
        : null,
    vip: meta.vip?.tier && Number(meta.vip.expires) * 1000 > Date.now() ? { tier: String(meta.vip.tier), expires: Number(meta.vip.expires) } : null,
    lastSeen: r.last_updated ?? null,
    bloodtype: meta.bloodtype ?? null,
    account: info.account ?? null,
    callsign: meta.callsign && !/^no callsign$/i.test(meta.callsign) ? meta.callsign : null,
    vitals: {
      health: pct((Number(meta.health ?? 200) || 100) - 100, 100), // GTA health runs from 100 (dead) to 200
      armour: pct(meta.armor, 100),
      hunger: pct(meta.hunger ?? 100, 100),
      thirst: pct(meta.thirst ?? 100, 100),
      stress: pct(meta.stress, 100),
    },
    licences: Object.entries(meta.licences ?? {}).map(([k, v]) => ({ label: k.toLowerCase() === "id" ? "ID" : pretty(k), held: Boolean(v) })),
  };
}

export async function getCharacters(fivemId: string): Promise<Character[]> {
  if (isDemo()) return DEMO_CHARACTERS;
  if (fivemId === LOCAL_UNLINKED_ID) {
    const local = localPlayer(SITE_URL);
    if (!local?.citizenid) return [];
    const [rows] = await db().query<RowDataPacket[]>("SELECT citizenid, charinfo, money, job, gang, metadata, last_updated FROM players WHERE citizenid = ?", [local.citizenid]);
    return rows.map(toCharacter);
  }
  const { licenses, userIds } = await linkedIdentity(fivemId);
  const where: string[] = [];
  const params: unknown[] = [];
  if (licenses.length) (where.push("license IN (?)"), params.push(licenses));
  if (userIds.length) (where.push("userId IN (?)"), params.push(userIds));

  const find = async (w: string[], p: unknown[]) => {
    const [rows] = await db().query<RowDataPacket[]>(
      `SELECT citizenid, charinfo, money, job, gang, metadata, last_updated FROM players WHERE ${w.join(" OR ")} ORDER BY last_updated DESC`,
      p,
    );
    return rows;
  };

  let rows: RowDataPacket[];
  try {
    // players.fivem is filled by qbx_core/server/identifiers.lua.
    rows = await find(["fivem = ?", ...where], [`fivem:${fivemId}`, ...params]);
  } catch (err) {
    // That file isn't installed yet: fall back to the licence lookup.
    if ((err as { code?: string }).code !== "ER_BAD_FIELD_ERROR") throw err;
    rows = where.length ? await find(where, params) : [];
  }
  return rows.map(toCharacter);
}

/** Extra jobs/gangs and owned homes. Only call with a citizenid that belongs to the logged-in player. */
export async function getExtras(c: Character): Promise<CharacterExtras> {
  if (isDemo()) return DEMO_EXTRAS;
  const [groups, properties] = await Promise.all([
    optionalRows("SELECT `group`, type, grade FROM player_groups WHERE citizenid = ? ORDER BY type DESC, `group`", [c.citizenid]),
    optionalRows("SELECT id, property_name FROM properties WHERE owner = ? ORDER BY id", [c.citizenid]),
  ]);
  return {
    groups: groups
      .filter((g) => g.group !== (g.type === "gang" ? c.gang?.name : c.job.name))
      .map((g) => ({ name: g.group, label: pretty(g.group), type: g.type, level: Number(g.grade) || 0 })),
    properties: properties.map((p) => ({ id: Number(p.id), name: p.property_name || `Property ${p.id}` })),
  };
}

/** ox_inventory saves what a character carries in players.inventory. */
export async function getInventory(citizenid: string): Promise<InventoryItem[]> {
  if (isDemo()) return DEMO_INVENTORY;
  const [rows] = await db().query<RowDataPacket[]>("SELECT inventory FROM players WHERE citizenid = ?", [citizenid]);
  type Slot = { slot?: number; name?: string; count?: number; metadata?: { label?: string; ammo?: number; durability?: number; plate?: string } };
  const slots = Object.values(json<Slot[] | Record<string, Slot>>(rows[0]?.inventory, []));
  return slots
    .filter((s) => s?.name)
    .map((s, i) => {
      const m = s.metadata ?? {};
      const weapon = /^weapon_/i.test(s.name!);
      // Some items keep a "breaks at" timestamp in durability, so only show real percentages.
      const wear = typeof m.durability === "number" && m.durability <= 100 ? `Condition ${Math.round(m.durability)}%` : "";
      const detail = [weapon && m.ammo != null ? `Ammo ${m.ammo}` : "", m.plate ? `Plate ${m.plate}` : "", wear].filter(Boolean).join(" · ");
      return { slot: Number(s.slot) || i + 1, label: String(m.label || pretty(s.name!)), count: Number(s.count) || 1, detail: detail || null, weapon };
    })
    .sort((a, b) => a.slot - b.slot);
}

/* ---------- Garage ---------- */

const STATES: Record<number, VehicleState> = { 0: "out", 1: "garaged", 2: "impounded" };

export async function getVehicles(citizenid: string): Promise<Vehicle[]> {
  if (isDemo()) return citizenid === DEMO_CHARACTERS[0].citizenid ? DEMO_VEHICLES : DEMO_VEHICLES.slice(3);
  const [rows] = await db().query<RowDataPacket[]>(
    "SELECT id, vehicle, plate, garage, fuel, engine, body, state FROM player_vehicles WHERE citizenid = ? ORDER BY vehicle",
    [citizenid],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    model: String(r.vehicle ?? "unknown"),
    plate: String(r.plate ?? "").trim(),
    garage: r.garage ?? null,
    state: STATES[Number(r.state)] ?? "out",
    fuel: pct(r.fuel ?? 100, 100),
    engine: pct(r.engine ?? 1000, 1000),
    body: pct(r.body ?? 1000, 1000),
  }));
}

/* ---------- Coins & VIP store ---------- */

export async function getCoinBalance(fivemId: string): Promise<number> {
  if (isDemo()) return 1850;
  const rows = await optionalRows("SELECT balance FROM mmrp_coin_wallets WHERE fivem_id = ?", [fivemId]);
  return Number(rows[0]?.balance) || 0;
}

export async function getCoinHistory(fivemId: string, limit = 10): Promise<CoinEntry[]> {
  if (isDemo()) return DEMO_COIN_HISTORY;
  const rows = await optionalRows("SELECT id, delta, balance_after, reason, note, created_at FROM mmrp_coin_ledger WHERE fivem_id = ? ORDER BY id DESC LIMIT ?", [fivemId, limit]);
  return rows.map((r) => ({ id: Number(r.id), delta: Number(r.delta), balance: Number(r.balance_after), reason: r.reason, note: r.note ?? null, createdAt: r.created_at }));
}

export async function getVipItems(): Promise<VipItem[]> {
  if (isDemo()) return DEMO_ITEMS;
  const rows = await optionalRows(
    "SELECT id, name, description, category, price, image, stock, per_player_limit, payload FROM mmrp_vip_items WHERE active = 1 ORDER BY sort_order, price",
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? "",
    category: r.category,
    price: Number(r.price),
    image: r.image ?? null,
    stock: r.stock == null ? null : Number(r.stock),
    perPlayerLimit: r.per_player_limit == null ? null : Number(r.per_player_limit),
    payload: json(r.payload, { type: "unknown" }),
  }));
}

export async function getRedemptions(fivemId: string, limit = 8): Promise<Redemption[]> {
  if (isDemo()) return DEMO_ORDERS;
  const rows = await optionalRows(
    "SELECT id, item_name, price, citizenid, status, error, created_at FROM mmrp_vip_redemptions WHERE fivem_id = ? ORDER BY id DESC LIMIT ?",
    [fivemId, limit],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    itemName: r.item_name,
    price: Number(r.price),
    citizenid: r.citizenid,
    status: r.status,
    error: r.error ?? null,
    createdAt: r.created_at,
  }));
}

/** GTA plates: up to 8 characters, letters, digits and spaces. */
export const PLATE_RE = /^[A-Z0-9 ]{1,8}$/;
export const normalisePlate = (p: string) => p.toUpperCase().replace(/\s+/g, " ").trim();
