import type { Metadata } from 'next';
import { siteConfig } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Trade-In Desk',
  description:
    'Swap your old laptop, phone or tablet for something new at RIVA HNTR Technologies in Ilorin. Get an instant trade-in valuation and put the credit toward any purchase.',
  alternates: { canonical: '/trade-in' },
  openGraph: {
    title: `Trade-In Desk | ${siteConfig.name}`,
    description:
      'Instant trade-in valuation for laptops, phones and tablets. Trade in Ilorin, Kwara State.',
    url: `${siteConfig.url}/trade-in`,
    type: 'website',
  },
};

export default function TradeInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
