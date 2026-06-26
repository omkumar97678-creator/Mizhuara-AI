export class AudioStreamer {
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private onAudioChunk: (base64Chunk: string) => void;

  constructor(onAudioChunk: (base64Chunk: string) => void) {
    this.onAudioChunk = onAudioChunk;
  }

  public async start(): Promise<void> {
    try {
      // 1. Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      // 2. Initialize AudioContext at 16000Hz (forces browser resampling)
      this.audioCtx = new AudioContext({ sampleRate: 16000 });

      // 3. Connect microphone stream to a source node
      this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);

      // 4. Create standard ScriptProcessorNode for processing 4096-sample buffer chunks
      this.processorNode = this.audioCtx.createScriptProcessor(4096, 1, 1);

      this.processorNode.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16Base64 = this.float32ToPcm16Base64(inputData);
        if (pcm16Base64) {
          this.onAudioChunk(pcm16Base64);
        }
      };

      // 5. Connect nodes
      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioCtx.destination);

      console.log("Audio capturing pipeline initialized at 16kHz PCM mono");
    } catch (err) {
      console.error("Failed to start audio capture stream:", err);
      this.stop();
      throw err;
    }
  }

  public stop(): void {
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioCtx && this.audioCtx.state !== "closed") {
      this.audioCtx.close();
      this.audioCtx = null;
    }

    console.log("Audio capture pipeline stopped");
  }

  /**
   * Converts Float32 single-precision floating audio samples to signed 16-bit PCM buffer,
   * then encodes the binary buffer into a Base64 string.
   */
  private float32ToPcm16Base64(float32Array: Float32Array): string {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);

    for (let i = 0; i < float32Array.length; i++) {
      // Clamp sample to [-1.0, 1.0] to prevent clipping
      const sample = Math.max(-1, Math.min(1, float32Array[i]));
      // Map to 16-bit range [-32768, 32767]
      const val = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(i * 2, val, true); // true = little-endian
    }

    return this.arrayBufferToBase64(buffer);
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = "";
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}
