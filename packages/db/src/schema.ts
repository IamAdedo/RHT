import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const userRoleEnum = pgEnum('user_role', [
  'super_admin',
  'sales_manager',
  'repair_tech',
  'solar_manager',
  'customer',
]);

export const productConditionEnum = pgEnum('product_condition', [
  'NEW',
  'UK_USED_GRADE_A',
  'UK_USED_GRADE_B',
  'SECOND_HAND',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'pending_payment',
  'payment_verified',
  'processing',
  'out_for_delivery',
  'ready_for_pickup',
  'completed',
  'cancelled',
]);

export const repairStatusEnum = pgEnum('repair_status', [
  'submitted',
  'received',
  'diagnosing',
  'awaiting_approval',
  'repairing',
  'ready_for_pickup',
  'completed',
]);

export const solarStatusEnum = pgEnum('solar_status', [
  'lead_received',
  'site_survey_scheduled',
  'quote_sent',
  'deposit_paid',
  'installation_in_progress',
  'commissioned',
]);

export const tradeInStatusEnum = pgEnum('trade_in_status', [
  'pending',
  'offered',
  'accepted',
  'rejected',
]);

export const deletionRequestStatusEnum = pgEnum('deletion_request_status', [
  'pending',
  'approved',
  'rejected',
]);

export const changeRequestTypeEnum = pgEnum('change_request_type', ['create', 'update', 'delete']);

export const changeRequestStatusEnum = pgEnum('change_request_status', [
  'pending',
  'approved',
  'rejected',
]);

/* ------------------------------------------------------------------ */
/* Auth tables (Better Auth core schema)                                */
/* ------------------------------------------------------------------ */

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  // App-specific profile fields (replaces the old Supabase `profiles` table).
  role: userRoleEnum('role').default('customer').notNull(),
  phoneNumber: text('phone_number'),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('idx_session_user_id').on(table.userId)]
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_account_user_id').on(table.userId)]
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/* ------------------------------------------------------------------ */
/* Storefront & operations                                             */
/* ------------------------------------------------------------------ */

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    category: text('category').notNull(), // 'Laptops' | 'Accessories' | 'Solar Inverters' | 'Batteries'
    tags: text('tags').array(),
    condition: productConditionEnum('condition').notNull(),
    price: numeric('price', { precision: 12, scale: 2 }).notNull(),
    stockQuantity: integer('stock_quantity').default(0).notNull(),
    specs: jsonb('specs'), // { ram, storage, processor, battery_health }
    testingChecklist: jsonb('testing_checklist'), // { screen, keyboard, thermals, ports }
    images: text('images').array().notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('idx_products_category_condition').on(table.category, table.condition)]
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    trackingNumber: varchar('tracking_number', { length: 16 }).notNull().unique(),
    customerId: text('customer_id').references(() => user.id, { onDelete: 'set null' }),
    guestInfo: jsonb('guest_info'), // { name, email, phone, delivery_address, items }
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
    paymentGateway: text('payment_gateway').notNull(), // 'paystack' | 'monnify'
    paymentReference: text('payment_reference').unique(),
    fulfillmentType: text('fulfillment_type').notNull(), // 'delivery' | 'in_store_pickup'
    currentStatus: orderStatusEnum('current_status').default('pending_payment').notNull(),
    // Receipt + hand-over proof, minted when a verified payment settles.
    receiptCode: varchar('receipt_code', { length: 24 }).unique(),
    receiptHash: varchar('receipt_hash', { length: 64 }),
    pickupPin: varchar('pickup_pin', { length: 4 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('idx_orders_customer_id').on(table.customerId)]
);

export const repairTickets = pgTable(
  'repair_tickets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ticketNumber: varchar('ticket_number', { length: 16 }).notNull().unique(),
    customerId: text('customer_id').references(() => user.id, { onDelete: 'set null' }),
    guestInfo: jsonb('guest_info'),
    deviceModel: text('device_model').notNull(),
    faultDescription: text('fault_description').notNull(),
    estimatedCost: numeric('estimated_cost', { precision: 12, scale: 2 }),
    assignedTechId: text('assigned_tech_id').references(() => user.id),
    currentStatus: repairStatusEnum('current_status').default('submitted').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index('idx_repair_tickets_customer_id').on(table.customerId),
    index('idx_repair_tickets_assigned_tech').on(table.assignedTechId),
  ]
);

