/**
 * SkillBridge — Decoupled Browser Voice Provider (Web Speech STT + speechSynthesis TTS)
 * Runs 100% free in Chrome/Edge desktop with text-mode fallback on unsupported browsers.
 */

(function () {
  const STATES = {
    IDLE: 'IDLE',
    INTERVIEWER_SPEAKING: 'INTERVIEWER_SPEAKING',
    LISTENING: 'LISTENING',
    PROCESSING: 'PROCESSING',
    CLOSING: 'CLOSING',
    ENDED: 'ENDED'
  };

  function getSpeechRecognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function checkSupport() {
    const hasStt = Boolean(getSpeechRecognitionCtor());
    const hasTts = Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function');
    return {
      hasStt,
      hasTts,
      fullVoiceSupported: hasStt && hasTts
    };
  }

  function sortVoices(voices) {
    return [...(voices || [])].sort((a, b) => {
      const score = (v) => {
        const lang = String(v.lang || '').toLowerCase();
        const name = String(v.name || '').toLowerCase();
        if (lang === 'en-in') return 0;
        if (lang.startsWith('en-in')) return 1;
        if (lang.startsWith('en-') && (name.includes('natural') || name.includes('google'))) return 2;
        if (lang.startsWith('en')) return 3;
        return 4;
      };
      return score(a) - score(b);
    });
  }

  function loadVoices(timeoutMs = 1500) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        resolve([]);
        return;
      }

      const existing = window.speechSynthesis.getVoices();
      if (existing && existing.length > 0) {
        resolve(sortVoices(existing));
        return;
      }

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        resolve(sortVoices(window.speechSynthesis.getVoices() || []));
      };

      const onVoices = () => finish();
      window.speechSynthesis.addEventListener('voiceschanged', onVoices);
      setTimeout(finish, timeoutMs);
    });
  }

  function splitIntoSentences(text) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];
    const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
    return (parts || [cleaned]).map(s => s.trim()).filter(Boolean);
  }

  let activeSpeakToken = 0;

  function cancelSpeech() {
    activeSpeakToken += 1;
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  async function speakSentences(text, { voiceURI = '', rate = 0.95 } = {}) {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
      return { spoken: false, reason: 'no_tts' };
    }

    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) {
      return { spoken: false, reason: 'no_voices' };
    }

    const chosenVoice = voices.find(v => v.voiceURI === voiceURI) || sortVoices(voices)[0] || null;
    const sentences = splitIntoSentences(text);
    if (sentences.length === 0) return { spoken: true };

    const myToken = ++activeSpeakToken;

    for (const sentence of sentences) {
      if (myToken !== activeSpeakToken) {
        return { spoken: false, reason: 'cancelled' };
      }

      await new Promise((resolve) => {
        const utt = new SpeechSynthesisUtterance(sentence);
        if (chosenVoice) {
          utt.voice = chosenVoice;
          utt.lang = chosenVoice.lang || 'en-IN';
        } else {
          utt.lang = 'en-IN';
        }
        utt.rate = Number(rate) || 0.95;
        utt.onend = () => resolve();
        utt.onerror = () => resolve();
        try {
          window.speechSynthesis.speak(utt);
        } catch (_) {
          resolve();
        }
      });
    }

    return { spoken: myToken === activeSpeakToken };
  }

  function createSpeechRecognizer({
    lang = 'en-IN',
    onTranscript,
    onSpeechActivity,
    onDebugEvent,
    onFatalError,
    onNetworkFallback
  } = {}) {
    const Ctor = getSpeechRecognitionCtor();
    let recognition = null;
    let shouldListen = false;
    let finalBuffer = '';
    let lastFinalChunk = '';
    let networkRetries = 0;

    function emitTranscript(interimText = '') {
      if (typeof onTranscript === 'function') {
        onTranscript({
          finalText: finalBuffer.trim(),
          interimText: interimText.trim(),
          combinedText: [finalBuffer.trim(), interimText.trim()].filter(Boolean).join(' ').trim()
        });
      }
    }

    function startInstance() {
      if (!Ctor || !shouldListen) return;

      try {
        recognition = new Ctor();
      } catch (err) {
        if (typeof onFatalError === 'function') onFatalError(err.message || 'Could not start speech recognition.');
        return;
      }

      recognition.lang = lang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (typeof onDebugEvent === 'function') onDebugEvent('stt_start', `lang=${lang}`);
      };

      recognition.onresult = (event) => {
        networkRetries = 0;
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = String(res[0]?.transcript || '').trim();
          if (!transcript) continue;

          if (res.isFinal) {
            const norm = transcript.toLowerCase();
            const prevNorm = lastFinalChunk.toLowerCase();
            // Guard against Chrome continuous-mode duplicate phrases
            if (norm && norm !== prevNorm && !prevNorm.endsWith(norm)) {
              finalBuffer = finalBuffer ? `${finalBuffer} ${transcript}` : transcript;
              lastFinalChunk = transcript;
              if (typeof onDebugEvent === 'function') onDebugEvent('stt_final', `${transcript.split(/\s+/).length} words`);
            }
          } else {
            interim = interim ? `${interim} ${transcript}` : transcript;
          }
        }

        if (typeof onSpeechActivity === 'function') onSpeechActivity();
        emitTranscript(interim);
      };

      recognition.onerror = (event) => {
        const errCode = event?.error || 'unknown';
        if (typeof onDebugEvent === 'function') onDebugEvent('stt_error', errCode);

        if (errCode === 'no-speech' || errCode === 'aborted') {
          return; // handled cleanly by onend auto-restart when shouldListen is true
        }

        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          shouldListen = false;
          if (typeof onFatalError === 'function') {
            onFatalError('Microphone permission was blocked. Click the lock/mic icon in your address bar, allow Microphone access, and reload.');
          }
          return;
        }

        if (errCode === 'audio-capture') {
          shouldListen = false;
          if (typeof onFatalError === 'function') {
            onFatalError('No working microphone was detected. Check your mic connection or use the "Type instead" box below.');
          }
          return;
        }

        if (errCode === 'network') {
          networkRetries += 1;
          if (networkRetries > 2) {
            shouldListen = false;
            if (typeof onNetworkFallback === 'function') {
              onNetworkFallback('Browser speech recognition hit a network error. Switched to text-answer mode.');
            }
          }
        }
      };

      recognition.onend = () => {
        if (typeof onDebugEvent === 'function') onDebugEvent('stt_end', shouldListen ? 'restarting' : 'stopped');
        if (shouldListen) {
          setTimeout(() => {
            if (shouldListen) startInstance();
          }, 150);
        }
      };

      try {
        recognition.start();
      } catch (_) {}
    }

    return {
      start(resetBuffer = true) {
        if (!Ctor) return false;
        if (resetBuffer) {
          finalBuffer = '';
          lastFinalChunk = '';
        }
        shouldListen = true;
        networkRetries = 0;
        startInstance();
        return true;
      },

      stop() {
        shouldListen = false;
        if (recognition) {
          try {
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            recognition.stop();
          } catch (_) {}
          recognition = null;
        }
      },

      getFinalText() {
        return finalBuffer.trim();
      },

      clearBuffer() {
        finalBuffer = '';
        lastFinalChunk = '';
        emitTranscript('');
      }
    };
  }

  window.BrowserVoiceProvider = {
    STATES,
    checkSupport,
    loadVoices,
    speakSentences,
    cancelSpeech,
    createSpeechRecognizer
  };
})();
