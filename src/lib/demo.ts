import "server-only";
import type { Character, Redemption, Vehicle, VipItem } from "./qbox";

/** PORTAL_DEMO=true in development: fake portal data so the pages can be previewed without a database. */
export const isDemo = () => process.env.NODE_ENV !== "production" && process.env.PORTAL_DEMO === "true";

export const DEMO_FIVEM_ID = "1";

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
  },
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
