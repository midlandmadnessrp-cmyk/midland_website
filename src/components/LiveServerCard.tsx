"use client";

import { useEffect, useState } from "react";
import { PlayIcon, ServerIcon } from "./Icons";
import type { LiveStatus } from "@/lib/fivem";

/** Live city status. Starts from server-rendered data, then polls /api/server-status. */
export function LiveServerCard({ initial }: { initial: LiveStatus }) {
  const [s, setS] = useState(initial);

  useEffect(() => {
    if (!initial.configured) return;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/server-status")
        .then((r) => r.json())
        .then(setS)
        .catch(() => {});
    };
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, [initial.configured]);

  const fill = s.maxPlayers ? Math.min(100, Math.round((s.players / s.maxPlayers) * 100)) : 0;

  return (
    <div className="frame glow">
      <div className="frame-in relative overflow-hidden p-6">
        <div className="slashes pointer-events-none absolute -right-40 top-0 h-full w-[30rem] opacity-25" />
        <div className="relative">
          <p className="eyebrow flex items-center gap-2 !text-[0.6rem] text-white/60">
            <span className={`h-1.5 w-1.5 rounded-full ${s.online ? "animate-pulse bg-neon shadow-[0_0_8px_#3dff5a]" : "bg-red-500"}`} />
            Live city status
          </p>

          {s.configured ? (
            <>
              <p className="mt-3 text-4xl font-black italic text-white">
                {s.online ? (
                  <>
                    {s.players}
                    <span className="text-white/40">/{s.maxPlayers || "?"}</span>
                  </>
                ) : (
                  "Offline"
                )}
              </p>
              <p className="text-sm text-white/55">{s.online ? "players in the city right now" : "The city is restarting or down. Back soon."}</p>
              {s.online && (
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-neon shadow-[0_0_10px_#3dff5a] transition-[width] duration-700" style={{ width: `${fill}%` }} />
                </div>
              )}
            </>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm text-white/55">
              <ServerIcon className="h-5 w-5 text-neon" /> Live stats are coming soon.
            </p>
          )}

          {s.connect && (
            <a href={s.connect} className={`btn mt-6 w-full ${s.online ? "btn-neon" : "btn-ghost"}`}>
              <PlayIcon /> Connect to the city
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
