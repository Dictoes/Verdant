import { useCallback, useEffect, useRef, useState } from 'react';

const RATE_OPTIONS = [1, 1.25, 0.9] as const;

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const preferredMatchers = [
    (v: SpeechSynthesisVoice) => /en/i.test(v.lang) && /natural|neural/i.test(v.name),
    (v: SpeechSynthesisVoice) => /en/i.test(v.lang) && /google/i.test(v.name),
    (v: SpeechSynthesisVoice) => /en-US/i.test(v.lang) && /samantha|aria|jenny|ava|zira/i.test(v.name),
    (v: SpeechSynthesisVoice) => /en-US/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /en/i.test(v.lang),
  ];
  for (const match of preferredMatchers) {
    const found = voices.find(match);
    if (found) return found;
  }
  return voices[0];
}

export function useSpeechGuide() {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [rateIdx, setRateIdx] = useState(0);
  const [spokenWordIndex, setSpokenWordIndex] = useState(-1);
  const [speechBlocked, setSpeechBlocked] = useState(false);

  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const lastTextRef = useRef<string>('');
  const fallbackTimerRef = useRef<number | null>(null);
  const boundarySeenRef = useRef(false);

  const rate = RATE_OPTIONS[rateIdx];

  const clearTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      voiceRef.current = pickBestVoice(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [supported]);

  const stop = useCallback(() => {
    clearTimer();
    boundarySeenRef.current = false;
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setSpokenWordIndex(-1);
  }, [clearTimer, supported]);

  const startCaptionFallback = useCallback(
    (words: string[], currentRate: number, startIdx = 0) => {
      clearTimer();
      const msPerWord = Math.max(160, Math.round(310 / currentRate));
      let idx = startIdx;
      setSpokenWordIndex(idx);
      fallbackTimerRef.current = window.setInterval(() => {
        if (boundarySeenRef.current) {
          clearTimer();
          return;
        }
        idx += 1;
        if (idx >= words.length) {
          clearTimer();
          if (!supported) {
            setIsSpeaking(false);
          }
          return;
        }
        setSpokenWordIndex(idx);
      }, msPerWord);
    },
    [clearTimer, supported],
  );

  const speak = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      lastTextRef.current = cleaned;
      stop();
      if (!cleaned) return;

      const words = cleaned.split(/\s+/);

      if (isMuted || !supported) {
        // Even when muted or unsupported, gently animate live word captions
        setIsSpeaking(!isMuted);
        setIsPaused(false);
        if (!isMuted) {
          startCaptionFallback(words, rate, 0);
        }
        return;
      }

      try {
        const utterance = new SpeechSynthesisUtterance(cleaned);
        if (voiceRef.current) {
          utterance.voice = voiceRef.current;
        }
        utterance.lang = 'en-US';
        utterance.rate = rate;
        utterance.pitch = 1.03;

        utterance.onstart = () => {
          setSpeechBlocked(false);
          setIsSpeaking(true);
          setIsPaused(false);
          startCaptionFallback(words, rate, 0);
        };

        utterance.onboundary = (event) => {
          if (event.name === 'word' || event.charIndex >= 0) {
            boundarySeenRef.current = true;
            clearTimer();
            const prefix = cleaned.slice(0, event.charIndex).trim();
            const wordIdx = prefix ? prefix.split(/\s+/).length : 0;
            setSpokenWordIndex(Math.min(words.length - 1, wordIdx));
          }
        };

        utterance.onend = () => {
          clearTimer();
          setIsSpeaking(false);
          setIsPaused(false);
          setSpokenWordIndex(words.length - 1);
        };

        utterance.onerror = (ev) => {
          clearTimer();
          if (ev.error === 'not-allowed') {
            setSpeechBlocked(true);
          }
          setIsSpeaking(false);
          setIsPaused(false);
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeechBlocked(true);
        startCaptionFallback(words, rate, 0);
      }
    },
    [clearTimer, isMuted, rate, startCaptionFallback, stop, supported],
  );

  const pause = useCallback(() => {
    clearTimer();
    if (supported) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // Ignore
      }
    }
    setIsPaused(true);
  }, [clearTimer, supported]);

  const resume = useCallback(() => {
    if (supported && window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
        setIsPaused(false);
        return;
      } catch {
        // Fall through to replay
      }
    }
    if (lastTextRef.current) {
      speak(lastTextRef.current);
    }
  }, [speak, supported]);

  const replay = useCallback(() => {
    if (lastTextRef.current) {
      speak(lastTextRef.current);
    }
  }, [speak]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stop();
      }
      return next;
    });
  }, [stop]);

  const cycleRate = useCallback(() => {
    setRateIdx((prev) => (prev + 1) % RATE_OPTIONS.length);
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      if (supported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [clearTimer, supported]);

  return {
    supported,
    isSpeaking,
    isPaused,
    isMuted,
    rate,
    spokenWordIndex,
    speechBlocked,
    speak,
    pause,
    resume,
    replay,
    stop,
    toggleMute,
    cycleRate,
  };
}
