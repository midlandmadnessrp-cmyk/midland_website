import Link from "next/link";
import type { Metadata } from "next";
import { dbReady } from "@/lib/db";
import { accountFor, loadPortal } from "@/lib/portal";
import { getRedemptions, getVehicles, getVipItems, type Redemption, type VipItem } from "@/lib/qbox";
import { coins } from "@/lib/format";
import { PortalTabs } from "@/components/PortalChrome";
import { StoreSwitch } from "@/components/StoreSwitch";
import { VipStore } from "@/components/VipStore";
import { BoltIcon, CoinIcon, RepeatIcon, ShieldIcon, StarIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "VIP Store – Spend Server Coins",
  description: "Spend Midland Madness Server Coins on VIP perks, custom plates and vehicles, delivered straight to your character.",
  alternates: { canonical: "/vip-store" },
};

const STATUS: Record<Redemption["status"], string> = {
  pending: "text-yellow-200",
  processing: "text-yellow-200",
  delivered: "text-neon",
  failed: "text-red-300",
  refunded: "text-white/50",
};

export default async function VipStorePage() {
  const portal = await loadPortal();
  const ready = portal.state === "ready";

  let items: VipItem[] = [];
  let orders: Redemption[] = [];
  let plateVehicles: { id: number; model: string; plate: string }[] = [];

  if (dbReady()) {
    try {
      [items, orders, plateVehicles] = await Promise.all([
        getVipItems(),
        ready ? getRedemptions(portal.session.id) : Promise.resolve([]),
        ready ? getVehicles(portal.character.citizenid).then((vs) => vs.filter((v) => v.state === "garaged").map(({ id, model, plate }) => ({ id, model, plate }))) : Promise.resolve([]),
      ]);
    } catch (err) {
      console.error("[vip-store]", err);
    }
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 pt-28 pb-10 sm:pt-32">
        <div className="absolute -top-48 left-1/2 h-[24rem] w-[50rem] -translate-x-1/2 rounded-full bg-neon/12 blur-[130px]" />
        <div className="relative mx-auto max-w-7xl px-4 text-center sm:px-6">
          <h1 className="leading-none">
            <span className="chrome text-5xl sm:text-7xl">VIP </span>
            <span className="brush inline-block -rotate-2 text-5xl sm:text-7xl">Store</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/65 sm:text-lg">
            Spend your Server Coins on VIP perks, custom plates and vehicles. Delivered instantly if you&apos;re in the city, or the moment you next join.
          </p>
          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-white/70">
            {[
              [<BoltIcon key="b" className="h-4 w-4" />, "Instant in-city delivery"],
              [<ShieldIcon key="s" className="h-4 w-4" />, "Coins only taken once"],
              [<RepeatIcon key="r" className="h-4 w-4" />, "Auto refund if delivery fails"],
            ].map(([icon, text]) => (
              <li key={text as string} className="flex items-center gap-2">
                <span className="text-neon">{icon}</span>
                {text}
              </li>
            ))}
          </ul>
          <StoreSwitch active="vip" />
        </div>
      </section>

      <PortalTabs account={accountFor(portal)} />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {/* Balance banner */}
        <div className="frame glow mb-10">
          <div className="frame-in relative flex flex-col items-start gap-5 overflow-hidden p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="slashes pointer-events-none absolute -left-60 top-0 h-full w-[50rem] opacity-25" />
            <div className="relative flex items-center gap-4">
              <div className="grid h-14 w-14 place-items-center rounded-xl bg-neon text-ink shadow-[0_0_40px_-6px_#3dff5a]">
                <CoinIcon className="h-7 w-7" />
              </div>
              <div>
                <p className="eyebrow !text-[0.6rem] text-white/55">Your Server Coins</p>
                {ready || portal.state === "no-characters" ? (
                  <p className="text-4xl font-black italic text-white">{coins(portal.coins)}</p>
                ) : (
                  <p className="text-lg font-bold text-white/70">{portal.state === "signed-out" ? "Log in to see your balance" : "Unavailable right now"}</p>
                )}
                {ready && <p className="text-xs text-white/55">Delivering to {portal.character.name}</p>}
              </div>
            </div>
            <div className="relative flex flex-wrap gap-3">
              {portal.state === "signed-out" && portal.canLogin && (
                <a href="/api/auth/login?next=/vip-store" className="btn btn-ghost">
                  Log in with Cfx.re
                </a>
              )}
              <Link href="/store" className="btn btn-neon">
                <StarIcon className="h-4 w-4" /> Get Server Coins
              </Link>
            </div>
          </div>
        </div>

        {portal.state === "no-characters" && (
          <p className="mb-8 rounded-xl border border-yellow-400/40 bg-yellow-400/10 p-4 text-sm text-yellow-100">
            Join the city and create a character before redeeming. Your coins are safe on your account.
          </p>
        )}

        {!dbReady() ? (
          <p className="rounded-xl border border-white/10 bg-panel-2 p-8 text-center text-white/60">The VIP Store opens soon. Check the Discord for updates.</p>
        ) : (
          <VipStore
            items={items}
            balance={ready ? portal.coins : null}
            citizenid={ready ? portal.character.citizenid : null}
            characterName={ready ? portal.character.name : null}
            vehicles={plateVehicles}
          />
        )}

        {orders.length > 0 && (
          <section className="pt-16">
            <h2 className="mb-6 text-2xl font-black tracking-tight text-white uppercase italic">Recent orders</h2>
            <div className="overflow-hidden rounded-2xl border border-white/10">
              {orders.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-panel-2 px-5 py-4 last:border-0">
                  <div className="min-w-0">
                    <p className="font-bold text-white">{o.itemName}</p>
                    <p className="text-xs text-white/50">
                      #{o.id} · {o.citizenid} · {new Date(o.createdAt.replace(" ", "T")).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    {o.error && <p className="mt-1 text-xs text-red-300/80">{o.error}</p>}
                  </div>
                  <div className="flex items-center gap-5 text-sm">
                    <span className="flex items-center gap-1.5 font-bold text-white/80">
                      <CoinIcon className="h-4 w-4 text-neon" /> {coins(o.price)}
                    </span>
                    <span className={`text-[0.68rem] font-black tracking-[0.18em] uppercase ${STATUS[o.status]}`}>{o.status === "pending" ? "Queued" : o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
