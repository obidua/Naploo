import { Suspense } from 'react';
import PropertyPageClient from './PropertyPageClient';

export const dynamic = 'force-dynamic';

export default function PropertyPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={null}>
      <PropertyPageClient propertyId={params.id} />
    </Suspense>
  );
}