export const solarProjects = pgTable(
  'solar_projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectNumber: varchar('project_number', { length: 16 }).notNull().unique(),
    customerId: text('customer_id').references(() => user.id, { onDelete: 'set null' }),
    guestInfo: jsonb('guest_info'),
    propertyType: text('property_type').notNull(), // 'Residential' | 'Commercial'
    powerLoadAppliances: jsonb('power_load_appliances').notNull(),
    recommendedKva: text('recommended_kva'),
    currentStatus: solarStatusEnum('current_status').default('lead_received').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('idx_solar_projects_customer_id').on(table.customerId)]
);

export const statusAuditLogs = pgTable(
  'status_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    entityId: uuid('entity_id').notNull(), // orders | repair_tickets | solar_projects
    entityType: text('entity_type').notNull(), // 'order' | 'repair' | 'solar'
    status: text('status').notNull(),
    notes: text('notes'),
    updatedBy: text('updated_by').references(() => user.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('idx_status_audit_logs_entity').on(table.entityId, table.entityType)]
);

export const addresses = pgTable(
  'addresses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: text('customer_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    label: text('label'),
    recipientName: text('recipient_name').notNull(),
    phoneNumber: text('phone_number').notNull(),
    street: text('street').notNull(),
    city: text('city').notNull(),
    state: text('state'),
    isDefault: boolean('is_default').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('idx_addresses_customer_id').on(table.customerId)]
);

/**
 * Trade-in valuations: a customer's old device priced against our catalog.
 * The quote maths itself lives in apps/web/lib/tradein (ported from SwapDesk);
 * this table stores the submitted snapshot for the sales team to follow up.
 */export const tradeInQuotes = pgTable(
  'trade_in_quotes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reference: varchar('reference', { length: 16 }).notNull().unique(), // TRD-2026-1234
    customerId: text('customer_id').references(() => user.id, { onDelete: 'set null' }),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    contactEmail: text('contact_email'),
    deviceModelId: text('device_model_id').notNull(),
    deviceModelName: text('device_model_name').notNull(),
    storageGb: integer('storage_gb').notNull(),
    batteryHealth: integer('battery_health'),
    biometricWorks: boolean('biometric_works').notNull(),
    screenCondition: text('screen_condition').notNull(),
    bodyCondition: text('body_condition').notNull(),
    accountRemoved: boolean('account_removed').notNull(),
    repaired: boolean('repaired').notNull(),
    hasBox: boolean('has_box').notNull(),
    targetProductId: uuid('target_product_id').references(() => products.id, { onDelete: 'set null' }),
    cleanValue: numeric('clean_value', { precision: 12, scale: 2 }).notNull(),
    tradeInValue: numeric('trade_in_value', { precision: 12, scale: 2 }).notNull(),
    cashOffer: numeric('cash_offer', { precision: 12, scale: 2 }),
    status: tradeInStatusEnum('status').default('pending').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_trade_in_quotes_customer').on(table.customerId),
    index('idx_trade_in_quotes_status').on(table.status),
  ]
);

/**
 * Abandoned carts: a signed-in shopper's cart is mirrored here so the
 * scheduled job can email them a reminder. Cleared when the order is placed.
 */
export const abandonedCarts = pgTable(
  'abandoned_carts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    items: jsonb('items').notNull(),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
  },
  (table) => [index('idx_abandoned_carts_updated').on(table.updatedAt)]
);

/**
 * Change reviews: catalog writes that a store manager may not apply alone.
 * Creates, price changes and deletions become pending requests that a super
 * admin approves (which applies the change) or rejects. Snapshots keep the
 * request readable after the product is deleted.
 */
export const productChangeRequests = pgTable(
  'product_change_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestType: changeRequestTypeEnum('request_type').notNull(),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    productTitle: text('product_title').notNull(),
    payload: jsonb('payload'), // proposed product fields for create/update
    requestedBy: text('requested_by').references(() => user.id, { onDelete: 'set null' }),
    status: changeRequestStatusEnum('status').default('pending').notNull(),
    reviewedBy: text('reviewed_by').references(() => user.id, { onDelete: 'set null' }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_change_requests_status').on(table.status),
    index('idx_change_requests_product').on(table.productId),
  ]
);
