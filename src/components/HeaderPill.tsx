import { Instagram } from "lucide-react";

export default function HeaderPill() {
  return (
    <header className="w-full flex flex-col items-center justify-center pt-8 pb-4 px-6 z-20 select-none pointer-events-auto">
      {/* 1. Slim Capsule Badge (Top Center) */}
      <div className="flex items-center gap-3 px-4 py-1.5 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-xl mb-4">
        <span className="font-mono text-[9px] tracking-widest-xl text-violet-300/90 font-bold uppercase">
          MIZUHARA NEURAL LINK
        </span>
      </div>

      {/* 2. Brand Name Header (Giant centered text with pink/violet atmospheric glow) */}
      <div className="relative text-center mb-6">
        <h1 className="text-5xl md:text-6xl font-black tracking-tighter italic text-white relative z-10 select-none drop-shadow-[0_0_35px_rgba(139,92,246,0.35)]">
          Mizuhara<span className="text-violet-500 font-serif">.</span>
        </h1>
        {/* Subtle background glow specific to brand name */}
        <div className="absolute inset-0 -top-4 bg-violet-600/10 blur-3xl rounded-full" />
      </div>

      {/* 3. Instagram Badge (Floating Top Right - we can position this absolutely or in a wrapper inside App.tsx, but here we can keep it neat or float it) */}
      <div className="absolute top-8 right-8 z-30">
        <a
          href="https://instagram.com/OM"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-all text-xs font-semibold tracking-wide hover:border-violet-500/30 text-neutral-300 hover:text-white"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse shadow-[0_0_8px_#ec4899]" />
          <span className="font-mono text-[11px] tracking-wider text-white/90">@OM</span>
        </a>
      </div>
    </header>
  );
}
