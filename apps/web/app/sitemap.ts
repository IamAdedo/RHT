import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/siteConfig';
import { getAllProducts } from '@/lib/products';
import { getLiveProducts } from '@/lib/catalog';

/**
 * XML sitemap listing every indexable public URL. Static routes first, then one
 * entry per product. Reads the live Neon catalog at build time, falling back to
 * the static catalog. Transactional/private routes (cart, checkout, admin) are
 * intentionally excluded (also disallowed in robots.ts).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteConfig.url}`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${siteConfig.url}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteConfig.url}/solar`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteConfig.url}/solar-check`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteConfig.url}/trade-in`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${siteConfig.url}/repairs`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteConfig.url}/track`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
  ];

  const live = await getLiveProducts();
  const catalog = live.length > 0 ? live : getAllProducts();

  const productRoutes: MetadataRoute.Sitemap = catalog.map((product) => ({
    url: `${siteConfig.url}/shop/${product.slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.7,
    images: product.images?.length ? [product.images[0]] : undefined,
  }));

  return [...staticRoutes, ...productRoutes];
}
