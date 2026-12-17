import type { Metadata } from "next";
import { ServerIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Offline", robots: { index: false, follow: false } };

export default function Offline() {
  return (
    <div className="noise bg-city relative grid min-h-[80dvh] place-items-center overflow-hidden px-4 pt-32 pb-16">
      <div className="grid-lines absolute inset-0" />
      <div className="relative w-full max-w-xl text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-neon/10 text-neon ring-1 ring-neon/40 shadow-[0_0_60px_-6px_#3dff5a]">
          <ServerIcon className="h-9 w-9" />
        </div>
        <h1 className="mt-8 leading-[0.88]">
          <span className="chrome block text-5xl sm:text-6xl">No</span>
          <span className="brush block -rotate-2 text-6xl sm:text-7xl">Signal</span>
        </h1>
        <p className="mx-auto mt-6 max-w-md text-white/65">You&apos;re offline. Reconnect to check the city, your garage and your coins.</p>
      </div>
    </div>
  );
}
