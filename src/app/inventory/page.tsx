import type { Metadata } from "next";
import { accountFor, loadPortal } from "@/lib/portal";
import { getInventory, type InventoryItem } from "@/lib/qbox";
import { CONNECT_LINK } from "@/lib/fivem";
import { PortalGate, PortalHero } from "@/components/Portal";
import { PortalTabs } from "@/components/PortalChrome";
import { BagIcon, ShieldIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Inventory", robots: { index: false, follow: false } };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [{ auth }, portal] = await Promise.all([searchParams, loadPortal()]);

  let items: InventoryItem[] = [];
  let error = false;
  if (portal.state === "ready") {
    try {
      items = await getInventory(portal.character.citizenid);
    } catch (err) {
      console.error("[inventory]", err);
      error = true;
    }
  }

  return (
    <>
      <PortalHero title="My" brush="Inventory" sub="Everything your character is carrying, as of the last time the city saved." />
      <PortalTabs account={accountFor(portal)} />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {portal.state !== "ready" ? (
          <PortalGate portal={portal} next="/inventory" auth={auth} connect={CONNECT_LINK} />
        ) : error ? (
          <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-100">We couldn&apos;t load your inventory right now. Try again in a minute.</p>
        ) : (
          <>
            <h2 className="text-3xl font-black tracking-tight text-white uppercase italic sm:text-4xl">{portal.character.firstname}&apos;s pockets</h2>
            <p className="mt-1 mb-8 text-sm text-white/55">
              {items.length} slot{items.length === 1 ? "" : "s"} in use
            </p>
            {items.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {items.map((i) => (
                  <div key={i.slot} className="frame [--c:12px]">
                    <div className="frame-in flex h-full flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="grid h-10 w-10 place-items-center rounded-lg bg-neon/10 text-neon ring-1 ring-neon/30">
                          {i.weapon ? <ShieldIcon className="h-5 w-5" /> : <BagIcon className="h-5 w-5" />}
                        </span>
                        <span className="rounded-md bg-white/5 px-2 py-1 text-xs font-black text-white ring-1 ring-white/10">×{i.count.toLocaleString("en-GB")}</span>
                      </div>
                      <p className="mt-4 font-bold break-words text-white">{i.label}</p>
                      {i.detail && <p className="mt-0.5 text-xs break-words text-white/50">{i.detail}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-white/10 bg-panel-2 p-8 text-center text-white/60">Your pockets are empty.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}
