import React, { useEffect, useState, useRef } from "react";
import { 
  collection, 
  doc, 
  setDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot,
  deleteDoc
} from "firebase/firestore";
import { 
  Sparkles, 
  Mic, 
  MicOff, 
  RefreshCw, 
  Volume2, 
  Database, 
  User as UserIcon, 
  Cpu, 
  Settings, 
  Activity, 
  Flame, 
  Trash2, 
  ShieldAlert,
  HelpCircle,
  Clock,
  ArrowLeft,
  Monitor
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Local imports
import { db } from "./lib/firebase";
import { LiveSessionManager, SessionState } from "./lib/live-session";
import ParticleField from "./components/ParticleField";
import Orb from "./components/Orb";
import GlassCard from "./components/GlassCard";
import HeaderPill from "./components/HeaderPill";
import Footer from "./components/Footer";
import InstallAppButton from "./components/InstallAppButton";

interface Profile {
  userId: string;
  displayName: string;
  sassinessLevel: number;
  playfulnessLevel: number;
  currentMode?: "default" | "training" | "business" | "english";
  trainingScenario?: string;
  createdAt: string;
}

interface Memory {
  id: string;
  userId: string;
  key: string;
  value: string;
  category: "preference" | "fact" | "goal" | "emotion";
  createdAt: string;
}

interface Message {
  id: string;
  conversationId: string;
  userId: string;
  role: "user" | "assistant";
  transcript: string;
  createdAt: string;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: "mizuhara_guest_om",
      email: "omkumar97678@gmail.com",
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const currentUserId = "mizuhara_guest_om";

export default function App() {
  // Profile states
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("OM");
  const [sassiness, setSassiness] = useState(6);
  const [playfulness, setPlayfulness] = useState(7);
  const [currentMode, setCurrentMode] = useState<"default" | "training" | "business" | "english">("default");
  const [trainingScenario, setTrainingScenario] = useState("First Date in a Cafe");
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Memories & Conversations
  const [memories, setMemories] = useState<Memory[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState("");

  // Voice connection states
  const [voiceState, setVoiceState] = useState<SessionState>("disconnected");
  const [liveUserTranscript, setLiveUserTranscript] = useState("");
  const [liveModelTranscript, setLiveModelTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [sessionManager, setSessionManager] = useState<LiveSessionManager | null>(null);

  // Active UI views for the centered device capsule
  const [showBiometrics, setShowBiometrics] = useState(false);
  const [biometricsTab, setBiometricsTab] = useState<"memories" | "calibration" | "logs">("memories");
  const [showInfoOverlay, setShowInfoOverlay] = useState(false);

  // Scroll ref for transcripts
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Initialize conversationId dynamically
  useEffect(() => {
    setConversationId(`conv_${currentUserId}_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`);
  }, []);

  // Handle Profile loading & real-time sync
  useEffect(() => {
    // Reference to profile document in Firestore
    const profileRef = doc(db, "profiles", currentUserId);
    const unsubscribe = onSnapshot(profileRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as Profile;
        setProfile(data);
        setDisplayName(data.displayName || "OM");
        setSassiness(data.sassinessLevel ?? 6);
        setPlayfulness(data.playfulnessLevel ?? 7);
        setCurrentMode(data.currentMode ?? "default");
        setTrainingScenario(data.trainingScenario ?? "First Date in a Cafe");
      } else {
        // Create default profile if not exists
        const defaultProfile: Profile = {
          userId: currentUserId,
          displayName: "OM",
          sassinessLevel: 6,
          playfulnessLevel: 7,
          currentMode: "default",
          trainingScenario: "First Date in a Cafe",
          createdAt: new Date().toISOString()
        };
        setDoc(profileRef, defaultProfile).catch((error) => {
          handleFirestoreError(error, OperationType.WRITE, `profiles/${currentUserId}`);
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `profiles/${currentUserId}`);
    });

    return () => unsubscribe();
  }, []);

  // Sync memories in real-time
  useEffect(() => {
    const memoriesQuery = query(
      collection(db, "memories"),
      where("userId", "==", currentUserId),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(memoriesQuery, (snapshot) => {
      const items: Memory[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Memory);
      });
      setMemories(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, "memories");
    });

    return () => unsubscribe();
  }, []);

  // Sync messages / conversation transcripts in real-time
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    const messagesQuery = query(
      collection(db, `conversations/${conversationId}/messages`),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const items: Message[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Message);
      });
      setMessages(items);
      // Smooth scroll to bottom on new transcripts
      setTimeout(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `conversations/${conversationId}/messages`);
    });

    return () => unsubscribe();
  }, [conversationId]);

  // Initialize and coordinate LiveSessionManager
  useEffect(() => {
    const manager = new LiveSessionManager({
      onStateChange: (state) => {
        setVoiceState(state);
        if (state === "disconnected" || state === "listening") {
          // Reset live output streams on idle/state changes
          setLiveUserTranscript("");
          setLiveModelTranscript("");
        }
      },
      onUserTranscript: (text) => {
        setLiveUserTranscript(text);
        setLiveModelTranscript(""); // clear assistant text on new user turn
      },
      onModelTranscript: (text) => {
        setLiveModelTranscript(text);
      },
      onMemoryAdded: (memory) => {
        console.log("Memory successfully learned by Mizuhara:", memory);
      },
      onError: (err) => {
        setErrorMessage(err);
        setTimeout(() => setErrorMessage(""), 5000);
      }
    });

    setSessionManager(manager);

    return () => {
      manager.disconnect();
    };
  }, []);

  // Reset dialogue session / start a fresh conversation history
  const resetConversation = () => {
    if (sessionManager) {
      sessionManager.disconnect();
    }
    // Generate a unique new conversation identifier to start fresh with a clean view
    if (currentUserId) {
      setConversationId(`conv_${currentUserId}_${Date.now()}`);
    }
    setLiveUserTranscript("");
    setLiveModelTranscript("");
  };

  // Toggle visual voice connection (Wake/Sleep button)
  const toggleNeuralSync = async () => {
    if (!sessionManager || !currentUserId) return;

    if (voiceState === "disconnected" || voiceState === "error") {
      try {
        setErrorMessage("");
        await sessionManager.connect(currentUserId, conversationId);
      } catch (err: any) {
        setErrorMessage(err.message || "Failed to establish voice link.");
      }
    } else {
      sessionManager.disconnect();
    }
  };

  // Save voice configuration metrics
  const saveProfileSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);

    try {
      const profileRef = doc(db, "profiles", currentUserId);
      await setDoc(profileRef, {
        userId: currentUserId,
        displayName,
        sassinessLevel: Number(sassiness),
        playfulnessLevel: Number(playfulness),
        currentMode,
        trainingScenario,
        createdAt: profile?.createdAt || new Date().toISOString()
      });
      setIsUpdatingProfile(false);
    } catch (e) {
      setIsUpdatingProfile(false);
      handleFirestoreError(e, OperationType.WRITE, `profiles/${currentUserId}`);
    }
  };

  // Purge specific learned memories
  const deleteMemory = async (memoryId: string) => {
    try {
      await deleteDoc(doc(db, "memories", memoryId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `memories/${memoryId}`);
    }
  };

  // FULL-FEATURED APP DASHBOARD UI
  return (
    <div className="relative min-h-screen flex flex-col app-bg text-white overflow-x-hidden">
      <ParticleField />
      
      {/* Branding Header */}
      <HeaderPill />
      
      {/* Main Centered Content Area */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 z-10 flex flex-col items-center justify-center relative">
        
        {/* Device Capsule Container */}
        <GlassCard className="relative w-full max-w-[420px] p-6 rounded-[32px] border border-white/10 bg-black/40 backdrop-blur-3xl shadow-[0_0_50px_rgba(139,92,246,0.15)] flex flex-col justify-between min-h-[580px] overflow-hidden transition-all duration-300">
          
          {/* Top Status Header */}
          <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
            {/* Latency Sync */}
            <div className="flex items-center gap-1.5 text-neutral-500 font-mono text-[10px] tracking-wider uppercase">
              <Cpu className="w-3.5 h-3.5 text-violet-400" />
              <span>LATENCY: SYNC</span>
            </div>

            {/* Connection Status Indicator */}
            <div className="flex items-center gap-1.5 text-neutral-500 font-mono text-[10px] tracking-wider uppercase">
              <span className={`w-1.5 h-1.5 rounded-full ${
                voiceState === "disconnected" ? "bg-neutral-600" :
                voiceState === "connecting" ? "bg-amber-400 animate-pulse" : "bg-emerald-400 animate-pulse"
              }`} />
              <span>{voiceState === "disconnected" ? "DISCONNECTED" : voiceState.toUpperCase()}</span>
            </div>
          </div>

          {/* Dynamic Content Body */}
          <div className="flex-1 flex flex-col justify-between">
            <AnimatePresence mode="wait">
              {!showBiometrics ? (
                /* ORB & NEURAL SYNC SCREEN */
                <motion.div
                  key="neural-sync-screen"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex-1 flex flex-col items-center justify-between gap-4"
                >
                  {/* Error Notification Toast inside console */}
                  {errorMessage && (
                    <div className="w-full flex items-center gap-2 p-2.5 rounded-lg border border-red-500/20 bg-red-950/25 text-red-400 text-[10px] font-mono animate-pulse">
                      <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">{errorMessage}</span>
                    </div>
                  )}

                  {/* Core Glowing Breath Orb */}
                  <div className="relative py-4">
                    <Orb state={voiceState} />
                  </div>

                  {/* Operational Status Display */}
                  <div className="text-center space-y-1 mt-2">
                    {/* SYSTEM IDLE Style Status Heading */}
                    <h3 className="text-center text-xs font-mono font-bold tracking-[0.25em] text-violet-400 uppercase animate-fade-in">
                      {voiceState === "disconnected" && "SYSTEM IDLE"}
                      {voiceState === "connecting" && "HANDSHAKE"}
                      {voiceState === "listening" && "LISTENING"}
                      {voiceState === "speaking" && "TRANSMITTING"}
                      {voiceState === "error" && "SYSTEM ERROR"}
                    </h3>

                    {/* Sassy Conversational Quote */}
                    <p className="text-xs font-serif italic text-neutral-300 min-h-[36px] max-w-xs mx-auto leading-relaxed px-2 animate-fade-in">
                      {voiceState === "disconnected" && `Ready when you are... don't keep me waiting, ${displayName}~`}
                      {voiceState === "connecting" && "Establishing mental telemetry... stand by."}
                      {voiceState === "listening" && `I'm all ears, ${displayName}. What's on your mind?~`}
                      {voiceState === "speaking" && `Let me elaborate on that, my dear ${displayName}~`}
                      {voiceState === "error" && "Vocal link shattered. Re-establish connection."}
                    </p>

                    {/* Dynamic Device detail status description */}
                    <p className="text-[10px] font-mono text-neutral-600 tracking-wide mt-1.5 uppercase">
                      {voiceState === "disconnected" && "Mac control idle."}
                      {voiceState === "connecting" && "Initializing socket handshake..."}
                      {voiceState === "listening" && "Direct vocal sync active."}
                      {voiceState === "speaking" && "Voice output waves active."}
                      {voiceState === "error" && "Telemetry link broken."}
                    </p>
                  </div>

                  {/* Scrolling Live HUD Ticker Box (Only shows if there's text) */}
                  {(liveUserTranscript || liveModelTranscript) && (
                    <div className="w-full bg-black/40 border border-white/5 rounded-xl p-3 font-mono text-[11px] leading-relaxed mt-2 animate-fade-in">
                      {liveUserTranscript && (
                        <div className="text-neutral-400">
                          <span className="text-violet-400 font-bold">YOU:</span> {liveUserTranscript}
                        </div>
                      )}
                      {liveModelTranscript && (
                        <div className="text-neutral-200 mt-1">
                          <span className="text-pink-400 font-bold">MIZUHARA:</span> {liveModelTranscript}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Primary Action Buttons */}
                  <div className="w-full flex items-center justify-between gap-3 pt-4 border-t border-white/5 mt-4">
                    {/* Wake Me Up / Sleep Me Pill Button */}
                    <button
                      onClick={toggleNeuralSync}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-full text-[10px] font-mono font-black tracking-widest cursor-pointer transition-all active:scale-95 select-none ${
                        voiceState === "disconnected" || voiceState === "error"
                          ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.35)]"
                          : "bg-red-600 hover:bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.25)]"
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                      <span>{voiceState === "disconnected" || voiceState === "error" ? "WAKE ME UP" : "TERMINATE LINK"}</span>
                    </button>

                    {/* Biometrics Option Button (Styled like SHOW SCREEN) */}
                    <button
                      onClick={() => setShowBiometrics(true)}
                      className="flex items-center justify-center gap-2 py-3 px-5 rounded-full text-[10px] font-mono font-black tracking-widest border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-white cursor-pointer transition-all active:scale-95 select-none"
                    >
                      <Monitor className="w-3.5 h-3.5 text-neutral-400" />
                      <span>BIOMETRICS</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                /* AGENT COGNITIVE BIOMETRICS SCREEN */
                <motion.div
                  key="cognitive-biometrics-screen"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex-1 flex flex-col justify-between gap-3 min-h-[460px]"
                >
                  {/* Top Back Trigger */}
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setShowBiometrics(false)}
                      className="flex items-center gap-1.5 text-neutral-400 hover:text-white transition-all text-[10px] font-mono font-bold tracking-widest cursor-pointer active:scale-95 uppercase"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>NEURAL SYNC</span>
                    </button>
                    <span className="text-[10px] font-mono text-violet-400/80 tracking-wider uppercase font-bold">BIOMETRICS CORE</span>
                  </div>

                  {/* Tabs bar */}
                  <div className="flex border-b border-white/10 mt-3 text-[9px] font-mono tracking-widest uppercase font-bold">
                    <button
                      onClick={() => setBiometricsTab("memories")}
                      className={`flex-1 pb-2 text-center border-b-2 transition-all ${
                        biometricsTab === "memories" ? "border-violet-500 text-violet-400 font-black" : "border-transparent text-neutral-500 hover:text-neutral-300"
                      }`}
                    >
                      🧠 MEMORIES ({memories.length})
                    </button>
                    <button
                      onClick={() => setBiometricsTab("calibration")}
                      className={`flex-1 pb-2 text-center border-b-2 transition-all ${
                        biometricsTab === "calibration" ? "border-violet-500 text-violet-400 font-black" : "border-transparent text-neutral-500 hover:text-neutral-300"
                      }`}
                    >
                      🎛️ CORE MATRIX
                    </button>
                    <button
                      onClick={() => setBiometricsTab("logs")}
                      className={`flex-1 pb-2 text-center border-b-2 transition-all ${
                        biometricsTab === "logs" ? "border-violet-500 text-violet-400 font-black" : "border-transparent text-neutral-500 hover:text-neutral-300"
                      }`}
                    >
                      📜 LOGS
                    </button>
                  </div>

                  {/* Tab Scroll Content Viewport */}
                  <div className="flex-1 py-4 flex flex-col justify-between min-h-[310px]">
                    {biometricsTab === "memories" && (
                      <div className="flex-1 overflow-y-auto max-h-[300px] pr-1 space-y-3 custom-scrollbar">
                        {memories.length === 0 ? (
                          <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center font-mono py-12">
                            <HelpCircle className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
                            <p className="text-neutral-400 text-[11px]">Memory buffer empty.</p>
                            <p className="text-neutral-600 text-[9px] mt-2 leading-relaxed">
                              Say phrases like:<br />
                              <span className="text-violet-400">"remember my favorite food is ramen"</span><br />
                              to record cognitive traits.
                            </p>
                          </div>
                        ) : (
                          memories.map((m) => (
                            <div key={m.id} className="relative p-3 rounded-xl border border-white/5 bg-white/[0.02] flex flex-col justify-between gap-2 hover:bg-white/[0.04] transition-all">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className={`px-2 py-0.5 rounded text-[8px] font-mono uppercase tracking-widest font-bold ${
                                    m.category === "preference" ? "bg-cyan-500/10 border border-cyan-500/20 text-cyan-400" :
                                    m.category === "goal" ? "bg-amber-500/10 border border-amber-500/20 text-amber-400" :
                                    m.category === "emotion" ? "bg-pink-500/10 border border-pink-500/20 text-pink-400" :
                                    "bg-violet-500/10 border border-violet-500/20 text-violet-400"
                                  }`}>
                                    {m.category}
                                  </span>
                                  <span className="text-[8px] font-mono text-neutral-600">
                                    {new Date(m.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <h5 className="font-bold text-[11px] text-neutral-200 capitalize tracking-wide font-mono">{m.key.replace(/_/g, " ")}</h5>
                                <p className="text-[10px] text-neutral-400 font-mono leading-relaxed break-words">{m.value}</p>
                              </div>
                              <div className="flex justify-end pt-1 border-t border-white/5">
                                <button
                                  onClick={() => deleteMemory(m.id)}
                                  className="text-[9px] font-mono text-neutral-600 hover:text-red-400 flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Wipe Memory</span>
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {biometricsTab === "calibration" && (
                      <form onSubmit={saveProfileSettings} className="space-y-4 flex flex-col justify-between flex-1 min-h-[300px]">
                        <div className="space-y-4">
                          <div>
                            <label className="block text-[8px] font-mono tracking-wider text-neutral-400 mb-1.5 uppercase">
                              User Display Name
                            </label>
                            <input
                              type="text"
                              required
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-black/40 font-mono text-xs text-white focus:outline-none focus:border-violet-500/50 transition-all shadow-inner"
                              placeholder="OM"
                            />
                            <p className="text-[9px] text-neutral-500 font-mono mt-1">
                              Labels addressing you in voice telemetry.
                            </p>
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1 font-mono text-[9px]">
                              <span className="tracking-wider text-neutral-400 uppercase">Sassiness Index</span>
                              <span className="text-violet-400 font-bold">{sassiness}/10</span>
                            </div>
                            <input
                              type="range"
                              min="1"
                              max="10"
                              value={sassiness}
                              onChange={(e) => setSassiness(Number(e.target.value))}
                              className="w-full accent-violet-500 h-1 rounded-lg bg-neutral-800 cursor-pointer"
                            />
                            <p className="text-[9px] text-neutral-500 font-mono mt-1">
                              Wit, dynamic banter, and light sarcasm level.
                            </p>
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1 font-mono text-[9px]">
                              <span className="tracking-wider text-neutral-400 uppercase">Playfulness Matrix</span>
                              <span className="text-violet-400 font-bold">{playfulness}/10</span>
                            </div>
                            <input
                              type="range"
                              min="1"
                              max="10"
                              value={playfulness}
                              onChange={(e) => setPlayfulness(Number(e.target.value))}
                              className="w-full accent-violet-500 h-1 rounded-lg bg-neutral-800 cursor-pointer"
                            />
                            <p className="text-[9px] text-neutral-500 font-mono mt-1">
                              Casual vocal tones and lighthearted humor.
                            </p>
                          </div>

                          <div>
                            <label className="block text-[8px] font-mono tracking-wider text-neutral-400 mb-1.5 uppercase">
                              Active Cognitive Mode
                            </label>
                            <select
                              value={currentMode}
                              onChange={(e) => setCurrentMode(e.target.value as any)}
                              className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-black/40 font-mono text-xs text-white focus:outline-none focus:border-violet-500/50 transition-all shadow-inner cursor-pointer"
                            >
                              <option value="default" className="bg-neutral-900 text-white">Sassy Companion (Default)</option>
                              <option value="training" className="bg-neutral-900 text-white">Communication Skills Trainer</option>
                              <option value="business" className="bg-neutral-900 text-white">Entrepreneurship & Business Coach</option>
                              <option value="english" className="bg-neutral-900 text-white">English Conversation Partner</option>
                            </select>
                            <p className="text-[9px] text-neutral-500 font-mono mt-1">
                              Switch Mizuhara's operational goal and personality focus.
                            </p>
                          </div>

                          {currentMode === "training" && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-1.5"
                            >
                              <label className="block text-[8px] font-mono tracking-wider text-neutral-400 uppercase">
                                Training Scenario
                              </label>
                              <input
                                type="text"
                                required
                                value={trainingScenario}
                                onChange={(e) => setTrainingScenario(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-black/40 font-mono text-xs text-white focus:outline-none focus:border-violet-500/50 transition-all shadow-inner"
                                placeholder="e.g., First Date in a Cafe"
                              />
                              <p className="text-[9px] text-neutral-500 font-mono">
                                Role-play setup (e.g., Job Interview, First Date, Stubborn Seller).
                              </p>
                            </motion.div>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={isUpdatingProfile}
                          className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-mono text-[10px] font-bold tracking-widest transition-all transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
                        >
                          <Cpu className="w-3.5 h-3.5" />
                          <span>{isUpdatingProfile ? "CALIBRATING CORE..." : "APPLY COGNITIVE MATRIX"}</span>
                        </button>
                      </form>
                    )}

                    {biometricsTab === "logs" && (
                      <div className="flex-1 flex flex-col justify-between gap-3 min-h-[300px]">
                        <div className="flex-1 overflow-y-auto max-h-[240px] bg-black/20 rounded-xl p-3 border border-white/5 space-y-2.5 custom-scrollbar font-mono text-[10px]">
                          {messages.length === 0 ? (
                            <p className="text-neutral-600 italic text-center py-8">Dialogue registry clean. Initiate connection to record transcripts.</p>
                          ) : (
                            messages.map((m) => (
                              <div key={m.id} className="leading-relaxed">
                                <span className={m.role === "user" ? "text-violet-400 font-bold" : "text-pink-500 font-bold"}>
                                  {m.role === "user" ? `${displayName}: ` : "Mizuhara: "}
                                </span>
                                <span className="text-neutral-300">{m.transcript}</span>
                              </div>
                            ))
                          )}
                          <div ref={transcriptEndRef} />
                        </div>

                        <button
                          onClick={resetConversation}
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-full border border-violet-500/20 hover:bg-violet-950/20 text-violet-400 text-[10px] font-mono hover:text-violet-300 transition-all cursor-pointer active:scale-95"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>RESET DIALOGUE TRANSCRIPTS</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Back triggers at bottom */}
                  <button
                    onClick={() => setShowBiometrics(false)}
                    className="w-full py-2.5 rounded-full border border-white/10 hover:bg-white/[0.04] text-neutral-300 hover:text-white text-[10px] font-mono font-bold tracking-widest transition-all cursor-pointer uppercase text-center active:scale-95"
                  >
                    Exit Biometrics Core
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </GlassCard>
      </main>

      {/* Diagnostic Telemetry Rules Overlay Pop-up */}
      <AnimatePresence>
        {showInfoOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none pointer-events-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="w-full max-w-sm p-6 rounded-[28px] border border-white/10 bg-neutral-950/90 shadow-2xl space-y-4 font-sans text-white"
            >
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <Cpu className="w-5 h-5 text-violet-400" />
                <h4 className="font-bold text-xs tracking-widest font-mono text-white uppercase">Mizuhara OS Diagnostics</h4>
              </div>
              
              <div className="space-y-3 text-[11px] font-mono leading-relaxed text-neutral-400">
                <p>
                  <strong className="text-violet-400 uppercase">Operational Protocol:</strong> Mizuhara is an AI speech companion powered by Gemini Live. She listens, remembers your details in a persistent Firestore index, and adapts her sassy and playful personality directly in real-time.
                </p>
                <p>
                  <strong className="text-violet-400 uppercase">Voice Sync Commands:</strong>
                  <br />
                  • "Mizuhara, remember that [fact]..."
                  <br />
                  • "My favorite [x] is [y]..."
                  <br />
                  • "What do you know about me?"
                </p>
                <p>
                  <strong className="text-violet-400 uppercase">Interactive Biometrics:</strong> Tap <span className="text-white font-bold">BIOMETRICS</span> inside the console to manually calibrate cognitive attributes (Sassiness Index, User Display Name, Playfulness) or to review and prune learned facts.
                </p>
                <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] text-neutral-500">
                  <span>LATENCY SHIELD: ACTIVE</span>
                  <span>SYNTAX FLUIDITY: 99.2%</span>
                </div>
              </div>

              <button
                onClick={() => setShowInfoOverlay(false)}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-mono text-[10px] font-bold tracking-widest transition-all cursor-pointer text-center active:scale-95"
              >
                DISMISS DIAGNOSTICS
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PWA Activation Overlay Button */}
      <InstallAppButton />

      {/* Global OS Footer */}
      <Footer onInfoClick={() => setShowInfoOverlay(!showInfoOverlay)} />
    </div>
  );
}
