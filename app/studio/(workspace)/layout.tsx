import React from 'react';
import type { Metadata } from 'next';
import StudioShell from '@/components/Studio/StudioShell';

export const metadata: Metadata = {
  title: 'Organization Studio',
  description: 'Upload content and manage your organization team on SawaFlix.',
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <StudioShell>{children}</StudioShell>;
}
