import { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  id?: string;
}

export default function GlassCard({ children, className = "", id }: GlassCardProps) {
  return (
    <div
      id={id}
      className={`relative overflow-hidden rounded-3xl glass-pill shadow-2xl transition-all duration-300 hover:border-white/15 ${className}`}
    >
      {/* Glossy top highlight line */}
      <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
      {children}
    </div>
  );
}
