import type { ReactNode } from "react";
import { DiscordIcon, PlayIcon, ServerIcon, UserIcon } from "./Icons";
import { DISCORD_URL } from "@/lib/site";
import type { Portal } from "@/lib/portal";

export function PortalHero({ title, brush, sub }: { title: string; brush: string; sub: string }) {
  return (
    <section className="relative overflow-hidden border-b border-white/10 pt-28 pb-10 sm:pt-32">
      <div className="absolute -top-48 left-1/2 h-[24rem] w-[50rem] -translate-x-1/2 rounded-full bg-neon/12 blur-[130px]" />
      <div className="relative mx-auto max-w-7xl px-4 text-center sm:px-6">
        <p className="eyebrow text-white/70">
          Player <span className="text-neon">Portal</span>
        </p>
        <h1 className="mt-4 leading-none">
          <span className="chrome text-5xl sm:text-7xl">{title} </span>
          <span className="brush inline-block -rotate-2 text-5xl sm:text-7xl">{brush}</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-white/65 sm:text-lg">{sub}</p>
      </div>
    </section>
  );
}

const AUTH_ERRORS: Record<string, string> = {
  failed: "The Cfx.re login didn't complete. Please try again.",
  expired: "That login took too long or was started in another browser. Please try again.",
  https: "Cfx.re login only works when this website runs on https://.",
  setup: "Pick your character first: close the site and run START-WEBSITE.bat again.",
  unavailable: "Logging in isn't switched on yet. Check back soon.",
};

/** Shown instead of the page body until the player is logged in and has a character. */
export function PortalGate({ portal, next, auth, connect }: { portal: Exclude<Portal, { state: "ready" }>; next: string; auth?: string; connect: string }) {
  const panel = (icon: ReactNode, title: string, text: string, actions: ReactNode) => (
    <div className="frame glow mx-auto max-w-2xl">
      <div className="frame-in noise bg-city relative overflow-hidden px-6 py-14 text-center sm:px-12">
        <div className="grid-lines absolute inset-0" />
        <div className="relative">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-neon/10 text-neon ring-1 ring-neon/40 shadow-[0_0_40px_-8px_#3dff5a]">{icon}</div>
          <h2 className="mt-6 text-2xl font-black italic uppercase sm:text-3xl">{title}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/60">{text}</p>
          {auth && AUTH_ERRORS[auth] && <p className="mt-4 text-sm font-semibold text-red-300">{AUTH_ERRORS[auth]}</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
        </div>
      </div>
    </div>
  );

  if (portal.state === "signed-out") {
    return panel(
      <UserIcon className="h-7 w-7" />,
      "Log in with Cfx.re",
      "Use the same Cfx.re account you play FiveM with. We'll find your characters, garage and Server Coins automatically.",
      portal.canLogin ? (
        <a href={`/api/auth/login?next=${encodeURIComponent(next)}`} className="btn btn-neon !px-7 !py-4 text-sm">
          <UserIcon /> Log in with Cfx.re
        </a>
      ) : (
        <span className="text-sm text-white/55">Player login is coming soon.</span>
      ),
    );
  }

  if (portal.state === "offline") {
    return panel(
      <ServerIcon className="h-7 w-7" />,
      "City records offline",
      portal.reason,
      <a href={DISCORD_URL} target="_blank" rel="noreferrer" className="btn btn-ghost">
        <DiscordIcon className="h-4 w-4" /> Check Discord for updates
      </a>,
    );
  }

  return panel(
    <ServerIcon className="h-7 w-7" />,
    "No characters yet",
    `We couldn't find a character for ${portal.session.name}. Join the city with this Cfx.re account and create one. It'll show up here the next time you connect.`,
    <>
      {connect && (
        <a href={connect} className="btn btn-neon">
          <PlayIcon /> Join the city
        </a>
      )}
      <a href={DISCORD_URL} target="_blank" rel="noreferrer" className="btn btn-ghost">
        <DiscordIcon className="h-4 w-4" /> Get help
      </a>
    </>,
  );
}

export function StatCard({ label, value, sub, icon, accent }: { label: string; value: string; sub?: ReactNode; icon: ReactNode; accent?: boolean }) {
  return (
    <div className={`frame [--c:12px] ${accent ? "glow" : ""}`}>
      <div className="frame-in flex items-center gap-4 p-5">
        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ring-1 ${accent ? "bg-neon text-ink ring-neon" : "bg-neon/10 text-neon ring-neon/40"}`}>{icon}</div>
        <div className="min-w-0">
          <p className="eyebrow !text-[0.6rem] text-white/55">{label}</p>
          <p className="mt-1 truncate text-2xl font-black italic text-white">{value}</p>
          {sub && <div className="text-[0.72rem] text-white/55">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

/** 0–100 bar: green when healthy, amber, then red. */
export function Meter({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  const tone = value > 60 ? "bg-neon shadow-[0_0_10px_#3dff5a]" : value > 30 ? "bg-yellow-400 shadow-[0_0_10px_#facc15]" : "bg-red-500 shadow-[0_0_10px_#ef4444]";
  return (
    <div>
      <div className="flex items-center justify-between text-[0.68rem] font-bold tracking-[0.16em] uppercase">
        <span className="flex items-center gap-1.5 text-white/60">
          {icon}
          {label}
        </span>
        <span className="text-white">{value}%</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
        <div className={`h-full rounded-full transition-[width] duration-700 ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
