import { HttpError } from '@/lib/session';

/**
 * Shared validation/normalisation for catalog writes, used by both the
 * products API and the change-request review API so an approved request
 * applies exactly what a direct write would.
 */

export const CONDITION_VALUES = ['NEW', 'UK_USED_GRADE_A', 'UK_USED_GRADE_B', 'SECOND_HAND'] as const;
export type ConditionValue = (typeof CONDITION_VALUES)[number];

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=400&q=80';

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const out = value.map((v) => String(v).trim()).filter(Boolean);
  return out.length ? out : null;
}

/** Full product values for a create, or a 400 error message. */
export function normalizeNewProduct(body: Record<string, any>) {
  const title = String(body.title ?? '').trim();
  const category = String(body.category ?? '').trim();
  const condition = String(body.condition ?? '') as ConditionValue;
  const price = Number(body.price);

  if (!title) throw new HttpError(400, 'Product title is required.');
  if (!category) throw new HttpError(400, 'Category is required.');
  if (!CONDITION_VALUES.includes(condition)) throw new HttpError(400, 'Invalid product condition.');
  if (!Number.isFinite(price) || price <= 0) throw new HttpError(400, 'Price must be greater than zero.');

  const stock = Number(body.stock_quantity ?? 0);
  if (!Number.isFinite(stock) || stock < 0) throw new HttpError(400, 'Stock must be zero or more.');

  const images = stringArray(body.images);

  return {
    title,
    slug: slugify(String(body.slug || title)),
    description: body.description ? String(body.description) : null,
    category,
    tags: stringArray(body.tags),
    condition,
    price: String(price),
    stockQuantity: Math.floor(stock),
    specs: body.specs ?? null,
    testingChecklist: body.testing_checklist ?? null,
    images: images ?? [DEFAULT_IMAGE],
    isActive: body.is_active === undefined ? true : Boolean(body.is_active),
  };
}

/** Partial product updates; unknown keys are ignored. */
export function normalizeProductUpdates(body: Record<string, any>) {
  const updates: Record<string, unknown> = {};

  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title) throw new HttpError(400, 'Title cannot be empty.');
    updates.title = title;
  }
  if (body.description !== undefined) updates.description = body.description ? String(body.description) : null;
  if (body.category !== undefined) {
    const category = String(body.category).trim();
    if (!category) throw new HttpError(400, 'Category cannot be empty.');
    updates.category = category;
  }
  if (body.tags !== undefined) updates.tags = stringArray(body.tags);
  if (body.condition !== undefined) {
    if (!CONDITION_VALUES.includes(body.condition)) throw new HttpError(400, 'Invalid product condition.');
    updates.condition = body.condition;
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) throw new HttpError(400, 'Price must be greater than zero.');
    updates.price = String(price);
  }
  if (body.stock_quantity !== undefined) {
    const stock = Number(body.stock_quantity);
    if (!Number.isFinite(stock) || stock < 0) throw new HttpError(400, 'Stock must be zero or more.');
    updates.stockQuantity = Math.floor(stock);
  }
  if (body.is_active !== undefined) updates.isActive = Boolean(body.is_active);
  if (body.specs !== undefined) updates.specs = body.specs;
  if (body.testing_checklist !== undefined) updates.testingChecklist = body.testing_checklist;
  if (body.images !== undefined) updates.images = stringArray(body.images) ?? [];

  return updates;
}
