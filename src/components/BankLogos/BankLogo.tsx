import { BANK_CATALOG } from '../../data/seedData';
import type { BankKey, CardNetwork } from '../../engine/types';

export function BankEmblem({ bankKey, size = 24 }: { bankKey: BankKey; size?: number }) {
  switch (bankKey) {
    case 'bpi':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="BPI logo">
          <rect width="36" height="36" rx="8" fill="#B11116" />
          <path d="M9 12.5L18 8L27 12.5V15H9V12.5Z" fill="#F5C518" />
          <rect x="10.5" y="16.5" width="3.5" height="9" rx="0.8" fill="#F5C518" />
          <rect x="16.25" y="16.5" width="3.5" height="9" rx="0.8" fill="#F5C518" />
          <rect x="22" y="16.5" width="3.5" height="9" rx="0.8" fill="#F5C518" />
          <rect x="8.5" y="26.5" width="19" height="2.2" rx="1" fill="#FFFFFF" />
        </svg>
      );
    case 'bdo':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="BDO logo">
          <rect width="36" height="36" rx="8" fill="#0033A0" />
          <rect x="5" y="25.5" width="26" height="4" rx="1.5" fill="#FDB913" />
          <text
            x="18"
            y="20.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Arial, sans-serif"
            fontWeight="900"
            fontSize="11.5"
            letterSpacing="0.4"
          >
            BDO
          </text>
        </svg>
      );
    case 'gcash':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="GCash logo">
          <rect width="36" height="36" rx="18" fill="#007DFE" />
          <path
            d="M22.5 14.2A7 7 0 1 0 24 19H18V16.2H27V18.5A9.5 9.5 0 1 1 24.4 11.8L22.5 14.2Z"
            fill="#FFFFFF"
          />
          <path
            d="M26.5 8.5C28.8 10.6 30.2 13.6 30.2 17"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M24 11.2C25.5 12.6 26.5 14.7 26.5 17"
            stroke="#7DD3FC"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'maya':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="Maya logo">
          <rect width="36" height="36" rx="8" fill="#0D1117" />
          <rect
            x="0.75"
            y="0.75"
            width="34.5"
            height="34.5"
            rx="7.25"
            stroke="#2CE58B"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <path
            d="M8.5 24V13.5C8.5 11.8 9.8 10.8 11.3 10.8C12.7 10.8 13.7 11.6 14.2 12.8L18 20.4L21.8 12.8C22.3 11.6 23.3 10.8 24.7 10.8C26.2 10.8 27.5 11.8 27.5 13.5V24H24V16.2L20.1 24H15.9L12 16.2V24H8.5Z"
            fill="#2CE58B"
          />
        </svg>
      );
    case 'maribank':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="MariBank logo">
          <rect width="36" height="36" rx="8" fill="#F9571A" />
          <path
            d="M8.5 25V12C8.5 11.17 9.17 10.5 10 10.5H11.6C12.22 10.5 12.78 10.88 13 11.46L18 20.2L23 11.46C23.22 10.88 23.78 10.5 24.4 10.5H26C26.83 10.5 27.5 11.17 27.5 12V25H23.7V16.7L19.55 24H16.45L12.3 16.7V25H8.5Z"
            fill="#FFFFFF"
          />
          <circle cx="27.5" cy="9.5" r="3" fill="#FDE047" fillOpacity="0.92" />
        </svg>
      );
    case 'gotyme':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="GoTyme logo">
          <rect width="36" height="36" rx="8" fill="#0B1324" />
          <rect
            x="0.9"
            y="0.9"
            width="34.2"
            height="34.2"
            rx="7.1"
            stroke="#00E0EF"
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
          <text
            x="18"
            y="22.5"
            textAnchor="middle"
            fill="#00E0EF"
            fontFamily="Arial, sans-serif"
            fontWeight="900"
            fontSize="13.5"
            letterSpacing="-0.4"
          >
            GT
          </text>
        </svg>
      );
    case 'unionbank':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="UnionBank logo">
          <rect width="36" height="36" rx="8" fill="#FFFFFF" />
          <path
            d="M8 9H13.8V19.5C13.8 22 15.5 23.5 18 23.5C20.5 23.5 22.2 22 22.2 19.5V9H28V19.8C28 25 23.8 28.5 18 28.5C12.2 28.5 8 25 8 19.8V9Z"
            fill="#F58220"
          />
          <path d="M13.8 9L18 14L22.2 9H13.8Z" fill="#B84F09" />
        </svg>
      );
    case 'metrobank':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="Metrobank logo">
          <rect width="36" height="36" rx="8" fill="#004B9B" />
          <path
            d="M7.5 25V11H12.5L18 19.5L23.5 11H28.5V25H24V17.4L18 25.5L12 17.4V25H7.5Z"
            fill="#FFFFFF"
          />
          <rect x="7.5" y="27" width="21" height="2" rx="1" fill="#60A5FA" />
        </svg>
      );
    case 'chase':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="Chase logo">
          <rect width="36" height="36" rx="8" fill="#FFFFFF" />
          <path d="M13 6H23L26 9.5H13V6Z" fill="#117ACA" />
          <path d="M30 13V23L26.5 26V13H30Z" fill="#117ACA" />
          <path d="M23 30H13L10 26.5H23V30Z" fill="#117ACA" />
          <path d="M6 23V13L9.5 10V23H6Z" fill="#117ACA" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="Cash logo">
          <rect width="36" height="36" rx="8" fill="#1B2A20" />
          <rect x="6" y="10" width="24" height="16" rx="2.5" stroke="#86EFAC" strokeWidth="2" />
          <circle cx="18" cy="18" r="3.5" stroke="#86EFAC" strokeWidth="2" />
        </svg>
      );
  }
}

export function BankLogo({
  bankKey,
  variant = 'full',
}: {
  bankKey: BankKey;
  variant?: 'card' | 'badge' | 'mini' | 'full';
}) {
  const meta =
    BANK_CATALOG.find((b) => b.key === bankKey) ??
    BANK_CATALOG.find((b) => b.key === 'cash') ??
    BANK_CATALOG[BANK_CATALOG.length - 1];

  if (variant === 'badge') {
    return <BankEmblem bankKey={bankKey} size={28} />;
  }

  if (variant === 'mini') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <BankEmblem bankKey={bankKey} size={18} />
        <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--ink-secondary)' }}>
          {meta.label}
        </span>
      </span>
    );
  }

  if (variant === 'card') {
    return (
      <span className="bank-logo-capsule">
        <BankEmblem bankKey={bankKey} size={20} />
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#FFFFFF' }}>
          {meta.key === 'maya' ? 'maya' : meta.label}
        </span>
      </span>
    );
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
      <BankEmblem bankKey={bankKey} size={22} />
      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink)' }}>{meta.label}</span>
    </span>
  );
}

export function NetworkLogo({ network }: { network: CardNetwork }) {
  if (network === 'visa') {
    return (
      <span
        style={{
          fontSize: '0.875rem',
          fontWeight: 900,
          fontStyle: 'italic',
          letterSpacing: '-0.04em',
          color: 'rgba(255,255,255,0.95)',
        }}
      >
        VISA
      </span>
    );
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)' }}>
        Mastercard
      </span>
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none" aria-label="Mastercard">
        <circle cx="9" cy="8" r="7" fill="#EB001B" fillOpacity="0.9" />
        <circle cx="17" cy="8" r="7" fill="#F79E1B" fillOpacity="0.88" />
      </svg>
    </span>
  );
}
