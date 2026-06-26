import { useEffect, useState } from "react";
import { Download, Sparkles, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if prompt was already captured globally
    if ((window as any).deferredInstallPrompt) {
      setDeferredPrompt((window as any).deferredInstallPrompt);
      setIsVisible(true);
    }

    const handleBeforeInstallPrompt = (e: any) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      // Stash the event so it can be triggered later
      (window as any).deferredInstallPrompt = e;
      setDeferredPrompt(e);
      // Update UI to show the install button
      setIsVisible(true);
      console.log("PWA 'beforeinstallprompt' event captured via component listener.");
    };

    const handleCustomPromptAvailable = () => {
      if ((window as any).deferredInstallPrompt) {
        setDeferredPrompt((window as any).deferredInstallPrompt);
        setIsVisible(true);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("pwa-prompt-available", handleCustomPromptAvailable);

    // Also check if app is already installed in standalone mode
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsVisible(false);
    }

    // Listen to successful installation
    window.addEventListener("appinstalled", () => {
      console.log("PWA App successfully installed.");
      setIsVisible(false);
      setDeferredPrompt(null);
      (window as any).deferredInstallPrompt = null;
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("pwa-prompt-available", handleCustomPromptAvailable);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Show the install prompt
    deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`PWA installation outcome: ${outcome}`);

    if (outcome === "accepted") {
      console.log("User accepted the PWA install prompt");
    } else {
      console.log("User dismissed the PWA install prompt");
    }

    // We've used the prompt, and can't use it again
    setDeferredPrompt(null);
    (window as any).deferredInstallPrompt = null;
    setIsVisible(false);
  };

  const dismissPrompt = () => {
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          id="pwa-install-banner"
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.95 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:w-96 p-[1px] rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-indigo-600 shadow-[0_0_30px_rgba(124,58,237,0.3)] z-40"
        >
          <div className="relative p-5 rounded-2xl bg-black/85 backdrop-blur-xl flex flex-col gap-4 text-left overflow-hidden border border-white/5">
            {/* Ambient Purple/Neon Radial Glow */}
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

            {/* Close Button */}
            <button
              id="pwa-close-btn"
              onClick={dismissPrompt}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-white/5 border border-white/5 text-neutral-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* App Info Header */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-purple-600/30 border border-purple-500/30 flex items-center justify-center text-purple-400 font-bold shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                <Sparkles className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-sm tracking-wide text-white">
                  Install Rem AI
                </h3>
                <p className="text-xs text-neutral-400">
                  Access your AI companion directly from your home screen.
                </p>
              </div>
            </div>

            {/* Benefits Row */}
            <div className="text-neutral-300 text-[11px] font-mono leading-relaxed bg-white/5 p-3 rounded-lg border border-white/5">
              🚀 True fullscreen standalone display<br />
              ⚡ Instant loading & offline audio caching<br />
              🔒 Encrypted per-user voice memories
            </div>

            {/* Install Button Trigger */}
            <button
              id="pwa-install-trigger"
              onClick={handleInstallClick}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-bold font-mono tracking-wider shadow-[0_0_20px_rgba(168,85,247,0.4)] hover:shadow-[0_0_25px_rgba(236,72,153,0.5)] transition-all transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>INSTALL REM APP</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
