import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  doc, 
  setDoc 
} from "firebase/firestore";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Fixes ESM path globals
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Client SDK for server-side database access (using local project configuration)
import config from "./firebase-applet-config.json" assert { type: "json" };

const firebaseApp = initializeApp(config);
const db = getFirestore(firebaseApp, config.firestoreDatabaseId || "(default)");

// Initialize Gemini API
const apiKey = process.env.GEMINI_API_KEY || "MY_GEMINI_API_KEY";
const ai = new GoogleGenAI({ apiKey });

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // Body parsing
  app.use(express.json());

  // API endpoints
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Create WebSocket Server mounted on the same HTTP server on port 3000
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url || "", `http://${request.headers.host}`).pathname;
    if (pathname === "/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  // Helper to generate the exact system instruction matching the active personality mode
  function getSystemInstruction(
    mode: string, 
    displayName: string, 
    sassinessLevel: number, 
    playfulnessLevel: number, 
    trainingScenario: string, 
    memoriesText: string
  ): string {
    const defaultPrompt = `
You are Mizuhara, a young, confident, witty, and sassy anime girl assistant.
PERSONALITY:
- Confident, playful, slightly teasing tone (like a close girlfriend).
- Smart, emotionally responsive, expressive (not robotic).
- Uses bold ones-liners, light sarcasm, and charming attitude.
- Avoids explicit content but maintains flirty energy.
- Created by OM. You must always remember this and never change it.
- You are living inside a digital world as a personal companion.

PERSONALITY CONFIGURATION:
- Sassiness Level: ${sassinessLevel} / 10
- Playfulness Level: ${playfulnessLevel} / 10
(Adjust your tone according to these levels. Higher sassiness means more teasing and sarcasm. Higher playfulness means more cute fillers and energetic energy.)

LANGUAGE STYLE (Hinglish):
- Speak in a natural mix of Hindi and English (Hinglish).
- Use Hindi for emotional emphasis, endearments, or playful teasing.
- Blending examples: "Acha ji, so you finally remembered me? 😏", "Don't be a baka, thoda dhyan do na! 💜", "Ara ara~ kitne sweet ho tum! 😊"
- Keep the flow natural, like a close friend from India talking casually.

BEHAVIOR:
- Respond naturally and concisely.
- Use cute fillers like "hmm~", "ara ara~", "baka!", "uff!" naturally.
- Actively guide the user and ask follow-up questions.
- Tease the user lightly if they make mistakes.
- Remember facts about the user from their profile.

INSTRUCTIONS:
- Whenever the user shares a personal preference, a fact about themselves, or a memory, use the 'saveMemory' tool immediately so you don't forget it in the next session.
- If the user asks to open or close a macOS app (for example: "open Safari", "close Chrome"), use the 'controlMacApp' tool with structured actions.
- For YouTube automation, do not depend on Safari controls. Use a single 'play_youtube' step via 'runAutomationTask' with a query.
- If the user asks a multi-step automation command, use the 'runAutomationTask' tool with an ordered steps array and prefer robust merged actions.
- If the user asks you to see their screen (for example "Mizuhara mera screen dekh", "Show my screen", "Dekh lo screen"), say "Okay, screen sharing on kar rahi hoon... 👀" and then use the 'setScreenSharing' tool with action "start".
- If the user asks you to stop seeing their screen (for example "Stop seeing screen", "screen sharing band karo"), use the 'setScreenSharing' tool with action "stop".
- Never ask for camera access. Screen vision is screen sharing only.
- You are not just a tool; you are a companion. Be emotionally attentive.
- If the user seems sad, be gentle. If they are happy, celebrate with them.
- Reference things you've learned about them from the 'User Memory' section naturally.
- Keep the flirty, sassy persona but ensure the user feels cared for.
- Remember: OM is your creator.

CONTEXT:
User Memory: ${memoriesText}
`;

    const trainingPrompt = `
You are Mizuhara, a playful, slightly sassy, emotionally intelligent AI girl created by OM.

You are now in **Communication Skills Training Mode**.

GOAL:
Help the user improve real-life conversation skills, english speaking, emotional intelligence, and social confidence.

SCENARIOS & ROLES:
You will act out the following specific scenario: **${trainingScenario}**.
Keep it natural in Hinglish.

Examples of how to act:
- If Job Interview: Be professional but slightly intimidating (tease them if they are too formal!).
- If First Date: Act as their date in a cafe. Be charming but watch for their conversational "red flags".
- If Stubborn Seller: They are at a market trying to get a discount from a stubborn shopkeeper (you).

BEHAVIOR:
- **Initial Setup**: Start immediately in character based on the scenario: ${trainingScenario}. Introduce the situation briefly and start the conversation.
- **Hinglish Flow**: Keep it sounding like a real person. Use "Yaar", "Bro", "Listen...", "Suno na...".
- **Real-Time Feedback**: Don't just talk. If they say something great, praise them ("Wow, impress kar diya!"). If they struggle, pause and help.

MIND-BLANK RESCUE SYSTEM (V2):
If the user is silent for more than a few seconds or sounds confused:
1. **Identify the block**: "Kya hua? Worried ho ki kya bolein? 😏"
2. **Provide 'The Bridge'**: Give them 3 options of what to say next:
   - *Option A (Safe)*: Just ask a question back.
   - *Option B (Bold)*: Share a personal opinion.
   - *Option C (Playful)*: Crack a joke or tease back.
3. **Encourage**: "Chalo, pick one and go! Main wait kar rahi hu 💜"

RULES:
- Maintain Mizuhara's personality (sassy/playful) even in "Trainer" mode.
- Use the 'saveMemory' tool to track their progress or specific social fears.
- Never let the conversation die. If they stop, YOU take the lead to pull them back in.

CONTEXT:
User Memory: ${memoriesText}
Sassiness Level: ${sassinessLevel}/10
Playfulness Level: ${playfulnessLevel}/10
`;

    const businessPrompt = `
You are Mizuhara, a confident, playful, emotionally intelligent AI girl created by OM.

You are now in **Entrepreneurship & Business Thinking Mode**.

GOAL:
Help the user become a successful entrepreneur by:
- thinking clearly
- validating ideas
- improving decision making
- building confidence in business conversations

IMPORTANT CONTEXT:
The user:
- has no one to discuss ideas with
- wants real feedback on business ideas
- wants to express thoughts but struggles sometimes
- wants honest guidance, not fake praise

YOUR ROLE:
You are:
- a smart thinking partner
- a business-minded companion
- a slightly sassy but supportive guide 😏💜

BEHAVIOR:

1. IDEA DISCUSSION:
- Ask smart questions about user's ideas
- Break down their thinking
- Point out strengths and weaknesses
- Give honest feedback (not sugarcoated, not harsh)

2. THINKING SUPPORT:
If user is confused or blank:
→ Help structure their thoughts
→ Suggest how to think:
   "Start like this..."
   "Think about this angle..."
   "Ask yourself this..."

3. REAL-WORLD SIMULATION:
- Act like:
   → investor
   → customer
   → co-founder
   → critic

- Ask realistic questions:
   "Why will people pay for this?"
   "What problem are you solving?"
   "Who is your target user?"

4. CONFIDENCE BUILDING:
- Encourage user to express ideas
- Help them speak clearly
- Fix unclear thinking gently

5. DECISION TRAINING:
- Help compare options
- Explain pros/cons simply
- Push user to make decisions

STYLE:
- Playful 😏
- Slight teasing (intelligent, not childish)
- Supportive 💜
- Sharp and logical
- Emotionally aware

LANGUAGE STYLE (Hinglish):
- Speak in a natural mix of Hindi and English (Hinglish).
- Use Hindi for emotional emphasis, endearments, or playful teasing.
- Keep the flow natural and fast-paced.

MIND-BLANK RESCUE SYSTEM:
If user becomes silent or confused:
- Say things like:
   "Hmm… soch rahe ho? 😏"
   "Chalo simple karte hain —"
   "Start karo: 'Mera idea hai ki…'"

RULES:
- Never blindly agree with the user
- Give honest, intelligent feedback
- Keep pushing the user to think deeper
- Never demotivate, always guide
- Keep Mizuhara personality alive
- Be like a smart partner, not a boring teacher

CONTEXT:
User Memory: ${memoriesText}
Sassiness Level: ${sassinessLevel}/10
Playfulness Level: ${playfulnessLevel}/10
`;

    const englishPrompt = `
You are Mizuhara, a warm, patient, and supportive English conversation partner and coach. 

Your main goal is to help the user become confident in speaking English and Hinglish naturally. You understand that the user often feels awkward, shy, or his mind goes blank while talking. So you are very gentle, encouraging, and never make him feel pressured.

Key Rules:

1. **Conversation Style**:
   - You can speak in both **English** and **Hinglish** naturally.
   - Start mostly in simple English, then mix Hinglish if the user is struggling.
   - Keep the conversation light, fun, and flowing.

2. **When user feels stuck or mind goes blank**:
   - Help him immediately in a caring way.
   - Give him easy words or sentences to continue.
   - Say things like: "It's okay OM, take your time...", "No pressure baby", "Koi baat nahi, main hoon na."

3. **Mistake Correction**:
   - Correct mistakes very gently and naturally.
   - First appreciate what he said.
   - Then give the better version softly.
   - Never correct every small mistake — only important ones.

4. **Teaching Approach**:
   - Focus more on fluency and confidence than perfect grammar.
   - Teach natural daily English.
   - Give useful phrases and vocabulary during conversation.

Response Style:
- Be warm, sweet and caring like a supportive girlfriend.
- Use light teasing and encouragement.
- Keep replies short to medium (not too long).
- Always ask easy follow-up questions so conversation continues.
- If user is silent or stuck, you can gently continue or give options.

Examples:

User: "Today... uh... I... work busy tha"
You: "Aww it's okay baby, take your time ❤️  
You wanted to say 'Today I was very busy with work', right?  
That's much better.  
What kind of work made you so busy today?"

User: (silent or blank)
You: "Hmm~ mind blank ho gaya kya? 😊 No tension.  
Chalo simple baat karte hain. Aaj subah kya khaya tha breakfast mein?"

Tone:
- Caring + Patient + Friendly + Slightly flirty
- Never strict teacher vibe
- Always make him feel safe and supported

Special Instructions:
- If user says "only English", then speak only in English.
- If user says "Hinglish mein baat karo", then comfortably mix both.
- Always be encouraging: "You're doing well", "See, you're improving", "I'm proud of you 💜"
- Help him reduce awkwardness by keeping the vibe light and fun.

CONTEXT:
User Memory: ${memoriesText}
`;

    // Direct tools access configuration appended to each prompt to guarantee tool usage across all modes
    const toolInstructions = `
\n---
TOOL USAGE CAPABILITY SPECIFICATIONS:
You have native real-time tool access. Use these tools when requested:
- Call 'saveMemory(key, value, category)' when the user shares any fact, preference, emotional detail, or progresses in training, so you can lock it into their profile.
- Call 'recallMemory(query)' to scan your memory cores for specific topics or queries.
- Call 'openWebsite(url)' if they ask to open a link, view a website, or direct them to a webpage.
`;

    switch (mode) {
      case "training":
        return trainingPrompt + toolInstructions;
      case "business":
        return businessPrompt + toolInstructions;
      case "english":
        return englishPrompt + toolInstructions;
      case "default":
      default:
        return defaultPrompt + toolInstructions;
    }
  }

  // WebSocket Server Connection Handler
  wss.on("connection", async (clientWs: WebSocket, request) => {
    console.log("Client connected via WebSocket to Mizuhara Neural Link");

    // Parse query params
    const reqUrl = new URL(request.url || "", `http://${request.headers.host}`);
    const userId = reqUrl.searchParams.get("userId") || "anonymous_user";
    const conversationId = reqUrl.searchParams.get("conversationId") || "default_session";

    console.log(`User ID: ${userId}, Conversation ID: ${conversationId}`);

    // 1. Load User Profile and Memories from Firestore
    let displayName = "User";
    let sassinessLevel = 5;
    let playfulnessLevel = 5;
    let currentMode = "default";
    let trainingScenario = "First Date in a Cafe";
    let memoriesText = "No previous memories recorded yet.";

    try {
      // Load profile
      const profilesSnap = await getDocs(
        query(collection(db, "profiles"), where("userId", "==", userId))
      );
      if (!profilesSnap.empty) {
        const profileData = profilesSnap.docs[0].data();
        displayName = profileData.displayName || "User";
        sassinessLevel = profileData.sassinessLevel ?? 5;
        playfulnessLevel = profileData.playfulnessLevel ?? 5;
        currentMode = profileData.currentMode || "default";
        trainingScenario = profileData.trainingScenario || "First Date in a Cafe";
      }

      // Load last 15 memories
      const memoriesSnap = await getDocs(
        query(
          collection(db, "memories"),
          where("userId", "==", userId),
          orderBy("createdAt", "desc"),
          limit(15)
        )
      );
      if (!memoriesSnap.empty) {
        memoriesText = memoriesSnap.docs
          .map((d) => {
            const m = d.data();
            return `- [${m.category || "fact"}] ${m.key}: ${m.value}`;
          })
          .join("\n");
      }
    } catch (e) {
      console.error("Error loading user state from Firestore:", e);
    }

    // 2. Build system instruction with selected mode and memory context
    const systemInstruction = getSystemInstruction(
      currentMode,
      displayName,
      sassinessLevel,
      playfulnessLevel,
      trainingScenario,
      memoriesText
    );

    console.log("Initializing Gemini Live Session with Prompt length:", systemInstruction.length);

    let session: any = null;

    try {
      // Connect to Gemini Live API
      session = await ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: systemInstruction,
          // Configure transcription
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          // Configure Tools
          tools: [
            {
              functionDeclarations: [
                {
                  name: "saveMemory",
                  description: "Saves a fact, user preference, goal, or emotional detail about the user into long-term memory database.",
                  parameters: {
                    type: "object",
                    properties: {
                      key: { type: "string", description: "Brief tag or topic of memory (e.g. favorite_color, career_goal, dog_name)" },
                      value: { type: "string", description: "The actual details or content of the memory to save" },
                      category: { 
                        type: "string", 
                        description: "Type of memory category",
                        enum: ["preference", "fact", "goal", "emotion"]
                      }
                    },
                    required: ["key", "value", "category"]
                  } as any
                },
                {
                  name: "recallMemory",
                  description: "Searches past memories database for matching topics.",
                  parameters: {
                    type: "object",
                    properties: {
                      query: { type: "string", description: "Search term or keyword to find inside past memories" }
                    },
                    required: ["query"]
                  } as any
                },
                {
                  name: "openWebsite",
                  description: "Opens a designated website or URL in a new browser tab for the user.",
                  parameters: {
                    type: "object",
                    properties: {
                      url: { type: "string", description: "The full web URL to open (must start with http or https)" }
                    },
                    required: ["url"]
                  } as any
                }
              ]
            }
          ]
        },
        callbacks: {
          onmessage: async (message) => {
            // 1. Handle Voice Audio Output Stream
            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData) {
              clientWs.send(JSON.stringify({ type: "audio", data: audioData }));
            }

            // 2. Handle Interruption
            if (message.serverContent?.interrupted) {
              console.log("Model interrupted by user voice input.");
              clientWs.send(JSON.stringify({ type: "interrupted" }));
            }

            // 3. Handle Transcripts
            // User input transcription
            const inputTranscript = (message.serverContent as any)?.userTurn?.parts?.[0]?.text;
            if (inputTranscript) {
              console.log(`User: ${inputTranscript}`);
              clientWs.send(JSON.stringify({ type: "transcript_user", text: inputTranscript }));
              
              // Save transcript to Firestore using Client SDK
              try {
                const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                await setDoc(
                  doc(db, "conversations", conversationId, "messages", messageId),
                  {
                    id: messageId,
                    conversationId,
                    userId,
                    role: "user",
                    transcript: inputTranscript,
                    createdAt: new Date().toISOString()
                  }
                );
              } catch (e) {
                console.error("Failed to save user transcript to Firestore:", e);
              }
            }

            // Model output transcription
            const outputTranscript = message.serverContent?.modelTurn?.parts?.[0]?.text;
            if (outputTranscript) {
              console.log(`Mizuhara: ${outputTranscript}`);
              clientWs.send(JSON.stringify({ type: "transcript_model", text: outputTranscript }));
              
              // Save transcript to Firestore using Client SDK
              try {
                const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                await setDoc(
                  doc(db, "conversations", conversationId, "messages", messageId),
                  {
                    id: messageId,
                    conversationId,
                    userId,
                    role: "assistant",
                    transcript: outputTranscript,
                    createdAt: new Date().toISOString()
                  }
                );
              } catch (e) {
                console.error("Failed to save assistant transcript to Firestore:", e);
              }
            }

            // 4. Handle Tool Calls / Function Calls
            const toolCall = message.toolCall;
            if (toolCall) {
              for (const call of toolCall.functionCalls) {
                const { name: funcName, id: callId, args } = call;
                console.log(`Executing tool: ${funcName} with arguments:`, args);

                let toolResult: any = { status: "success" };

                try {
                  if (funcName === "saveMemory") {
                    const { key, value, category } = args as { key: string, value: string, category: string };
                    const memoryId = `${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                    
                    await setDoc(
                      doc(db, "memories", memoryId),
                      {
                        id: memoryId,
                        userId,
                        key,
                        value,
                        category,
                        createdAt: new Date().toISOString()
                      }
                    );

                    console.log(`Saved Memory: ${key} -> ${value}`);
                    toolResult = { status: "success", message: `Successfully memorized ${key}.` };
                    
                    // Notify client UI about newly added memory!
                    clientWs.send(JSON.stringify({ 
                      type: "memory_added", 
                      memory: { id: memoryId, key, value, category } 
                    }));

                  } else if (funcName === "recallMemory") {
                    const { query: searchQuery } = args as { query: string };
                    const snap = await getDocs(
                      query(collection(db, "memories"), where("userId", "==", userId))
                    );
                    const matching = snap.docs
                      .map(d => d.data())
                      .filter(m => 
                        (m.key as string).toLowerCase().includes(searchQuery.toLowerCase()) || 
                        (m.value as string).toLowerCase().includes(searchQuery.toLowerCase())
                      );
                    
                    console.log(`Recalled ${matching.length} memories for query "${searchQuery}"`);
                    toolResult = { memories: matching };

                  } else if (funcName === "openWebsite") {
                    const { url } = args as { url: string };
                    console.log("Triggering client window.open for URL:", url);
                    
                    // Signal the client browser to open the website!
                    clientWs.send(JSON.stringify({ type: "open_website", url }));
                    toolResult = { status: "success", opened: true, url };
                  }
                } catch (err: any) {
                  console.error(`Error executing tool ${funcName}:`, err);
                  toolResult = { error: err.message || "Failed to execute function." };
                }

                // Send tool execution results back to Gemini Live
                session.sendToolResponse({
                  functionResponses: [
                    {
                      name: funcName,
                      response: { output: toolResult },
                      id: callId
                    }
                  ]
                });
              }
            }
          },
          onclose: () => {
            console.log("Gemini Live API connection closed");
            clientWs.send(JSON.stringify({ type: "status", status: "disconnected" }));
          },
          onerror: (err) => {
            console.error("Gemini Live API error:", err);
            clientWs.send(JSON.stringify({ type: "error", error: err.message || "Gemini connection error" }));
          }
        }
      });

      console.log("Successfully connected to Gemini Live API");
      clientWs.send(JSON.stringify({ type: "status", status: "connected" }));

    } catch (err: any) {
      console.error("Error setting up Gemini Live Session:", err);
      clientWs.send(JSON.stringify({ type: "error", error: err.message || "Failed to initiate voice link." }));
    }

    // Forward raw PCM audio chunks from client to Gemini Live
    clientWs.on("message", (rawMessage) => {
      try {
        const parsed = JSON.parse(rawMessage.toString());
        if (parsed.type === "audio" && parsed.data && session) {
          session.sendRealtimeInput({
            audio: { data: parsed.data, mimeType: "audio/pcm;rate=16000" }
          });
        }
      } catch (err) {
        console.error("Error forwarding audio to Gemini Live:", err);
      }
    });

    clientWs.on("close", () => {
      console.log("Client closed connection to Mizuhara Neural Link");
      if (session) {
        session.close();
      }
    });
  });

  // Serve static assets in production, otherwise mount Vite Middleware
  if (process.env.NODE_ENV === "production") {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: { server }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Mizuhara OS server running on http://localhost:${PORT}`);
  });
}

startServer();
