"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useBasket } from "./BasketProvider";
import { CoinIcon, LogoutIcon } from "./Icons";
import { coins } from "@/lib/format";
import type { Account } from "@/lib/portal";

const TABS = [
  { href: "/profile", label: "Profile" },
  { href: "/garage", label: "Garage" },
  { href: "/inventory", label: "Inventory" },
  { href: "/vip-store", label: "VIP Store" },
];

async function post(url: string, body: object = {}) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

/** Sticky portal bar under the header: section tabs plus the logged-in account. */
export function PortalTabs({ account }: { account: Account | null }) {
  const pathname = usePathname();

  return (
    <div className="sticky top-[calc(5rem+env(safe-area-inset-top))] z-30 border-y border-line bg-ink/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 px-4 sm:px-6">
        <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto py-2.5 [scrollbar-width:none]">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`flex shrink-0 items-center gap-2 rounded-md px-4 py-2 text-[0.72rem] font-bold tracking-[0.16em] uppercase transition ${
                pathname.startsWith(t.href) ? "bg-neon text-ink shadow-[0_0_20px_-4px_#3dff5a]" : "text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {account && <AccountControls account={account} />}
      </div>
    </div>
  );
}

function AccountControls({ account }: { account: Account }) {
  const router = useRouter();
  const { toast } = useBasket();
  const [busy, setBusy] = useState(false);

  const switchTo = async (citizenid: string) => {
    setBusy(true);
    const { ok, data } = await post("/api/profile/character", { citizenid });
    setBusy(false);
    if (!ok) return toast(data.error ?? "Couldn't switch character.", "err");
    toast("Character switched");
    router.refresh();
  };

  const logout = async () => {
    setBusy(true);
    const { ok } = await post("/api/auth/logout").catch(() => ({ ok: false }));
    setBusy(false);
    if (!ok) return toast("Couldn't log out. Please try again.", "err");
    toast("Logged out");
    router.refresh();
  };

  return (
    <div className="flex w-full items-center gap-2 pb-2.5 sm:w-auto sm:pb-0">
      {account.coins !== null && (
        <Link
          href="/vip-store"
          className="flex items-center gap-2 rounded-md border border-line bg-neon/5 px-3 py-2 text-xs font-bold text-neon transition hover:border-neon/60"
          title="Server Coins"
        >
          <CoinIcon className="h-4 w-4" />
          {coins(account.coins)}
        </Link>
      )}

      {account.characters.length > 1 ? (
        <select
          value={account.current ?? ""}
          disabled={busy}
          onChange={(e) => switchTo(e.target.value)}
          aria-label="Active character"
          className="min-w-0 flex-1 rounded-md border border-line bg-panel-2 px-3 py-2 text-xs font-bold text-white outline-none focus:border-neon/60 sm:flex-none"
        >
          {account.characters.map((c) => (
            <option key={c.citizenid} value={c.citizenid}>
              {c.name} · {c.citizenid}
            </option>
          ))}
        </select>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate rounded-md border border-line px-3 py-2 text-xs font-bold text-white/90 sm:flex-none">
          <span className="h-2 w-2 shrink-0 rounded-full bg-neon shadow-[0_0_8px_#3dff5a]" />
          {account.characters[0]?.name ?? account.name}
        </span>
      )}

      <button onClick={logout} disabled={busy} title="Log out" aria-label="Log out" className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-white/60 transition hover:bg-white/5 hover:text-white">
        <LogoutIcon />
      </button>
    </div>
  );
}
