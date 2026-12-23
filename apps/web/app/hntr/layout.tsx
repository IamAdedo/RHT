import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Staff Entrance',
  description: 'RIVA HNTR Technologies staff console entrance.',
  robots: { index: false, follow: false },
};

export default function HntrLayout({ children }: { children: React.ReactNode }) {
  return children;
}
