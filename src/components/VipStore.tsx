"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useBasket } from "./BasketProvider";
import { CarIcon, CloseIcon, CoinIcon, CrownIcon, LockIcon, TagIcon, UserIcon } from "./Icons";
import { coins } from "@/lib/format";
import type { VipCategory, VipItem } from "@/lib/qbox";

type PlateVehicle = { id: number; model: string; plate: string };

interface Props {
  items: VipItem[];
  /** null when not logged in / no character: catalogue is read-only. */
  balance: number | null;
  citizenid: string | null;
  characterName: string | null;
  /** Garaged vehicles that can take a custom plate. */
  vehicles: PlateVehicle[];
}

const CATS: { id: VipCategory | "all"; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "perk", label: "VIP Perks" },
  { id: "plate", label: "Custom Plates" },
  { id: "vehicle", label: "Vehicles" },
];

const ICON: Record<VipCategory, React.ReactNode> = {
  perk: <CrownIcon className="h-6 w-6" />,
  plate: <TagIcon className="h-6 w-6" />,
  vehicle: <CarIcon className="h-6 w-6" />,
};

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function VipStore({ items, balance, citizenid, characterName, vehicles }: Props) {
  const router = useRouter();
  const { toast } = useBasket();
  const [cat, setCat] = useState<VipCategory | "all">("all");
  const [picked, setPicked] = useState<VipItem | null>(null);
  const [key, setKey] = useState("");
  const [vehicleId, setVehicleId] = useState<number | "">("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);

  const shown = useMemo(() => (cat === "all" ? items : items.filter((i) => i.category === cat)), [cat, items]);
  const canRedeem = balance !== null && citizenid !== null;

  const open = (item: VipItem) => {
    setPicked(item);
    setKey(newKey()); // one key per attempt: retries of the same confirm can't double-charge
    setVehicleId(vehicles[0]?.id ?? "");
    setPlate("");
  };

  const redeem = async () => {
    if (!picked || !citizenid) return;
    setBusy(true);
    const res = await fetch("/api/vip/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: picked.id, citizenid, key, vehicleId: vehicleId || undefined, plate: plate || undefined }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) return toast(data.error ?? "Couldn't place that order.", "err");

    if (data.delivery === "delivered") toast(`${picked.name} delivered to ${characterName}!`);
    else if (data.delivery === "refunded") toast(`${picked.name} couldn't be delivered. Your coins were refunded.`, "err");
    else toast(`Order placed. ${picked.name} arrives next time ${characterName} is in the city.`);
    setPicked(null);
    router.refresh();
  };

  const isPlate = picked?.payload.type === "plate";
  const plateValid = /^[A-Z0-9 ]{1,8}$/.test(plate.trim());
  const short = picked && balance !== null ? Math.max(0, picked.price - balance) : 0;

  return (
    <>
      <div className="-m-1 mb-7 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
        {CATS.filter((c) => c.id === "all" || items.some((i) => i.category === c.id)).map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={`shrink-0 rounded-md px-4 py-2 text-[0.72rem] font-bold tracking-[0.16em] uppercase transition ${
              cat === c.id ? "bg-neon text-ink shadow-[0_0_20px_-4px_#3dff5a]" : "text-white/60 ring-1 ring-white/10 hover:bg-white/5 hover:text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {shown.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => {
            const soldOut = item.stock !== null && item.stock <= 0;
            const affordable = balance !== null && balance >= item.price;
            return (
              <div key={item.id} className="group frame flex transition-transform duration-300 hover:-translate-y-1">
                <div className="frame-in relative flex w-full flex-col overflow-hidden p-6">
                  <div className="sheen pointer-events-none absolute inset-0" />
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt="" className="card-art -mx-6 -mt-6 mb-5 aspect-[16/9] w-[calc(100%+3rem)] max-w-none object-cover" />
                  ) : (
                    <div className="grid h-14 w-14 place-items-center rounded-xl bg-neon/10 text-neon ring-1 ring-neon/40 shadow-[0_0_30px_-8px_#3dff5a] transition group-hover:bg-neon group-hover:text-ink">
                      {ICON[item.category]}
                    </div>
                  )}
                  <p className="mt-5 text-xl font-black italic text-white uppercase">{item.name}</p>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-white/60">{item.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[0.62rem] font-bold tracking-[0.14em] text-white/55 uppercase">
                    {item.stock !== null && <span>{soldOut ? "Sold out" : `${item.stock} left`}</span>}
                    {item.perPlayerLimit !== null && <span>Limit {item.perPlayerLimit} per player</span>}
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-2xl font-black italic text-neon">
                      <CoinIcon className="h-5 w-5" />
                      {coins(item.price)}
                    </p>
                    {canRedeem ? (
                      <button onClick={() => open(item)} disabled={soldOut} className={`btn !px-5 !py-3 ${affordable ? "btn-neon" : "btn-ghost"}`}>
                        {soldOut ? "Sold out" : affordable ? "Redeem" : "View"}
                      </button>
                    ) : (
                      <a href="/api/auth/login?next=/vip-store" className="btn btn-ghost !px-4 !py-3">
                        <LockIcon /> Log in
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-white/10 bg-panel-2 p-8 text-center text-white/60">Nothing here yet. Check back soon.</p>
      )}

      {/* Confirm modal */}
      {picked && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 backdrop-blur-sm sm:place-items-center" onClick={() => !busy && setPicked(null)}>
          <div className="frame glow w-full max-w-md" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Redeem ${picked.name}`}>
            <div className="frame-in p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow !text-[0.6rem] text-white/55">Redeem</p>
                  <p className="mt-1 text-2xl font-black italic text-white uppercase">{picked.name}</p>
                </div>
                <button onClick={() => setPicked(null)} disabled={busy} className="grid h-9 w-9 place-items-center rounded-md text-white/60 hover:bg-white/5 hover:text-white" aria-label="Close">
                  <CloseIcon />
                </button>
              </div>

              <div className="mt-5 grid gap-2 rounded-lg border border-white/10 bg-black/30 p-4 text-sm">
                <Row k="Deliver to" v={<span className="flex items-center gap-1.5"><UserIcon className="h-3.5 w-3.5 text-neon" />{characterName}</span>} />
                <Row k="Cost" v={<span className="text-neon">{coins(picked.price)} coins</span>} />
                <Row k="Balance after" v={balance !== null ? (short ? <span className="text-red-300">Need {coins(short)} more</span> : `${coins(balance - picked.price)} coins`) : "—"} />
              </div>

              {isPlate && (
                <div className="mt-5 grid gap-3">
                  {vehicles.length ? (
                    <>
                      <label className="grid gap-1.5 text-xs font-bold tracking-[0.14em] text-white/60 uppercase">
                        Vehicle
                        <select
                          value={vehicleId}
                          onChange={(e) => setVehicleId(Number(e.target.value))}
                          className="rounded-md border border-line bg-panel-2 px-3 py-2.5 text-sm font-semibold tracking-normal text-white normal-case outline-none focus:border-neon/60"
                        >
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.model.toUpperCase()} · {v.plate}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5 text-xs font-bold tracking-[0.14em] text-white/60 uppercase">
                        New plate
                        <input
                          value={plate}
                          onChange={(e) => setPlate(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, 8))}
                          placeholder="MIDLAND"
                          maxLength={8}
                          className="rounded-md border border-line bg-[#f5cf0d] px-3 py-2.5 text-center font-mono text-xl font-black tracking-[0.2em] text-black outline-none placeholder:text-black/30 focus:ring-2 focus:ring-neon"
                        />
                      </label>
                      <p className="text-xs text-white/45">Up to 8 letters, numbers or spaces. The vehicle must stay in its garage until the plate is applied.</p>
                    </>
                  ) : (
                    <p className="rounded-md border border-yellow-400/40 bg-yellow-400/10 p-3 text-sm text-yellow-100">
                      Park a vehicle in a garage first. Only stored vehicles can get a new plate.
                    </p>
                  )}
                </div>
              )}

              {short > 0 ? (
                <Link href="/store" className="btn btn-neon mt-6 w-full">
                  <CoinIcon className="h-4 w-4" /> Get more coins
                </Link>
              ) : (
                <button onClick={redeem} disabled={busy || (isPlate && (!vehicles.length || !vehicleId || !plateValid))} className="btn btn-neon mt-6 w-full">
                  {busy ? "Placing order…" : `Confirm · ${coins(picked.price)} coins`}
                </button>
              )}
              <p className="mt-3 text-center text-[0.7rem] text-white/45">Coins are taken now. If delivery fails they&apos;re refunded automatically.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-white/55">{k}</span>
      <span className="font-bold text-white">{v}</span>
    </div>
  );
}
