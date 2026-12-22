import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const authUser = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  legalAcceptedAt: text('legal_accepted_at'),
  legalVersion: text('legal_version'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const authSession = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_id_idx').on(table.userId)],
);

export const authAccount = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('account_user_id_idx').on(table.userId)],
);

export const authVerification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

export const authSchema = {
  user: authUser,
  session: authSession,
  account: authAccount,
  verification: authVerification,
};

export const financeState = pgTable('verdant_user_state', {
  userId: text('user_id').primaryKey().references(() => authUser.id, { onDelete: 'cascade' }),
  state: jsonb('state').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const gmailConnection = pgTable('gmail_connections', {
  userId: text('user_id').primaryKey().references(() => authUser.id, { onDelete: 'cascade' }),
  googleEmail: text('google_email').notNull().default(''),
  encryptedRefreshToken: text('encrypted_refresh_token').notNull().default(''),
  tokenNonce: text('token_nonce').notNull().default(''),
  historyId: text('history_id'),
  oauthStateHash: text('oauth_state_hash'),
  oauthStateExpiresAt: timestamp('oauth_state_expires_at', { withTimezone: true }),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  lastSyncError: text('last_sync_error'),
  connectedAt: timestamp('connected_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const gmailCandidate = pgTable(
  'gmail_expense_candidates',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
    gmailMessageId: text('gmail_message_id').notNull(),
    dedupeFingerprint: text('dedupe_fingerprint').notNull(),
    merchant: text('merchant').notNull(),
    amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
    sourceCurrency: text('source_currency').notNull(),
    occurredOn: text('occurred_on').notNull(),
    categoryName: text('category_name').notNull().default('Shopping'),
    bankKey: text('bank_key'),
    last4: text('last4'),
    accountId: text('account_id'),
    confidence: integer('confidence').notNull(),
    status: text('status').notNull().default('pending_review'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('gmail_candidate_user_message_idx').on(table.userId, table.gmailMessageId),
    index('gmail_candidate_user_status_date_idx').on(table.userId, table.status, table.occurredOn),
    index('gmail_candidate_user_fingerprint_idx').on(table.userId, table.dedupeFingerprint),
  ],
);

export const gmailMessageQueue = pgTable('gmail_message_queue', {
  userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
  gmailMessageId: text('gmail_message_id').notNull(),
  queuedAt: timestamp('queued_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('gmail_queue_user_message_idx').on(table.userId, table.gmailMessageId)]);

export const gmailAccountMatch = pgTable('gmail_account_matches', {
  userId: text('user_id').notNull().references(() => authUser.id, { onDelete: 'cascade' }),
  localAccountId: text('local_account_id').notNull(),
  bankKey: text('bank_key').notNull(),
  institutionName: text('institution_name').notNull(),
  last4: text('last4').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('gmail_account_match_user_account_idx').on(table.userId, table.localAccountId)]);
