"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useBasket } from "./BasketProvider";
import { UserIcon } from "./Icons";

export interface CharacterCard {
  citizenid: string;
  name: string;
  job: string;
}

/** All characters on the account; picking one switches the whole portal to it. */
export function CharacterCards({ characters, current }: { characters: CharacterCard[]; current: string }) {
  const router = useRouter();
  const { toast } = useBasket();
  const [busy, setBusy] = useState<string | null>(null);

  const pick = async (citizenid: string) => {
    setBusy(citizenid);
    const res = await fetch("/api/profile/character", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ citizenid }) }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return toast("Couldn't switch character.", "err");
    toast("Character switched");
    router.refresh();
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {characters.map((c) => {
        const on = c.citizenid === current;
        return (
          <button
            key={c.citizenid}
            onClick={() => pick(c.citizenid)}
            disabled={on || busy !== null}
            aria-pressed={on}
            className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${on ? "border-neon/60 bg-neon/10" : "border-white/10 bg-panel-2 hover:border-neon/40"}`}
          >
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${on ? "bg-neon text-ink" : "bg-neon/10 text-neon ring-1 ring-neon/30"}`}>
              <UserIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-white">{c.name}</span>
              <span className="block truncate text-xs text-white/55">
                {c.job} · {c.citizenid}
              </span>
            </span>
            <span className={`text-[0.6rem] font-black tracking-[0.14em] uppercase ${on ? "text-neon" : "text-white/45"}`}>{on ? "Active" : busy === c.citizenid ? "…" : "Switch"}</span>
          </button>
        );
      })}
    </div>
  );
}
