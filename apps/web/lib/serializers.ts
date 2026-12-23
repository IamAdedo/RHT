import type { InferSelectModel } from 'drizzle-orm';
import type {
  addresses,
  orders,
  productChangeRequests,
  products,
  repairTickets,
  solarProjects,
  statusAuditLogs,
  tradeInQuotes,
} from '@riva/db/schema';

/**
 * Map Drizzle rows (camelCase TS keys, numeric columns as strings, Date
 * timestamps) back to the snake_case JSON shape the existing UI consumes.
 * Keeping one serializer per table means the UI diff for the DB migration
 * stays tiny.
 */

type Product = InferSelectModel<typeof products>;
type Order = InferSelectModel<typeof orders>;
type Repair = InferSelectModel<typeof repairTickets>;
type Solar = InferSelectModel<typeof solarProjects>;
type AuditLog = InferSelectModel<typeof statusAuditLogs>;
type Address = InferSelectModel<typeof addresses>;
type TradeInQuote = InferSelectModel<typeof tradeInQuotes>;
type DeletionRequest = InferSelectModel<typeof productChangeRequests>;

/** Shape stored in the jsonb `guest_info` column of orders. */
export interface OrderGuestInfo {
  name?: string;
  email?: string;
  phone?: string;
  delivery_address?: string;
  items?: Array<{ id?: string; title?: string; price?: number; quantity?: number }>;
}

export function serializeProduct(p: Product) {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    description: p.description,
    category: p.category,
    tags: p.tags,
    condition: p.condition,
    price: Number(p.price),
    stock_quantity: p.stockQuantity,
    specs: p.specs,
    testing_checklist: p.testingChecklist,
    images: p.images,
    is_active: p.isActive,
    created_at: p.createdAt,
  };
}

export function serializeOrder(o: Order) {
  return {
    id: o.id,
    tracking_number: o.trackingNumber,
    customer_id: o.customerId,
    guest_info: o.guestInfo as OrderGuestInfo | null,
    total_amount: Number(o.totalAmount),
    payment_gateway: o.paymentGateway,
    payment_reference: o.paymentReference,
    fulfillment_type: o.fulfillmentType,
    current_status: o.currentStatus,
    receipt_code: o.receiptCode,
    paid_at: o.paidAt,
    created_at: o.createdAt,
  };
}

export function serializeRepair(r: Repair) {
  return {
    id: r.id,
    ticket_number: r.ticketNumber,
    customer_id: r.customerId,
    guest_info: r.guestInfo,
    device_model: r.deviceModel,
    fault_description: r.faultDescription,
    estimated_cost: r.estimatedCost === null ? null : Number(r.estimatedCost),
    assigned_tech_id: r.assignedTechId,
    current_status: r.currentStatus,
    created_at: r.createdAt,
  };
}

export function serializeSolar(s: Solar) {
  return {
    id: s.id,
    project_number: s.projectNumber,
    customer_id: s.customerId,
    guest_info: s.guestInfo,
    property_type: s.propertyType,
    power_load_appliances: s.powerLoadAppliances,
    recommended_kva: s.recommendedKva,
    current_status: s.currentStatus,
    created_at: s.createdAt,
  };
}

export function serializeAuditLog(l: AuditLog) {
  return {
    id: l.id,
    entity_id: l.entityId,
    entity_type: l.entityType,
    status: l.status,
    notes: l.notes,
    updated_by: l.updatedBy,
    created_at: l.createdAt,
  };
}

export function serializeAddress(a: Address) {
  return {
    id: a.id,
    label: a.label,
    recipient_name: a.recipientName,
    phone_number: a.phoneNumber,
    street: a.street,
    city: a.city,
    state: a.state,
    is_default: a.isDefault,
    created_at: a.createdAt,
  };
}

export function serializeTradeInQuote(q: TradeInQuote) {
  return {
    id: q.id,
    reference: q.reference,
    customer_id: q.customerId,
    contact_name: q.contactName,
    contact_phone: q.contactPhone,
    contact_email: q.contactEmail,
    device_model_id: q.deviceModelId,
    device_model_name: q.deviceModelName,
    storage_gb: q.storageGb,
    battery_health: q.batteryHealth,
    biometric_works: q.biometricWorks,
    screen_condition: q.screenCondition,
    body_condition: q.bodyCondition,
    account_removed: q.accountRemoved,
    repaired: q.repaired,
    has_box: q.hasBox,
    target_product_id: q.targetProductId,
    clean_value: Number(q.cleanValue),
    trade_in_value: Number(q.tradeInValue),
    cash_offer: q.cashOffer === null ? null : Number(q.cashOffer),
    status: q.status,
    notes: q.notes,
    created_at: q.createdAt,
  };
}

export function serializeChangeRequest(r: DeletionRequest) {
  return {
    id: r.id,
    request_type: r.requestType,
    product_id: r.productId,
    product_title: r.productTitle,
    payload: r.payload,
    requested_by: r.requestedBy,
    status: r.status,
    reviewed_by: r.reviewedBy,
    notes: r.notes,
    created_at: r.createdAt,
    reviewed_at: r.reviewedAt,
  };
}
