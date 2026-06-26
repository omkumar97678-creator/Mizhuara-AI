import { AudioStreamer } from "./audio-streamer";
import { AudioPlayer } from "./audio-player";

export type SessionState = "disconnected" | "connecting" | "listening" | "speaking" | "error";

export interface LiveSessionCallbacks {
  onStateChange: (state: SessionState) => void;
  onUserTranscript: (text: string) => void;
  onModelTranscript: (text: string) => void;
  onMemoryAdded: (memory: { id: string; key: string; value: string; category: string }) => void;
  onError: (error: string) => void;
}

export class LiveSessionManager {
  private ws: WebSocket | null = null;
  private streamer: AudioStreamer | null = null;
  private player: AudioPlayer | null = null;
  private state: SessionState = "disconnected";
  private callbacks: LiveSessionCallbacks;

  constructor(callbacks: LiveSessionCallbacks) {
    this.callbacks = callbacks;
    this.player = new AudioPlayer();
  }

  public async connect(userId: string, conversationId: string): Promise<void> {
    if (this.state !== "disconnected") {
      console.warn("Session already active or connecting");
      return;
    }

    this.updateState("connecting");
    this.player?.init();

    try {
      // 1. Establish secure or non-secure WebSocket connection depending on environment protocol
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/live?userId=${encodeURIComponent(userId)}&conversationId=${encodeURIComponent(conversationId)}`;

      console.log(`Connecting to Mizuhara Voice Link at: ${wsUrl}`);
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = async () => {
        console.log("WebSocket connection established to Mizuhara Server.");
        
        // Start microphone capturing
        try {
          this.streamer = new AudioStreamer((base64Chunk) => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              // Only send mic data if connected and not in an error state
              this.ws.send(JSON.stringify({ type: "audio", data: base64Chunk }));
            }
          });
          await this.streamer.start();
          this.updateState("listening");
        } catch (streamerErr: any) {
          console.error("Microphone access failed:", streamerErr);
          this.callbacks.onError("Microphone access denied. Please grant permission.");
          this.disconnect();
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          switch (msg.type) {
            case "status":
              if (msg.status === "connected") {
                this.updateState("listening");
              } else if (msg.status === "disconnected") {
                this.disconnect();
              }
              break;

            case "audio":
              // Transition state to speaking
              this.updateState("speaking");
              this.player?.playChunk(msg.data);
              break;

            case "interrupted":
              console.log("Mizuhara speaking was interrupted by user");
              this.player?.stopAndClear();
              this.updateState("listening");
              break;

            case "transcript_user":
              this.callbacks.onUserTranscript(msg.text);
              this.updateState("listening");
              break;

            case "transcript_model":
              this.callbacks.onModelTranscript(msg.text);
              this.updateState("listening");
              break;

            case "memory_added":
              this.callbacks.onMemoryAdded(msg.memory);
              break;

            case "open_website":
              console.log("Opening requested webpage:", msg.url);
              window.open(msg.url, "_blank", "noopener,noreferrer");
              break;

            case "error":
              console.error("Server voice session error:", msg.error);
              this.callbacks.onError(msg.error);
              this.updateState("error");
              break;
          }
        } catch (err) {
          console.error("Failed to parse server message:", err);
        }
      };

      this.ws.onclose = () => {
        console.log("WebSocket connection closed by server.");
        this.disconnect();
      };

      this.ws.onerror = (err) => {
        console.error("WebSocket connection error:", err);
        this.updateState("error");
        this.callbacks.onError("Failed to communicate with voice server.");
      };

    } catch (err: any) {
      console.error("Failed to connect LiveSessionManager:", err);
      this.updateState("error");
      this.callbacks.onError(err.message || "Failed to establish socket connection.");
    }
  }

  public disconnect(): void {
    console.log("Disconnecting Mizuhara voice neural link...");
    
    if (this.streamer) {
      this.streamer.stop();
      this.streamer = null;
    }

    if (this.player) {
      this.player.stopAndClear();
    }

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }

    this.updateState("disconnected");
  }

  private updateState(newState: SessionState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.callbacks.onStateChange(newState);
    }
  }

  public getState(): SessionState {
    return this.state;
  }
}
export default LiveSessionManager;
