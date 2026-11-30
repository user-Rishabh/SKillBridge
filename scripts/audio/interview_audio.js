/**
 * SkillBridge — Modular Browser Audio Capture (16 kHz PCM) & Playback Queue (24 kHz PCM)
 * Separated from UI logic for clean resource management and interruption handling.
 */

(function () {
  function checkBrowserSupport() {
    const hasGetUserMedia = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const hasWorklet = Boolean(AudioCtx && typeof window.AudioWorkletNode === 'function');
    const hasWs = typeof window.WebSocket === 'function';

    if (!hasGetUserMedia || !hasWorklet || !hasWs) {
      return {
        supported: false,
        reason: 'Your browser does not support live audio streaming (AudioWorklet / WebSocket). Please use the latest Google Chrome.'
      };
    }
    return { supported: true, reason: '' };
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToInt16(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Int16Array(bytes.buffer);
  }

  async function createAudioCapture({ onPcmBase64, onLevel } = {}) {
    const support = checkBrowserSupport();
    if (!support.supported) {
      throw new Error(support.reason);
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }
      });
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        throw new Error('Microphone access was denied. Please allow microphone permission in your browser and try again.');
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        throw new Error('No microphone was found on this device. Please connect a mic or headset and try again.');
      }
      throw new Error(err.message || 'Could not access your microphone.');
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    await ctx.audioWorklet.addModule('/scripts/audio/pcm_worklet.js');

    const source = ctx.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(ctx, 'pcm-capture-processor');
    let muted = false;
    let stopped = false;

    // Connect to a silent gain node so Chrome keeps the AudioWorklet alive without echoing mic
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    workletNode.port.onmessage = (event) => {
      if (stopped) return;
      const { pcmBuffer, level } = event.data || {};
      const normLevel = muted ? 0 : Math.min(1, Number(level || 0) * 6);
      if (typeof onLevel === 'function') {
        onLevel(normLevel);
      }
      if (!muted && pcmBuffer && typeof onPcmBase64 === 'function') {
        onPcmBase64(arrayBufferToBase64(pcmBuffer), normLevel);
      }
    };

    source.connect(workletNode);
    workletNode.connect(silentGain);
    silentGain.connect(ctx.destination);

    return {
      setMuted(nextMuted) {
        muted = Boolean(nextMuted);
      },
      isMuted() {
        return muted;
      },
      async stop() {
        if (stopped) return;
        stopped = true;
        try {
          workletNode.port.onmessage = null;
          workletNode.disconnect();
          source.disconnect();
          silentGain.disconnect();
        } catch (_) {}
        try {
          stream.getTracks().forEach(t => t.stop());
        } catch (_) {}
        try {
          if (ctx.state !== 'closed') await ctx.close();
        } catch (_) {}
      }
    };
  }

  function createAudioPlayer({ sampleRate = 24000, onSpeakingChange } = {}) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx({ sampleRate });
    const activeSources = new Set();
    let nextPlayTime = 0;
    let isSpeaking = false;
    let closed = false;

    function setSpeaking(val) {
      if (isSpeaking !== val) {
        isSpeaking = val;
        if (typeof onSpeakingChange === 'function') onSpeakingChange(val);
      }
    }

    return {
      async enqueueBase64Pcm(base64Data) {
        if (closed || !base64Data) return;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const int16 = base64ToInt16(base64Data);
        if (int16.length === 0) return;

        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768;
        }

        const audioBuf = ctx.createBuffer(1, float32.length, sampleRate);
        audioBuf.getChannelData(0).set(float32);

        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);

        const now = ctx.currentTime;
        if (nextPlayTime < now) {
          nextPlayTime = now + 0.02;
        }

        activeSources.add(src);
        setSpeaking(true);

        src.onended = () => {
          activeSources.delete(src);
          if (activeSources.size === 0) {
            setSpeaking(false);
          }
        };

        src.start(nextPlayTime);
        nextPlayTime += audioBuf.duration;
      },

      interrupt() {
        for (const src of activeSources) {
          try {
            src.onended = null;
            src.stop();
            src.disconnect();
          } catch (_) {}
        }
        activeSources.clear();
        nextPlayTime = 0;
        setSpeaking(false);
      },

      async close() {
        if (closed) return;
        closed = true;
        this.interrupt();
        try {
          if (ctx.state !== 'closed') await ctx.close();
        } catch (_) {}
      }
    };
  }

  window.InterviewAudio = {
    checkBrowserSupport,
    createAudioCapture,
    createAudioPlayer
  };
})();
