import Link from "next/link";
import { CoinIcon, StarIcon } from "./Icons";

/** Toggle between the Tebex store (real money) and the VIP store (Server Coins). */
export function StoreSwitch({ active }: { active: "tebex" | "vip" }) {
  const item = (on: boolean) =>
    `chamfer flex items-center gap-2 px-4 py-2.5 text-[0.7rem] font-black tracking-[0.18em] uppercase transition [--c:8px] ${
      on ? "bg-neon text-ink shadow-[0_0_24px_-4px_#3dff5a]" : "text-white/65 hover:bg-white/5 hover:text-white"
    }`;
  return (
    <div className="mx-auto mt-8 inline-flex gap-1 rounded-lg border border-line bg-panel/80 p-1">
      <Link href="/store" className={item(active === "tebex")} aria-current={active === "tebex" ? "page" : undefined}>
        <StarIcon className="h-4 w-4" /> Supporter Store
      </Link>
      <Link href="/vip-store" className={item(active === "vip")} aria-current={active === "vip" ? "page" : undefined}>
        <CoinIcon className="h-4 w-4" /> VIP Coin Store
      </Link>
    </div>
  );
}
