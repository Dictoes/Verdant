import {
  ArrowLeft,
  ArrowRight,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { useSpeechGuide } from '../../hooks/useSpeechGuide';
import { GUIDE_STEPS } from './guideSteps';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 8;

function GuideOverlay() {
  const {
    state,
    closeGuide,
    activeTab,
    setActiveTab,
  } = useFinance();

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);

  const speech = useSpeechGuide();
  const stopSpeech = speech.stop;
  const speakText = speech.speak;

  const step = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  const speechText = useMemo(
    () => step.getSpeechText(state.profile.displayName || 'there'),
    [step, state.profile.displayName],
  );
  const words = useMemo(() => speechText.split(/\s+/), [speechText]);

  const measureTarget = useCallback(() => {
    if (!step.targetSelector) {
      setTargetRect(null);
      return;
    }
    const el =
      document.querySelector<HTMLElement>(step.targetSelector) ??
      (step.mobileFallbackSelector
        ? document.querySelector<HTMLElement>(step.mobileFallbackSelector)
        : null);

    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: Math.max(4, rect.top - SPOTLIGHT_PAD),
      left: Math.max(4, rect.left - SPOTLIGHT_PAD),
      width: Math.min(window.innerWidth - 8, rect.width + SPOTLIGHT_PAD * 2),
      height: rect.height + SPOTLIGHT_PAD * 2,
    });
  }, [step]);

  // Stop speech when overlay unmounts
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  // Auto-switch tab and focus/scroll target element
  useEffect(() => {
    if (activeTab !== step.tab) {
      setActiveTab(step.tab);
    }

    const scrollTimer = window.setTimeout(() => {
      if (step.targetSelector) {
        const el =
          document.querySelector<HTMLElement>(step.targetSelector) ??
          (step.mobileFallbackSelector
            ? document.querySelector<HTMLElement>(step.mobileFallbackSelector)
            : null);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }
      measureTarget();
    }, 180);

    const settleTimer = window.setTimeout(measureTarget, 480);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
    };
  }, [stepIndex, step.tab, step.targetSelector, step.mobileFallbackSelector, activeTab, setActiveTab, measureTarget]);

  // Keep spotlight aligned on resize / scroll
  useEffect(() => {
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [measureTarget]);

  // Speak step text whenever step advances
  useEffect(() => {
    speakText(speechText);
  }, [stepIndex, speechText, speakText]);

  const handleClose = () => {
    stopSpeech();
    closeGuide(true);
  };

  const handleNext = () => {
    if (isLast) {
      handleClose();
      return;
    }
    setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1));
  };

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const handleStartTour = () => {
    if (isFirst) {
      setStepIndex(1);
    } else {
      speakText(speechText);
    }
  };

  const cardStyle: React.CSSProperties = (() => {
    if (typeof window === 'undefined' || !targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const isMobile = vw < 680;
    const cardW = isMobile ? vw - 24 : 390;
    const estimatedCardH = 290;

    if (isMobile) {
      const placeTop = targetRect.top > vh * 0.52;
      return placeTop
        ? { top: 'calc(12px + env(safe-area-inset-top))', left: 12, right: 12, width: 'auto' }
        : { bottom: 'calc(5rem + env(safe-area-inset-bottom))', left: 12, right: 12, width: 'auto' };
    }

    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;

    const top =
      spaceBelow >= estimatedCardH + 28
        ? targetRect.top + targetRect.height + 24
        : spaceAbove >= estimatedCardH + 28
          ? Math.max(16, targetRect.top - estimatedCardH - 22)
          : Math.max(16, Math.min(vh - estimatedCardH - 16, vh / 2 - estimatedCardH / 2));

    const idealLeft = targetRect.left + targetRect.width / 2 - cardW / 2;
    const left = Math.max(16, Math.min(vw - cardW - 16, idealLeft));

    return { top, left, width: cardW };
  })();

  const isActivelyTalking = speech.isSpeaking && !speech.isPaused && !speech.isMuted;

  return (
    <div
      className="guide-root"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Guide"
    >
      {!targetRect && <div className="guide-dim-backdrop" onClick={handleClose} />}

      {targetRect && (
        <div
          className="guide-spotlight"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
          onClick={handleNext}
          title={`Click to continue · ${step.touchHint}`}
        >
          <span className="guide-tap-ripple" aria-hidden="true" />
          <span className="guide-tap-ripple delay" aria-hidden="true" />

          <div className="guide-touch-pointer" aria-hidden="true">
            <div className="guide-pointer-icon">
              <Hand size={22} strokeWidth={2.2} />
            </div>
            <span className="guide-touch-pill">{step.touchHint}</span>
          </div>
        </div>
      )}

      <div className="guide-ai-card fade-in" style={cardStyle}>
        <div className="guide-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            <div
              className={`ai-orb ${isActivelyTalking ? 'talking' : ''}`}
              aria-hidden="true"
            >
              <div className="ai-orb-ring" />
              <div className="ai-orb-core">
                <div className="ai-orb-eyes">
                  <span className="ai-eye" />
                  <span className="ai-eye" />
                </div>
                <div className="ai-waveform">
                  <span className="ai-wave-bar" />
                  <span className="ai-wave-bar" />
                  <span className="ai-wave-bar" />
                  <span className="ai-wave-bar" />
                  <span className="ai-wave-bar" />
                </div>
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <div className="guide-step-badge">
                Step {stepIndex + 1} of {GUIDE_STEPS.length}
              </div>
              <h3 className="guide-card-title">{step.title}</h3>
            </div>
          </div>

          <button
            id="guide-close-btn"
            type="button"
            className="icon-circle-btn"
            style={{ width: 28, height: 28, flexShrink: 0 }}
            onClick={handleClose}
            aria-label="Close guide"
          >
            <X size={14} />
          </button>
        </div>

        <div className="guide-caption-box" aria-live="polite">
          {words.map((word, idx) => (
            <span
              key={`${step.id}-${idx}`}
              className={
                isActivelyTalking && idx === speech.spokenWordIndex
                  ? 'ai-word-active'
                  : speech.spokenWordIndex >= 0 && idx < speech.spokenWordIndex
                    ? 'ai-word-done'
                    : undefined
              }
            >
              {word}{' '}
            </span>
          ))}
        </div>

        <div className="guide-progress-row" aria-label="Tour progress">
          {GUIDE_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`guide-progress-dot ${
                idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''
              }`}
              onClick={() => setStepIndex(idx)}
              aria-label={`Jump to step ${idx + 1}: ${s.title}`}
            />
          ))}
        </div>

        <div className="guide-voice-controls">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              type="button"
              className="guide-mini-btn"
              onClick={() => {
                if (speech.isSpeaking && !speech.isPaused) {
                  speech.pause();
                } else if (speech.isPaused) {
                  speech.resume();
                } else {
                  speakText(speechText);
                }
              }}
              aria-label={isActivelyTalking ? 'Pause voice guide' : 'Play voice guide'}
            >
              {isActivelyTalking ? <Pause size={13} /> : <Play size={13} />}
              <span>{isActivelyTalking ? 'Pause' : speech.isPaused ? 'Resume' : 'Speak'}</span>
            </button>

            <button
              type="button"
              className="guide-mini-btn"
              onClick={speech.replay}
              aria-label="Replay voice"
              title="Replay"
            >
              <RotateCcw size={13} />
            </button>

            <button
              type="button"
              className="guide-mini-btn"
              onClick={speech.toggleMute}
              aria-label={speech.isMuted ? 'Unmute voice' : 'Mute voice'}
              title={speech.isMuted ? 'Unmute' : 'Mute'}
            >
              {speech.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
          </div>

          <button
            type="button"
            className="guide-mini-btn"
            onClick={speech.cycleRate}
            title="Change voice speed"
          >
            {speech.rate}x
          </button>
        </div>

        <div className="guide-card-footer">
          <button
            id="guide-skip-btn"
            type="button"
            className="btn-text-link"
            style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}
            onClick={handleClose}
          >
            Skip
          </button>

          <div style={{ display: 'flex', gap: '0.45rem' }}>
            {!isFirst && (
              <button
                id="guide-back-btn"
                type="button"
                className="btn-pill-dark"
                style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem' }}
                onClick={handlePrev}
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            )}

            <button
              id="guide-next-btn"
              type="button"
              className="btn-pill-cta"
              style={{ padding: '0.42rem 0.95rem', fontSize: '0.78rem' }}
              onClick={isFirst ? handleStartTour : handleNext}
            >
              <span>
                {isFirst
                  ? 'Start Tour'
                  : isLast
                    ? 'Done'
                    : 'Next'}
              </span>
              {!isLast && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AiOnboardingGuide() {
  const { guideOpen } = useFinance();
  if (!guideOpen) return null;
  return <GuideOverlay />;
}
