import Link from "next/link";
import type { Metadata } from "next";
import { accountFor, loadPortal } from "@/lib/portal";
import { getLiveStatus } from "@/lib/fivem";
import { coins, pounds } from "@/lib/format";
import { getCoinHistory, getExtras, type Character, type CharacterExtras, type CoinEntry } from "@/lib/qbox";
import { CharacterCards } from "@/components/CharacterCards";
import { Meter, PortalGate, PortalHero, StatCard } from "@/components/Portal";
import { PortalTabs } from "@/components/PortalChrome";
import { LiveServerCard } from "@/components/LiveServerCard";
import { ArrowIcon, BagIcon, BoltIcon, BriefcaseIcon, CheckIcon, CloseIcon, CoinIcon, CrownIcon, GarageIcon, HeartIcon, HomeIcon, ShieldIcon, StarIcon, UsersIcon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Profile", robots: { index: false, follow: false } };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [{ auth }, portal, status] = await Promise.all([searchParams, loadPortal(), getLiveStatus()]);

  let extras: CharacterExtras = { groups: [], properties: [] };
  let history: CoinEntry[] = [];
  if (portal.state === "ready") {
    try {
      [extras, history] = await Promise.all([getExtras(portal.character), getCoinHistory(portal.session.id)]);
    } catch (err) {
      console.error("[profile]", err);
    }
  }

  return (
    <>
      <PortalHero title="Citizen" brush="Profile" sub="Your character, your money and your standing in Midland, straight from the city records." />
      <PortalTabs account={accountFor(portal)} />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {portal.state === "ready" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="grid min-w-0 gap-6">
              {portal.characters.length > 1 && (
                <section>
                  <h2 className="mb-4 text-xl font-black text-white uppercase italic">Your characters</h2>
                  <CharacterCards characters={portal.characters.map((c) => ({ citizenid: c.citizenid, name: c.name, job: c.job.label }))} current={portal.character.citizenid} />
                </section>
              )}
              <ProfileBody c={portal.character} coinBalance={portal.coins} />
              <Life c={portal.character} extras={extras} />
              {history.length > 0 && <CoinHistory entries={history} />}
            </div>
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
    ["Bank account", c.account],
    ["Blood type", c.bloodtype],
    ...(c.callsign ? ([["Callsign", c.callsign]] as [string, string][]) : []),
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

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="frame [--c:12px]">
      <div className="frame-in h-full p-6">
        <p className="eyebrow mb-5 !text-[0.6rem] text-white/55">{title}</p>
        {children}
      </div>
    </div>
  );
}

function Life({ c, extras }: { c: Character; extras: CharacterExtras }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Panel title="Condition">
        <div className="grid gap-3.5">
          <Meter label="Health" value={c.vitals.health} icon={<HeartIcon className="h-3.5 w-3.5" />} />
          <Meter label="Armour" value={c.vitals.armour} icon={<ShieldIcon className="h-3.5 w-3.5" />} />
          <Meter label="Food" value={c.vitals.hunger} icon={<BagIcon className="h-3.5 w-3.5" />} />
          <Meter label="Water" value={c.vitals.thirst} icon={<BoltIcon className="h-3.5 w-3.5" />} />
          <p className="text-xs text-white/55">Stress {c.vitals.stress}%</p>
        </div>
      </Panel>

      <Panel title="Licences">
        {c.licences.length ? (
          <ul className="grid gap-2.5">
            {c.licences.map((l) => (
              <li key={l.label} className={`flex items-center justify-between text-sm font-semibold ${l.held ? "text-white" : "text-white/45"}`}>
                {l.label}
                <span className={`flex items-center gap-1.5 text-xs ${l.held ? "text-neon" : ""}`}>
                  {l.held ? <CheckIcon className="h-4 w-4" /> : <CloseIcon className="h-4 w-4" />}
                  {l.held ? "Valid" : "Not held"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/55">No licences on record.</p>
        )}
      </Panel>

      <Panel title="Properties">
        {extras.properties.length ? (
          <ul className="grid gap-2.5">
            {extras.properties.map((p) => (
              <li key={p.id} className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <HomeIcon className="h-4 w-4 text-neon" /> {p.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/55">No homes owned yet.</p>
        )}
      </Panel>

      <Panel title="Other jobs and gangs">
        {extras.groups.length ? (
          <ul className="grid gap-2.5">
            {extras.groups.map((g) => (
              <li key={`${g.type}-${g.name}`} className="flex items-center justify-between text-sm font-semibold text-white">
                {g.label}
                <span className="text-xs text-white/55 capitalize">
                  {g.type} · grade {g.level}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/55">Nothing besides your active job.</p>
        )}
      </Panel>
    </div>
  );
}

const REASONS: Record<CoinEntry["reason"], string> = { tebex: "Store purchase", redeem: "VIP Store", refund: "Refund", admin: "Staff adjustment" };

function CoinHistory({ entries }: { entries: CoinEntry[] }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-black text-white uppercase italic">Coin history</h2>
      <div className="overflow-hidden rounded-2xl border border-white/10">
        {entries.map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-4 border-b border-white/5 bg-panel-2 px-5 py-3.5 last:border-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{e.note || REASONS[e.reason]}</p>
              <p className="text-xs text-white/50">{new Date(e.createdAt.replace(" ", "T")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
            <div className="text-right">
              <p className={`font-black ${e.delta > 0 ? "text-neon" : "text-white/80"}`}>
                {e.delta > 0 ? "+" : ""}
                {coins(e.delta)}
              </p>
              <p className="text-xs text-white/50">Balance {coins(e.balance)}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function QuickLinks() {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
      {[
        { href: "/garage", icon: <GarageIcon />, t: "Virtual garage", d: "Fuel, engine and body for every car you own." },
        { href: "/inventory", icon: <BagIcon />, t: "Inventory", d: "See what your character is carrying." },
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
