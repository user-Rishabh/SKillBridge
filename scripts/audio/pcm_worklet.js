/**
 * SkillBridge — AudioWorkletProcessor for 16 kHz 16-bit Little-Endian PCM Mic Capture
 */

class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.chunkSamples = 640; // 40ms at 16 kHz
    this.outBuffer = new Int16Array(this.chunkSamples);
    this.outIndex = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;

    const channel = input[0];
    let sumSq = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSq += channel[i] * channel[i];
    }
    const rms = Math.sqrt(sumSq / channel.length);

    const ratio = sampleRate / this.targetRate;
    const outLen = Math.floor(channel.length / ratio);

    for (let i = 0; i < outLen; i++) {
      const srcPos = i * ratio;
      const idx0 = Math.floor(srcPos);
      const idx1 = Math.min(idx0 + 1, channel.length - 1);
      const frac = srcPos - idx0;
      const sample = channel[idx0] + (channel[idx1] - channel[idx0]) * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);

      this.outBuffer[this.outIndex++] = int16;
      if (this.outIndex >= this.chunkSamples) {
        const copy = new Int16Array(this.outBuffer);
        this.port.postMessage({ pcmBuffer: copy.buffer, level: rms }, [copy.buffer]);
        this.outIndex = 0;
      }
    }

    return true;
  }
}

registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
