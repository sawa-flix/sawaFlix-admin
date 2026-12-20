'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import { useStudio } from '@/components/Studio/StudioShell';

// /studio opens the first page the member's role allows.
export default function StudioHome() {
  const router = useRouter();
  const { canPublish } = useStudio();
  useEffect(() => {
    router.replace(canPublish ? '/studio/upload' : '/studio/team');
  }, [canPublish, router]);
  return (
    <div className="flex justify-center py-24">
      <SawaflixLoader size={48} text="Opening Studio…" />
    </div>
  );
}
