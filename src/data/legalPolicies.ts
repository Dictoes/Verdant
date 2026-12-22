export const LEGAL_VERSION = '2026-12-v2';
export const LEGAL_EFFECTIVE_DATE = 'December 22, 2026';

export type LegalPolicyKey =
  | 'privacy'
  | 'terms-conditions'
  | 'data-security'
  | 'terms-of-use';

export interface LegalSection {
  heading: string;
  body: string[];
  bullets?: string[];
}

export interface LegalPolicyDoc {
  key: LegalPolicyKey;
  shortLabel: string;
  title: string;
  subtitle: string;
  badge: string;
  sections: LegalSection[];
}

export const LEGAL_POLICY_ORDER: LegalPolicyKey[] = [
  'privacy',
  'terms-conditions',
  'data-security',
  'terms-of-use',
];

export const LEGAL_POLICIES: Record<LegalPolicyKey, LegalPolicyDoc> = {
  privacy: {
    key: 'privacy',
    shortLabel: 'Privacy Policy',
    title: 'Privacy Policy',
    subtitle:
      'How Verdant collects, isolates, stores, and protects your personal and financial planning records.',
    badge: 'GDPR & RA 10173 Aligned',
    sections: [
      {
        heading: '1. Scope & Privacy Commitment',
        body: [
          'Verdant Finance ("Verdant", "we", "our") is built for private personal finance planning. This Privacy Policy explains how we handle information when you create an account, mirror accounts manually, import CSV statements, optionally connect Gmail for transaction detection, or interact with the AI Financial Coach.',
          'We do not sell, rent, trade, or monetize your personal or financial information with advertisers, data brokers, or credit scoring agencies.',
        ],
      },
      {
        heading: '2. Information We Collect',
        body: ['We only collect and store the information necessary to operate your personal workspace:'],
        bullets: [
          'Account Identity: Display name, email address, password hash, and policy consent version/timestamp.',
          'Financial Planning Records: Mirrored account labels, last 4 card digits, balances, transactions, monthly bills, installments, receivables, budgets, savings goals, and debts that you explicitly enter or import.',
          'Optional Gmail Sync: If you connect Google and grant Gmail read-only access, Verdant processes email sender, subject, and message text to identify possible receipts and payment alerts. Extracted transaction details and Gmail message identifiers may be stored to prevent duplicates and support review. Raw email content is not retained. OAuth refresh tokens are encrypted and used server-side.',
          'Preferences & Guidance: Display currency, theme preference, AI coach tone, and onboarding walkthrough completion status.',
        ],
      },
      {
        heading: '3. Strictly Separate, Isolated Accounts',
        body: [
          'Every Verdant user account operates in its own isolated data partition. Neon data is accessed only through server-side endpoints that verify the Better Auth session and scope each query to that account. Gmail credentials and extracted email candidates are never exposed to the browser. In local browser storage mode, each account is scoped to its own unique user-ID namespace, and Gmail sync is unavailable.',
        ],
      },
      {
        heading: '4. Zero Bank Passwords Policy',
        body: [
          'Verdant never asks for, collects, stores, or transmits your online banking username, password, MPIN, OTP, or full card number. All mirrored accounts are user-entered representations or CSV statement imports. Optional Gmail access is read-only and cannot initiate payments or access bank accounts.',
        ],
      },
      {
        heading: '5. AI Coach & Speech Guide Privacy',
        body: [
          'In local/fallback mode, financial coaching math runs deterministically on your device. When the live Gemini API is enabled, only the computed financial snapshot required to answer your prompt is sent server-side over HTTPS.',
          'When Gmail sync is enabled, email data is processed server-side to extract transaction details. Verdant stores the extracted fields needed for ledger posting and duplicate prevention, not the email body. You can disconnect Gmail in Settings; you can also revoke access in your Google Account.',
          'The Talking AI Onboarding Guide uses your browser’s built-in Web Speech API locally to read interface instructions aloud. No microphone access is requested or recorded.',
        ],
      },
      {
        heading: '6. Your Privacy Rights (Global & Philippine Data Privacy Act)',
        body: [
          'In alignment with GDPR principles and the Philippine Data Privacy Act of 2012 (Republic Act No. 10173), you retain full rights over your personal data:',
        ],
        bullets: [
          'Right to Access & Rectification: View and edit your profile, accounts, and ledger records at any time.',
          'Right to Data Portability: Export your transaction ledger as CSV or your complete workspace as JSON from Settings.',
          'Right to Erasure ("Right to be Forgotten"): Permanently delete your account and all associated financial data directly in Settings → Delete Account.',
          'Right to Object / Withdraw Consent: Stop using the service or delete your account whenever you choose.',
          'Gmail Access: Disconnect Gmail in Settings or revoke Verdant’s access in your Google Account. Disconnecting removes stored Gmail connection credentials and unposted email candidates; ledger entries already recorded remain in your workspace.',
        ],
      },
      {
        heading: '7. Retention & Contact',
        body: [
          'Your data is retained only for as long as your account remains active. Deleting your account immediately purges your user-owned financial data from active storage. For privacy inquiries or rights requests, contact privacy@verdantfinance.app.',
        ],
      },
    ],
  },

  'terms-conditions': {
    key: 'terms-conditions',
    shortLabel: 'Terms & Conditions',
    title: 'Terms and Conditions',
    subtitle:
      'The legal agreement governing your Verdant account, platform responsibilities, and service disclaimers.',
    badge: 'Binding Agreement',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: [
          'By creating an account or signing in to Verdant, you confirm that you have read, understood, and agreed to these Terms and Conditions, along with our Privacy Policy, Data Security Policy, and Terms of Use.',
        ],
      },
      {
        heading: '2. Eligibility & Account Integrity',
        body: [
          'You must be legally capable of entering into an agreement under applicable law to maintain an account. You are responsible for providing accurate account details, maintaining the confidentiality of your login password, and all activity performed under your signed-in session.',
        ],
      },
      {
        heading: '3. Educational Tool (Not Financial Advice)',
        body: [
          'Verdant provides personal budgeting, cashflow forecasting, debt payoff simulations, and AI-assisted educational guidance only. Nothing in the app constitutes licensed financial, investment, tax, accounting, or legal advice. Always consult a qualified professional before making significant financial decisions.',
        ],
      },
      {
        heading: '4. User Data, Ownership & CSV Imports',
        body: [
          'You retain 100% ownership of the financial records and CSV files you enter or import into Verdant. By submitting data to the app, you grant Verdant only the limited technical right to store, index, calculate projections, and display that data exclusively back to you.',
        ],
      },
      {
        heading: '5. Intellectual Property',
        body: [
          'The Verdant brand, interface design, calculation engine, AI guide scripts, visual styling, and software code remain the property of Verdant and its licensors and may not be copied, redistributed, or resold without written permission.',
        ],
      },
      {
        heading: '6. Service Availability & Modifications',
        body: [
          'We strive to keep Verdant reliable and accurate, but we may modify, update, or temporarily pause features for maintenance, security hardening, or improvement. We recommend periodically exporting a JSON or CSV backup from Settings.',
        ],
      },
      {
        heading: '7. Limitation of Liability',
        body: [
          'To the maximum extent permitted by law, Verdant is provided "as is" and "as available" without warranties of any kind. Verdant is not liable for indirect, incidental, or consequential damages resulting from missed bill payments, inaccurate manual entries, CSV formatting issues, or financial decisions made using app projections.',
        ],
      },
      {
        heading: '8. Termination & Governing Law',
        body: [
          'You may terminate your account at any time using Settings → Delete Account. We reserve the right to suspend accounts involved in abuse or unlawful activity. These Terms are governed by applicable international commerce and data protection standards, including Republic Act No. 10173 where applicable.',
        ],
      },
    ],
  },

  'data-security': {
    key: 'data-security',
    shortLabel: 'Data Security Policy',
    title: 'Data Security Policy',
    subtitle:
      'Technical and organizational safeguards protecting your account credentials and isolated financial ledger.',
    badge: 'Security Controls',
    sections: [
      {
        heading: '1. Defense-in-Depth Architecture',
        body: [
          'Verdant applies privacy-by-design and least-privilege controls across authentication, storage, and AI processing so your personal ledger remains isolated from every other user account.',
        ],
      },
      {
        heading: '2. Credential & Password Protection',
        body: ['Plaintext passwords are never stored:'],
        bullets: [
          'Local Multi-Account Mode: Passwords are protected using per-user random 16-byte salts and PBKDF2-SHA256 key derivation (100,000 iterations via the Web Crypto API).',
          'Neon Cloud Mode: Better Auth handles account verification, password hashing, signed sessions, and password recovery. Finance records are stored in Neon Postgres and accessed through authenticated server-side endpoints.',
        ],
      },
      {
        heading: '3. Strict Data Isolation (RLS & Namespaced Storage)',
        body: [
          'In cloud mode, user-owned Neon data is read or changed only by server-side endpoints that validate the Better Auth session and user ID. Gmail OAuth credentials are encrypted with AES-256-GCM and are accessed only by server-side functions. In local mode, each user’s financial state is saved strictly inside a dedicated key keyed by that account’s unique ID, and signing out immediately clears the active session from memory.',
        ],
      },
      {
        heading: '4. No Sensitive Banking Credentials',
        body: [
          'Verdant avoids the highest-risk attack surface entirely: we never store bank login credentials, credit card CVVs, full 16-digit card numbers, OTP codes, or government ID numbers. Only optional display labels and last 4 digits are supported for visual card identification.',
        ],
      },
      {
        heading: '5. Transport & Client-Side Safety',
        body: [
          'All external API requests travel over HTTPS/TLS. User inputs and AI quick-log feedback banners are rendered safely without raw unsanitized HTML injection. CSV imports use strict RFC-4180 parsing and hash-based duplicate detection.',
        ],
      },
      {
        heading: '6. Security Incidents & User Best Practices',
        body: ['To keep your account maximally protected:'],
        bullets: [
          'Use a unique password of 12+ characters combining letters, numbers, and symbols.',
          'Sign out when using shared or public computers and avoid storing sensitive personal data in unencrypted shared devices.',
          'Export periodic JSON backups if you use local browser storage, since clearing browser site data removes local-only accounts.',
          'Report suspected security vulnerabilities to security@verdantfinance.app.',
        ],
      },
    ],
  },

  'terms-of-use': {
    key: 'terms-of-use',
    shortLabel: 'Terms of Use',
    title: 'Terms of Use',
    subtitle:
      'Acceptable use guidelines, accuracy responsibilities, and rules for using Verdant tools and AI features.',
    badge: 'Acceptable Use',
    sections: [
      {
        heading: '1. Permitted Use',
        body: [
          'Verdant is intended solely for lawful personal and household budgeting, bill tracking, savings planning, debt payoff modeling, and financial literacy.',
        ],
      },
      {
        heading: '2. Prohibited Conduct',
        body: ['When using Verdant, you agree NOT to:'],
        bullets: [
          'Attempt to access, probe, or interfere with another user’s account, session, or data partition.',
          'Upload malicious files, scripts, or deceptive payloads through CSV import or input fields.',
          'Use automated bots or scraping tools to disrupt or overload the application or connected backend endpoints.',
          'Use the app to store unlawful material, payment card CVVs, or third-party banking passwords.',
        ],
      },
      {
        heading: '3. Accuracy of Mirrored Data & CSV Imports',
        body: [
          'Because Verdant mirrors balances you enter and statements you import, you are responsible for verifying dates, amounts, categories, and duplicate-detection results before relying on bill alerts or month-end forecasts.',
        ],
      },
      {
        heading: '4. AI Financial Coach & Talking Walkthrough',
        body: [
          'Automated insights, affordability checks, and the step-by-step animated Talking AI Guide are designed to explain features and summarize ledger math. Always double-check final payment deadlines, interest rates, and bank balances directly with your financial institution.',
        ],
      },
      {
        heading: '5. Policy Updates',
        body: [
          `This version (${LEGAL_VERSION}) is effective as of ${LEGAL_EFFECTIVE_DATE}. We may update these Terms of Use as new features are introduced. Material updates will be reflected in the version number and effective date inside the Legal Center.`,
        ],
      },
    ],
  },
};
