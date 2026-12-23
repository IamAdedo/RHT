import type { Metadata } from 'next';
import { siteConfig } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Solar Quote Checker',
  description:
    'Check a solar quote before you pay. RIVA HNTR checks inverter capacity, starting surge, battery night hours, panels in the dullest month and voltage match for your home in Nigeria.',
  alternates: { canonical: '/solar-check' },
  openGraph: {
    title: `Solar Quote Checker | ${siteConfig.name}`,
    description: 'Will that solar quote carry your home? Check it before you pay.',
    url: `${siteConfig.url}/solar-check`,
    type: 'website',
  },
};

export default function SolarCheckLayout({ children }: { children: React.ReactNode }) {
  return children;
}
