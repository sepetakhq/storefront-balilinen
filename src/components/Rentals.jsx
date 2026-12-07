import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { Img, SIZES } from '../ui/Img.jsx';
import { useConfig } from '@sepetakhq/storefront-kit/config/ConfigProvider';
import { useRentals } from '@sepetakhq/storefront-kit/hooks/queries';
import { fmt } from '@sepetakhq/storefront-kit/shared/format';
import { FROM, sectionText, withArrow } from '../lib/copy.js';

/** The home anchor the nav link jumps to. */
export const RENTALS_ID = 'disewakan';

/**
 * What the shop rents out. Not product cards: nothing here goes in the cart.
 * Each button opens the booking page, /sewa on this site.
 * No items (bookings off, nothing to rent, an older API) means no
 * section at all.
 */
export function RentalsSection() {
  const { brand } = useConfig();
  const { data } = useRentals();
  const ref = useRef(null);
  const items = data?.items ?? [];
  const hasItems = items.length > 0;
  // The cards are a few of them; the booking page lists the rest.
  const more = typeof data?.total === 'number' && data.total > items.length;

  // A cold load of /#disewakan arrives before this section exists, so the
  // browser's own jump finds nothing. Router navigations are ScrollRestoration's.
  useEffect(() => {
    if (hasItems && window.location.hash === `#${RENTALS_ID}`) ref.current?.scrollIntoView?.();
  }, [hasItems]);

  if (!hasItems) return null;

  const button = sectionText(brand.sections, 'rental_button');

  return (
    <section id={RENTALS_ID} ref={ref} className="bl-wrap" style={{ padding: '60px 32px 8px', scrollMarginTop: 90 }}>
      {/* The home's section head: the title left, "see all" right. */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 22, gap: 12, flexWrap: 'wrap' }}>
        <h2 className="bl-display" style={{ fontSize: 32 }}>
          {sectionText(brand.sections, 'rentals_title')}
        </h2>
        {more && (
          <BookLink href={data.book_url} className="bl-link">
            {withArrow(sectionText(brand.sections, 'rentals_see_all'))}
          </BookLink>
        )}
      </div>
      <div className="bl-grid">
        {items.map((item) => (
          <article key={item.book_url} className="bl-product-card">
            <Img
              src={item.image}
              srcSet={item.image_srcset}
              sizes={SIZES.card}
              alt={item.name}
              ratio="5/4"
              width={item.image_width}
              height={item.image_height}
            />
            <div className="body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div className="name" style={{ marginTop: 0 }}>
                {item.name}
              </div>
              {/* The kit's rentalLine says "Sewa mulai"; this shop speaks
                  English, so the card says it the way its product cards do.
                  The period name is the shop's own. */}
              {item.from_price != null ? (
                <div className="price">
                  <span className="now">
                    <span className="bl-muted" style={{ fontWeight: 500, fontSize: '0.8em', marginRight: 4 }}>
                      {FROM}
                    </span>
                    {fmt(item.from_price)}
                  </span>
                  {item.from_label ? <span className="bl-muted" style={{ fontSize: 13 }}>/ {item.from_label}</span> : null}
                </div>
              ) : null}
              <div style={{ marginTop: 'auto', paddingTop: 14 }}>
                <BookLink href={item.book_url} className="bl-btn primary sm block" style={{ minHeight: 44, padding: '10px 14px', textAlign: 'center' }}>
                  {button}
                </BookLink>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/** The nav's way to the section, labelled like it; only while it has items. */
export function useRentalsLink() {
  const { brand } = useConfig();
  const { data } = useRentals();
  if (!data?.items?.length) return null;
  return { to: '/sewa', label: sectionText(brand.sections, 'rentals_title') };
}

/** The server sends `/sewa?p=…`; an absolute address (an older API) leaves the site. */
export function BookLink({ href, ...rest }) {
  return href?.startsWith('/') ? <Link to={href} {...rest} /> : <a href={href} {...rest} />;
}
