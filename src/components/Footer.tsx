import { useEffect, useState } from "react";
import { HelpCircle, Info } from "lucide-react";

interface FooterProps {
  onInfoClick?: () => void;
}

export default function Footer({ onInfoClick }: FooterProps) {
  const [timeStr, setTimeStr] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, "0");
      const mins = now.getMinutes().toString().padStart(2, "0");
      const secs = now.getSeconds().toString().padStart(2, "0");
      setTimeStr(`${hours}:${mins}:${secs}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <footer className="w-full mt-auto py-6 px-8 z-10 flex flex-row items-end justify-between gap-4 font-sans select-none pointer-events-auto">
      {/* Left side */}
      <div className="text-[10px] text-left leading-relaxed tracking-wider text-neutral-500 font-mono font-bold uppercase">
        MIZUHARA OS V6.0<br />
        <span className="text-violet-400/75">DIRECTLY SYNCED WITH OM.</span>
      </div>

      {/* Center info trigger */}
      <button
        onClick={onInfoClick}
        className="text-neutral-500 hover:text-violet-400 p-2 transition-all cursor-pointer rounded-full hover:bg-white/5 active:scale-95"
        title="System Diagnostics & Guide"
      >
        <Info className="w-4 h-4" />
      </button>

      {/* Right side */}
      <div className="flex flex-col items-end gap-1 font-mono text-[10px] text-neutral-500">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          <span className="font-bold tracking-widest text-violet-400/85">NEURAL_LINK_STABLE</span>
        </div>
        <div className="text-sm font-black tracking-tight text-white/95 flex items-center gap-1">
          <span>{timeStr}</span>
          <span className="text-violet-400">⚡</span>
        </div>
      </div>
    </footer>
  );
}
