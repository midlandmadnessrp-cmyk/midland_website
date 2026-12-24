"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BagIcon, GarageIcon, HomeIcon, UserIcon } from "./Icons";

const ITEMS = [
  { href: "/", label: "Home", icon: HomeIcon, match: (p: string) => p === "/" || p.startsWith("/rules") },
  { href: "/store", label: "Store", icon: BagIcon, match: (p: string) => p.startsWith("/store") || p.startsWith("/vip-store") || p.startsWith("/checkout") },
  { href: "/garage", label: "Garage", icon: GarageIcon, match: (p: string) => p.startsWith("/garage") },
  { href: "/profile", label: "Profile", icon: UserIcon, match: (p: string) => p.startsWith("/profile") || p.startsWith("/inventory") },
];

/** App-style tab bar on phones (and the installed PWA). Hidden on desktop where the header nav shows. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label="App">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neon/70 to-transparent" />
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon, match }) => {
          const on = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-[0.6rem] font-bold tracking-[0.16em] uppercase transition ${on ? "text-neon" : "text-white/55 active:text-white"}`}
              >
                {on && <span className="absolute inset-x-6 top-0 h-0.5 bg-neon shadow-[0_0_10px_#3dff5a]" />}
                <Icon className={`h-5 w-5 ${on ? "drop-shadow-[0_0_8px_rgba(61,255,90,0.7)]" : ""}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
