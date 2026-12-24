import "server-only";
import type { Character, CharacterExtras, CoinEntry, InventoryItem, Redemption, Vehicle, VipItem } from "./qbox";

/** PORTAL_DEMO=true in development: fake portal data so the pages can be previewed without a database. */
export const isDemo = () => process.env.NODE_ENV !== "production" && process.env.PORTAL_DEMO === "true";

export const DEMO_FIVEM_ID = "1";

const DEMO_LIFE = {
  bloodtype: "O+",
  account: "UK01MMRP123456",
  callsign: null,
  vitals: { health: 92, armour: 40, hunger: 71, thirst: 55, stress: 18 },
  licences: [
    { label: "ID", held: true },
    { label: "Driver", held: true },
    { label: "Weapon", held: false },
  ],
};

export const DEMO_CHARACTERS: Character[] = [
  {
    citizenid: "MMR48213",
    name: "Tommy Shelby",
    firstname: "Tommy",
    lastname: "Shelby",
    birthdate: "1994-03-12",
    nationality: "British",
    phone: "07700 900461",
    cash: 4250,
    bank: 182400,
    job: { name: "mechanic", label: "Midland Customs", grade: "Lead Mechanic", level: 3, onduty: true, isboss: false },
    gang: { name: "peaky", label: "Peaky Blinders", grade: "Lieutenant", level: 2, isboss: false },
    vip: { tier: "Gold", expires: Math.floor(Date.now() / 1000) + 86400 * 21 },
    lastSeen: new Date().toISOString().slice(0, 19).replace("T", " "),
    ...DEMO_LIFE,
  },
  {
    citizenid: "MMR77102",
    name: "Grace Burgess",
    firstname: "Grace",
    lastname: "Burgess",
    birthdate: "1997-08-30",
    nationality: "Irish",
    phone: "07700 900112",
    cash: 820,
    bank: 36500,
    job: { name: "police", label: "Midland Police", grade: "Sergeant", level: 2, onduty: false, isboss: false },
    gang: null,
    vip: null,
    lastSeen: "2026-12-01 21:14:00",
    ...DEMO_LIFE,
  },
];

export const DEMO_EXTRAS: CharacterExtras = {
  groups: [{ name: "taxi", label: "Taxi", type: "job", level: 1 }],
  properties: [{ id: 1, name: "Grove Street 12" }],
};

export const DEMO_INVENTORY: InventoryItem[] = [
  { slot: 1, label: "Phone", count: 1, detail: null, weapon: false },
  { slot: 2, label: "Water", count: 4, detail: null, weapon: false },
  { slot: 3, label: "Pistol", count: 1, detail: "Ammo 12", weapon: true },
];

export const DEMO_COIN_HISTORY: CoinEntry[] = [
  { id: 2, delta: -1000, balance: 1850, reason: "redeem", note: "VIP Gold (30 days)", createdAt: "2026-12-06 19:02:00" },
  { id: 1, delta: 2850, balance: 2850, reason: "tebex", note: null, createdAt: "2026-12-05 12:00:00" },
];

export const DEMO_VEHICLES: Vehicle[] = [
  { id: 1, model: "sultanrs", plate: "SHELBY 1", garage: "pillboxgarage", state: "garaged", fuel: 86, engine: 97, body: 92 },
  { id: 2, model: "comet6", plate: "MM 24 RP", garage: "legion_square", state: "out", fuel: 41, engine: 74, body: 58 },
  { id: 3, model: "kuruma", plate: "BRUMMIE", garage: "impound_lot", state: "impounded", fuel: 12, engine: 23, body: 18 },
  { id: 4, model: "baller7", plate: "GRC 007", garage: "pillboxgarage", state: "garaged", fuel: 100, engine: 100, body: 100 },
];

export const DEMO_ITEMS: VipItem[] = [
  { id: "vip-silver-30", name: "VIP Silver (30 days)", description: "Silver tag, priority queue and a monthly bank bonus for 30 days.", category: "perk", price: 500, image: null, stock: null, perPlayerLimit: null, payload: { type: "vip" } },
  { id: "vip-gold-30", name: "VIP Gold (30 days)", description: "Everything in Silver plus Gold-only perks for 30 days.", category: "perk", price: 1000, image: null, stock: null, perPlayerLimit: null, payload: { type: "vip" } },
  { id: "custom-plate", name: "Custom Plate", description: "Put your own text on any vehicle you own. Up to 8 characters.", category: "plate", price: 750, image: null, stock: null, perPlayerLimit: null, payload: { type: "plate" } },
  { id: "veh-sultanrs", name: "Sultan RS", description: "Delivered straight to your garage.", category: "vehicle", price: 2500, image: null, stock: 12, perPlayerLimit: 1, payload: { type: "vehicle" } },
];

export const DEMO_ORDERS: Redemption[] = [
  { id: 1042, itemName: "VIP Gold (30 days)", price: 1000, citizenid: "MMR48213", status: "delivered", error: null, createdAt: "2026-12-06 19:02:00" },
  { id: 1043, itemName: "Custom Plate", price: 750, citizenid: "MMR48213", status: "pending", error: null, createdAt: "2026-12-08 17:40:00" },
];
