import { CheckCircle2, FileText, Lock, ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_POLICIES,
  LEGAL_POLICY_ORDER,
  LEGAL_VERSION,
  type LegalPolicyKey,
} from '../../data/legalPolicies';

interface LegalModalProps {
  activeTab: LegalPolicyKey | null;
  onSelectTab: (tab: LegalPolicyKey) => void;
  onClose: () => void;
  onAcceptAll?: () => void;
}

const TAB_ICONS: Record<LegalPolicyKey, typeof ShieldCheck> = {
  privacy: ShieldCheck,
  'terms-conditions': FileText,
  'data-security': Lock,
  'terms-of-use': CheckCircle2,
};

export function LegalModal({
  activeTab,
  onSelectTab,
  onClose,
  onAcceptAll,
}: LegalModalProps) {
  useEffect(() => {
    if (!activeTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  const doc = LEGAL_POLICIES[activeTab];

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="legal-modal-title">
      <div className="modal-box legal-modal fade-in" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="legal-modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 id="legal-modal-title" style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--ink)' }}>
                Legal &amp; Privacy Center
              </h2>
              <span className="status-pill positive">Version {LEGAL_VERSION}</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
              Effective {LEGAL_EFFECTIVE_DATE} · Transparent policies for your isolated Verdant account
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close legal center"
          >
            <X size={16} />
          </button>
        </div>

        {/* 4-Policy Tabs */}
        <div className="legal-tabs" role="tablist" aria-label="Legal policy documents">
          {LEGAL_POLICY_ORDER.map((key) => {
            const p = LEGAL_POLICIES[key];
            const Icon = TAB_ICONS[key];
            return (
              <button
                key={key}
                id={`legal-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                className={`legal-tab-btn ${activeTab === key ? 'active' : ''}`}
                onClick={() => onSelectTab(key)}
              >
                <Icon size={14} />
                <span>{p.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Document Content */}
        <div className="legal-content">
          <div className="legal-doc-banner">
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--ink)' }}>{doc.title}</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.25rem', lineHeight: 1.5 }}>
                {doc.subtitle}
              </p>
            </div>
            <span className="status-pill neutral">{doc.badge}</span>
          </div>

          <div className="stack-md">
            {doc.sections.map((section) => (
              <section key={section.heading} className="legal-section">
                <h4 className="legal-section-heading">{section.heading}</h4>
                {section.body.map((para, i) => (
                  <p key={i} className="legal-section-text">
                    {para}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="legal-section-list">
                    {section.bullets.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="legal-modal-footer">
          <span style={{ fontSize: '0.72rem', color: 'var(--ink-faint)' }}>
            Questions? privacy@verdantfinance.app · security@verdantfinance.app
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn-pill-dark" onClick={onClose}>
              Close
            </button>
            {onAcceptAll && (
              <button
                id="legal-accept-all-btn"
                type="button"
                className="btn-pill-cta"
                onClick={() => {
                  onAcceptAll();
                  onClose();
                }}
              >
                Agree to All Policies
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
