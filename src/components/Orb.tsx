import { motion } from "motion/react";

interface OrbProps {
  state: "disconnected" | "connecting" | "listening" | "speaking" | "error";
}

export default function Orb({ state }: OrbProps) {
  // Determine orb colors and shadow glows based on voice session state
  let orbBg = "bg-neutral-800 border-neutral-700";
  let glowColor = "rgba(64, 64, 64, 0.4)";
  let rippleColor = "border-neutral-800";

  if (state === "connecting") {
    orbBg = "bg-gradient-to-r from-amber-500 to-purple-600 animate-pulse";
    glowColor = "rgba(168, 85, 247, 0.5)";
    rippleColor = "border-amber-500/20";
  } else if (state === "listening") {
    orbBg = "bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500";
    glowColor = "rgba(139, 92, 246, 0.7)";
    rippleColor = "border-purple-500/40";
  } else if (state === "speaking") {
    orbBg = "bg-gradient-to-tr from-fuchsia-500 via-violet-600 to-cyan-400";
    glowColor = "rgba(236, 72, 153, 0.85)";
    rippleColor = "border-fuchsia-500/50";
  } else if (state === "error") {
    orbBg = "bg-gradient-to-r from-red-600 to-rose-500";
    glowColor = "rgba(239, 68, 68, 0.7)";
    rippleColor = "border-red-500/30";
  }

  return (
    <div className="relative flex items-center justify-center w-64 h-64 mx-auto my-8 select-none">
      {/* Outer Ripple 1 */}
      {state !== "disconnected" && (
        <motion.div
          animate={{
            scale: state === "listening" ? [1, 1.8, 1] : state === "speaking" ? [1, 2.1, 1] : [1, 1.4, 1],
            opacity: state === "listening" ? [0.4, 0, 0.4] : state === "speaking" ? [0.6, 0, 0.6] : [0.2, 0, 0.2],
          }}
          transition={{
            duration: state === "speaking" ? 1.5 : 2.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className={`absolute inset-0 rounded-full border ${rippleColor} pointer-events-none`}
        />
      )}

      {/* Outer Ripple 2 */}
      {state !== "disconnected" && (
        <motion.div
          animate={{
            scale: state === "listening" ? [1, 2.3, 1] : state === "speaking" ? [1, 2.6, 1] : [1, 1.7, 1],
            opacity: state === "listening" ? [0.2, 0, 0.2] : state === "speaking" ? [0.4, 0, 0.4] : [0.1, 0, 0.1],
          }}
          transition={{
            duration: state === "speaking" ? 1.8 : 3.0,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.5,
          }}
          className={`absolute inset-0 rounded-full border ${rippleColor} pointer-events-none`}
        />
      )}

      {/* Ambient Rotating Tech Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          duration: state === "speaking" ? 8 : state === "listening" ? 12 : 20,
          repeat: Infinity,
          ease: "linear",
        }}
        className={`absolute w-[110%] h-[110%] rounded-full border border-dashed ${
          state === "disconnected"
            ? "border-neutral-800"
            : state === "connecting"
            ? "border-amber-500/30"
            : state === "listening"
            ? "border-purple-500/40"
            : state === "speaking"
            ? "border-fuchsia-500/50"
            : "border-red-500/30"
        } pointer-events-none`}
      />

      {/* Inner Glowing Layer */}
      <motion.div
        animate={{
          scale: state === "listening" ? [1, 1.15, 1] : state === "speaking" ? [1, 1.25, 1] : [1, 1.05, 1],
        }}
        transition={{
          duration: state === "speaking" ? 1.0 : state === "listening" ? 1.6 : 3.0,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className={`w-36 h-36 rounded-full flex items-center justify-center border border-white/25 transition-all duration-500 ${orbBg} ${
          state === "connecting"
            ? "orb-glow-connecting"
            : state === "listening"
            ? "orb-glow"
            : state === "speaking"
            ? "orb-glow-speaking"
            : state === "error"
            ? "orb-glow-error"
            : "shadow-[0_0_40px_rgba(255,255,255,0.05)]"
        } z-10`}
      >
        {/* Core Center Pulse */}
        <div className="w-24 h-24 rounded-full border border-white/20 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-white/80 blur-[2px] animate-pulse" />
        </div>
      </motion.div>

      {/* Rotating Orbital elements */}
      {state !== "disconnected" && (
        <div 
          className="absolute inset-[-16px] border border-violet-500/20 rounded-full animate-spin pointer-events-none" 
          style={{ animationDuration: "8s" }}
        >
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${
            state === "connecting" ? "bg-amber-400 shadow-[0_0_10px_#f59e0b]" :
            state === "speaking" ? "bg-pink-400 shadow-[0_0_10px_#ec4899]" :
            state === "error" ? "bg-red-500 shadow-[0_0_10px_#ef4444]" :
            "bg-violet-400 shadow-[0_0_10px_#a78bfa]"
          }`} />
        </div>
      )}
    </div>
  );
}
