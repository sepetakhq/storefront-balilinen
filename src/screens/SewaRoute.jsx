import { Suspense, lazy } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import { useConfig } from '@sepetakhq/storefront-kit/config/ConfigProvider';

import { sectionText } from '../lib/copy.js';
import { Skeleton } from '../ui/states.jsx';

// Its own chunk: the booking screen is ~800 lines the home page never needs.
// Its words are the kit's (Indonesian); only the heading is this template's.
const RentalBooking = lazy(() =>
  import('@sepetakhq/storefront-kit/rental/RentalBooking').then((m) => ({ default: m.RentalBooking })),
);

/** /sewa: the kit draws the booking; the heading is ours. A new ?p remounts it. */
export default function SewaRoute() {
  const { brand, tenant } = useConfig();
  const [sp] = useSearchParams();
  const { search } = useLocation();
  const title = sectionText(brand.sections, 'rentals_title');

  return (
    <main aria-label={title} className="bl-wrap" style={{ flex: 1, maxWidth: 760, padding: '44px 32px 20px' }}>
      <h1 className="bl-display" style={{ fontSize: 38, maxWidth: 560, margin: '0 auto 24px', overflowWrap: 'anywhere' }}>
        {title}
      </h1>
      <Suspense fallback={<Skeleton height={360} radius={10} style={{ maxWidth: 560, margin: '0 auto' }} />}>
        <RentalBooking key={search} shop={tenant.slug} product={sp.get('p')} outlet={sp.get('o')} />
      </Suspense>
    </main>
  );
}
