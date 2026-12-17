import Link from "next/link";
import type { Metadata } from "next";
import { accountFor, loadPortal } from "@/lib/portal";
import { getVehicles, type Vehicle, type VehicleState } from "@/lib/qbox";
import { CONNECT_LINK } from "@/lib/fivem";
import { PortalGate, PortalHero, Meter } from "@/components/Portal";
import { PortalTabs } from "@/components/PortalChrome";
import { CarIcon, CrownIcon, FuelIcon, GarageIcon, ShieldIcon, WrenchIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Garage", robots: { index: false, follow: false } };

const STATE: Record<VehicleState, { label: string; cls: string }> = {
  garaged: { label: "In garage", cls: "bg-neon/10 text-neon ring-neon/40" },
  out: { label: "Out", cls: "bg-yellow-400/10 text-yellow-200 ring-yellow-400/40" },
  impounded: { label: "Impounded", cls: "bg-red-500/10 text-red-200 ring-red-500/40" },
};

/** "pillboxgarage" / "legion_square" -> "Pillbox Garage" / "Legion Square" */
const place = (g: string | null) =>
  g ? g.replace(/[_-]+/g, " ").replace(/garage$/i, " garage").replace(/\s+/g, " ").trim().replace(/\b\w/g, (m) => m.toUpperCase()) : "Unknown";

export default async function GaragePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [{ auth }, portal] = await Promise.all([searchParams, loadPortal()]);

  let vehicles: Vehicle[] = [];
  let error = false;
  if (portal.state === "ready") {
    try {
      vehicles = await getVehicles(portal.character.citizenid);
    } catch (err) {
      console.error("[garage]", err);
      error = true;
    }
  }

  const count = (s: VehicleState) => vehicles.filter((v) => v.state === s).length;

  return (
    <>
      <PortalHero title="Virtual" brush="Garage" sub="Every vehicle on your character, where it's parked and what shape it's in." />
      <PortalTabs account={accountFor(portal)} />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {portal.state !== "ready" ? (
          <PortalGate portal={portal} next="/garage" auth={auth} connect={CONNECT_LINK} />
        ) : error ? (
          <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-100">We couldn&apos;t load your vehicles right now. Try again in a minute.</p>
        ) : (
          <>
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl font-black tracking-tight text-white uppercase italic sm:text-4xl">{portal.character.firstname}&apos;s garage</h2>
                <p className="mt-1 text-sm text-white/55">
                  {vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"} registered to {portal.character.citizenid}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["garaged", "out", "impounded"] as const).map((s) => (
                  <span key={s} className={`rounded-md px-3 py-1.5 text-[0.68rem] font-bold tracking-[0.14em] uppercase ring-1 ${STATE[s].cls}`}>
                    {STATE[s].label} · {count(s)}
                  </span>
                ))}
              </div>
            </div>

            {vehicles.length ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {vehicles.map((v) => (
                  <VehicleCard key={v.id} v={v} />
                ))}
              </div>
            ) : (
              <div className="frame mx-auto max-w-xl">
                <div className="frame-in p-10 text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-neon/10 text-neon ring-1 ring-neon/40">
                    <GarageIcon className="h-7 w-7" />
                  </div>
                  <p className="mt-5 text-xl font-black italic uppercase">Empty garage</p>
                  <p className="mt-2 text-sm text-white/60">Buy a car in the city, or grab one from the VIP Store with Server Coins.</p>
                  <Link href="/vip-store" className="btn btn-neon mt-6">
                    <CrownIcon className="h-4 w-4" /> VIP Store
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

function VehicleCard({ v }: { v: Vehicle }) {
  const state = STATE[v.state];
  return (
    <div className="group frame transition-transform duration-300 hover:-translate-y-1">
      <div className="frame-in relative overflow-hidden p-6">
        <CarIcon className="pointer-events-none absolute -top-4 -right-6 h-36 w-36 text-white/[0.03] transition group-hover:text-neon/[0.07]" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xl font-black italic text-white uppercase">{v.model}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/55">
              <GarageIcon className="h-3.5 w-3.5" /> {place(v.garage)}
            </p>
          </div>
          <span className={`shrink-0 rounded-md px-2.5 py-1 text-[0.62rem] font-bold tracking-[0.14em] uppercase ring-1 ${state.cls}`}>{state.label}</span>
        </div>

        {/* UK-style rear plate */}
        <div className="relative mt-5 inline-flex items-stretch overflow-hidden rounded-md shadow-[0_0_20px_-6px_rgba(250,204,21,0.6)] ring-1 ring-black/40">
          <span className="grid place-items-center bg-[#1d4ed8] px-1.5 text-[0.55rem] font-black text-white">UK</span>
          <span className="bg-[#f5cf0d] px-3 py-1 font-mono text-lg font-black tracking-[0.18em] text-black">{v.plate || "—"}</span>
        </div>

        <div className="relative mt-6 grid gap-3.5">
          <Meter label="Fuel" value={v.fuel} icon={<FuelIcon className="h-3.5 w-3.5" />} />
          <Meter label="Engine" value={v.engine} icon={<WrenchIcon className="h-3.5 w-3.5" />} />
          <Meter label="Body" value={v.body} icon={<ShieldIcon className="h-3.5 w-3.5" />} />
        </div>
      </div>
    </div>
  );
}
