import Link from "next/link";
import type { Metadata } from "next";
import { accountFor, loadPortal } from "@/lib/portal";
import { getLiveStatus } from "@/lib/fivem";
import { coins, pounds } from "@/lib/format";
import type { Character } from "@/lib/qbox";
import { PortalGate, PortalHero, StatCard } from "@/components/Portal";
import { PortalTabs } from "@/components/PortalChrome";
import { LiveServerCard } from "@/components/LiveServerCard";
import { ArrowIcon, BagIcon, BriefcaseIcon, CoinIcon, CrownIcon, GarageIcon, ShieldIcon, StarIcon, UsersIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Profile", robots: { index: false, follow: false } };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [{ auth }, portal, status] = await Promise.all([searchParams, loadPortal(), getLiveStatus()]);

  return (
    <>
      <PortalHero title="Citizen" brush="Profile" sub="Your character, your money and your standing in Midland, straight from the city records." />
      <PortalTabs account={accountFor(portal)} />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {portal.state === "ready" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
            <ProfileBody c={portal.character} coinBalance={portal.coins} />
            <aside className="grid gap-6">
              <LiveServerCard initial={status} />
              <QuickLinks />
            </aside>
          </div>
        ) : (
          <div className="grid gap-10">
            <PortalGate portal={portal} next="/profile" auth={auth} connect={status.connect} />
            <div className="mx-auto w-full max-w-md">
              <LiveServerCard initial={status} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function ProfileBody({ c, coinBalance }: { c: Character; coinBalance: number }) {
  const details: [string, string | null][] = [
    ["Date of birth", c.birthdate],
    ["Nationality", c.nationality],
    ["Phone", c.phone],
    ["Last in the city", c.lastSeen ? new Date(c.lastSeen.replace(" ", "T")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null],
  ];

  return (
    <div className="grid gap-6">
      {/* Identity */}
      <div className="frame">
        <div className="frame-in relative overflow-hidden p-6 sm:p-8">
          <span className="pointer-events-none absolute -right-2 -bottom-6 text-[7rem] leading-none font-black text-white/[0.03] italic uppercase">{c.lastname || c.firstname}</span>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow !text-[0.6rem] text-white/55">Citizen</p>
              <h2 className="chrome mt-2 text-4xl sm:text-5xl">{c.name}</h2>
              <p className="mt-3 inline-flex items-center gap-2 rounded-md border border-line bg-neon/5 px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-neon">
                CID {c.citizenid}
              </p>
            </div>
            {c.vip && (
              <span className="chamfer flex items-center gap-2 bg-neon px-3 py-1.5 text-[0.68rem] font-black tracking-[0.2em] text-ink uppercase [--c:6px]">
                <CrownIcon className="h-4 w-4" /> VIP {c.vip.tier} · until {new Date(c.vip.expires * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
            )}
          </div>
          <dl className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[0.65rem] font-bold tracking-[0.18em] text-white/45 uppercase">{k}</dt>
                <dd className="mt-1 font-semibold text-white">{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Money */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Cash" value={pounds(c.cash)} sub="in your pocket" icon={<BagIcon />} />
        <StatCard label="Bank" value={pounds(c.bank)} sub="Fleeca balance" icon={<ShieldIcon className="h-5 w-5" />} />
        <StatCard
          label="Server Coins"
          value={coins(coinBalance)}
          sub={
            <Link href="/vip-store" className="text-neon hover:underline">
              Spend in the VIP Store
            </Link>
          }
          icon={<CoinIcon />}
          accent
        />
      </div>

      {/* Job & gang */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Affiliation
          icon={<BriefcaseIcon className="h-5 w-5" />}
          label="Job"
          title={c.job.label}
          grade={c.job.grade}
          level={c.job.level}
          tags={[c.job.onduty ? "On duty" : "Off duty", ...(c.job.isboss ? ["Boss"] : [])]}
          live={c.job.onduty}
        />
        {c.gang ? (
          <Affiliation icon={<UsersIcon className="h-5 w-5" />} label="Gang" title={c.gang.label} grade={c.gang.grade} level={c.gang.level} tags={c.gang.isboss ? ["Leader"] : []} />
        ) : (
          <Affiliation icon={<UsersIcon className="h-5 w-5" />} label="Gang" title="No affiliation" grade="Keeping it clean" tags={[]} />
        )}
      </div>
    </div>
  );
}

function Affiliation({ icon, label, title, grade, level, tags, live }: { icon: React.ReactNode; label: string; title: string; grade: string; level?: number; tags: string[]; live?: boolean }) {
  return (
    <div className="frame [--c:12px]">
      <div className="frame-in p-6">
        <div className="flex items-center justify-between">
          <p className="eyebrow flex items-center gap-2 !text-[0.6rem] text-white/55">
            <span className="text-neon">{icon}</span>
            {label}
          </p>
          {level !== undefined && <span className="brush text-2xl opacity-80">{String(level).padStart(2, "0")}</span>}
        </div>
        <p className="mt-4 text-2xl font-black italic text-white uppercase">{title}</p>
        <p className="text-sm text-white/60">{grade}</p>
        {tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {tags.map((t, i) => (
              <span key={t} className="flex items-center gap-1.5 rounded-md bg-white/5 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-white/75 uppercase ring-1 ring-white/10">
                {i === 0 && live !== undefined && <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-neon shadow-[0_0_6px_#3dff5a]" : "bg-white/30"}`} />}
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QuickLinks() {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
      {[
        { href: "/garage", icon: <GarageIcon />, t: "Virtual garage", d: "Fuel, engine and body for every car you own." },
        { href: "/vip-store", icon: <CrownIcon />, t: "VIP Store", d: "Spend Server Coins on perks, plates and cars." },
        { href: "/store", icon: <StarIcon className="h-5 w-5" />, t: "Get Server Coins", d: "Top up through the Tebex store." },
      ].map((l) => (
        <Link key={l.href} href={l.href} className="group flex items-center gap-4 bg-panel-2 p-5 transition hover:bg-[#0e170e]">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-neon/10 text-neon ring-1 ring-neon/30">{l.icon}</div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-white">{l.t}</p>
            <p className="text-sm text-white/55">{l.d}</p>
          </div>
          <ArrowIcon className="h-4 w-4 text-white/40 transition group-hover:translate-x-1 group-hover:text-neon" />
        </Link>
      ))}
    </div>
  );
}
