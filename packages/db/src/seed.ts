import 'dotenv/config';
import { getDb } from './client';
import { products } from './schema';

/**
 * Seed the catalog with the storefront's demo inventory.
 * Safe to re-run: it skips products whose slug already exists.
 */
const SEED_PRODUCTS = [
  {
    title: 'MacBook Pro 16" Apple M2 Pro (16GB, 512GB SSD)',
    slug: 'macbook-pro-16-m2-pro',
    category: 'Laptops',
    condition: 'UK_USED_GRADE_A' as const,
    price: '1250000.00',
    stockQuantity: 4,
    specs: { processor: 'Apple M2 Pro', ram: '16GB', storage: '512GB SSD', battery_health: '94%' },
    images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80'],
  },
  {
    title: 'Dell XPS 15 9520 (Intel i7 12th Gen, 16GB, 512GB)',
    slug: 'dell-xps-15-9520',
    category: 'Laptops',
    condition: 'UK_USED_GRADE_B' as const,
    price: '780000.00',
    stockQuantity: 2,
    specs: { processor: 'Intel Core i7', ram: '16GB', storage: '512GB SSD', battery_health: '86%' },
    images: ['https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=600&q=80'],
  },
  {
    title: 'HP Pavilion 15 (Ryzen 5, 8GB, 256GB SSD)',
    slug: 'hp-pavilion-15-ryzen',
    category: 'Laptops',
    condition: 'NEW' as const,
    price: '490000.00',
    stockQuantity: 6,
    specs: { processor: 'AMD Ryzen 5', ram: '8GB', storage: '256GB SSD' },
    images: ['https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80'],
  },
  {
    title: 'Lenovo ThinkPad T14 Gen 2 (Intel i5, 16GB, 256GB)',
    slug: 'lenovo-thinkpad-t14-gen-2',
    category: 'Laptops',
    condition: 'UK_USED_GRADE_A' as const,
    price: '360000.00',
    stockQuantity: 5,
    specs: { processor: 'Intel Core i5', ram: '16GB', storage: '256GB SSD', battery_health: '90%' },
    images: ['https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80'],
  },
  {
    title: '5KVA Solar Hybrid Inverter Pure Sine Wave',
    slug: '5kva-solar-hybrid-inverter',
    category: 'Solar Inverters',
    condition: 'NEW' as const,
    price: '450000.00',
    stockQuantity: 12,
    specs: {},
    images: ['https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=600&q=80'],
  },
  {
    title: 'Lithium Iron Phosphate Battery (LiFePO4) 48V 100Ah',
    slug: 'lifepo4-battery-48v-100ah',
    category: 'Batteries',
    condition: 'NEW' as const,
    price: '950000.00',
    stockQuantity: 8,
    specs: {},
    images: ['https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?auto=format&fit=crop&w=600&q=80'],
  },
];

async function main() {
  const db = getDb();
  for (const product of SEED_PRODUCTS) {
    await db.insert(products).values(product).onConflictDoNothing({ target: products.slug });
  }
  console.log(`Seeded ${SEED_PRODUCTS.length} products (existing slugs skipped).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
