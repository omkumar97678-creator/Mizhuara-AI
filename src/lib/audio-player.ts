export class AudioPlayer {
  private audioCtx: AudioContext | null = null;
  private nextStartTime: number = 0;
  private activeSources: AudioBufferSourceNode[] = [];

  constructor() {}

  public init(): void {
    if (!this.audioCtx) {
      // Initialize AudioContext at 24000Hz (matching Gemini model's native voice output)
      this.audioCtx = new AudioContext({ sampleRate: 24000 });
      this.nextStartTime = 0;
      console.log("AudioPlayer initialized at 24kHz output sample rate");
    } else if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume();
    }
  }

  public playChunk(base64Chunk: string): void {
    this.init();
    const ctx = this.audioCtx;
    if (!ctx) return;

    try {
      const arrayBuffer = this.base64ToArrayBuffer(base64Chunk);
      const float32Array = this.pcm16ToFloat32(arrayBuffer);

      if (float32Array.length === 0) return;

      // Create an AudioBuffer: mono channel, 24kHz sample rate
      const audioBuffer = ctx.createBuffer(1, float32Array.length, 24000);
      audioBuffer.copyToChannel(float32Array, 0);

      // Create Buffer source node
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const currentTime = ctx.currentTime;
      // Audio Sync: schedule chunks precisely to avoid overlaps and network-jitter gaps
      let playTime = this.nextStartTime;
      if (playTime < currentTime) {
        // If we fell behind, catch up to current play time
        playTime = currentTime;
      }

      source.start(playTime);

      // Save reference to stop if interrupted
      this.activeSources.push(source);
      source.onended = () => {
        this.activeSources = this.activeSources.filter((s) => s !== source);
      };

      // Advance start time for the next scheduled chunk
      this.nextStartTime = playTime + audioBuffer.duration;
    } catch (err) {
      console.error("Failed to decode and play audio chunk:", err);
    }
  }

  public stopAndClear(): void {
    console.log("Stopping playback and clearing scheduled audio queue");
    this.activeSources.forEach((source) => {
      try {
        source.stop();
      } catch (e) {
        // Safe to ignore if already stopped or not started
      }
    });
    this.activeSources = [];
    this.nextStartTime = 0;
  }

  public destroy(): void {
    this.stopAndClear();
    if (this.audioCtx && this.audioCtx.state !== "closed") {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }

  /**
   * Decodes a base64 string into a raw ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Converts signed 16-bit PCM buffer values back to Float32 [-1.0, 1.0] samples
   */
  private pcm16ToFloat32(arrayBuffer: ArrayBuffer): Float32Array {
    const int16Array = new Int16Array(arrayBuffer);
    const float32Array = new Float32Array(int16Array.length);

    for (let i = 0; i < int16Array.length; i++) {
      const sample = int16Array[i];
      // Normalize to [-1.0, 1.0]
      float32Array[i] = sample < 0 ? sample / 0x8000 : sample / 0x7fff;
    }

    return float32Array;
  }
}
