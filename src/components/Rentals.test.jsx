import { readFileSync } from 'node:fs';

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const config = { brand: { sections: {}, nav: [] } };
vi.mock('@sepetakhq/storefront-kit/config/ConfigProvider', () => ({ useConfig: () => config }));

const home = { data: { sections: [] }, isPending: false, isError: false };
const rentals = { data: { book_url: '', items: [] } };
vi.mock('@sepetakhq/storefront-kit/hooks/queries', () => ({ useHome: () => home, useRentals: () => rentals }));

vi.mock('@sepetakhq/storefront-kit/cart/CartProvider', () => ({ useCart: () => ({ count: 0 }) }));

const { RentalsSection } = await import('./Rentals.jsx');
const Header = (await import('./Header.jsx')).default;
const HomeRoute = (await import('../screens/HomeRoute.jsx')).default;
// The real stylesheet, so the test sees what the browser would draw.
const css = readFileSync(`${import.meta.dirname}/../styles.css`, 'utf8');

const KAMERA = {
  name: 'Kamera Mirrorless',
  image: 'https://cdn.test/kamera_800.webp',
  image_srcset: 'https://cdn.test/kamera_400.webp 400w, https://cdn.test/kamera_800.webp 800w',
  image_width: 800,
  image_height: 640,
  from_price: 350000,
  from_label: '12 jam',
  book_url: '/sewa?p=kamera',
};

function setup(ui, { items = [], sections = {}, homeSections = [], at = '/', data = {} } = {}) {
  config.brand = { sections, nav: [{ path: '/', label: 'Home' }, { path: '/katalog', label: 'Shop' }], heroImages: [], heroStats: [] };
  home.data = { sections: homeSections };
  rentals.data = { book_url: '/sewa', items, ...data };
  return render(<MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>);
}

describe('For rent section', () => {
  // Bookings off, nothing to rent and an API from before the route all reach
  // the template as an empty list: no section, no nav link.
  it('draws no section and no nav link without items', () => {
    const { container } = setup(
      <>
        <Header />
        <RentalsSection />
      </>,
    );
    expect(container.querySelector('#disewakan')).toBeNull();
    expect(screen.queryByText('For rent')).toBeNull();
  });

  it('draws a card per item with its price and a booking link', () => {
    const { container } = setup(<RentalsSection />, {
      items: [KAMERA, { ...KAMERA, name: 'PS5', book_url: '/sewa?p=ps5' }],
    });
    expect(container.querySelector('#disewakan h2').textContent).toBe('For rent');
    expect(container.querySelectorAll('article').length).toBe(2);
    expect(container.querySelector('article .price').textContent).toBe('fromRp 350.000/ 12 jam');

    const img = screen.getByAltText('Kamera Mirrorless');
    expect(img.getAttribute('srcset')).toBe(KAMERA.image_srcset);
    expect(img.getAttribute('width')).toBe('800');
    expect(img.getAttribute('loading')).toBe('lazy');

    expect(screen.getAllByRole('link', { name: 'Choose rental dates' }).map((a) => a.getAttribute('href'))).toEqual([
      '/sewa?p=kamera',
      '/sewa?p=ps5',
    ]);
  });

  // An API from before /sewa sent the order app's address: leave the site.
  it('opens an absolute booking address as a plain link', () => {
    setup(<RentalsSection />, { items: [{ ...KAMERA, book_url: 'https://order.test/toko/sewa?p=kamera' }] });
    expect(screen.getByRole('link', { name: 'Choose rental dates' }).getAttribute('href')).toBe('https://order.test/toko/sewa?p=kamera');
  });

  // The API sends a few cards and how many there are in all; the booking
  // page lists the rest.
  it('links the booking page in the head when the shop rents more than the cards', () => {
    const { container } = setup(<RentalsSection />, { items: [KAMERA, { ...KAMERA, name: 'PS5', book_url: '/sewa?p=ps5' }], sections: { rentals_see_all: 'Semua sewaan' }, data: { total: 111 } });
    const link = [...container.querySelectorAll('#disewakan a')].find((a) => a.textContent.includes('Semua sewaan'));
    expect(link?.getAttribute('href')).toBe('/sewa');
  });

  it('has no see-all without a total (an older API) or when every item has a card', () => {
    for (const data of [{ book_url: '/sewa' }, { book_url: '/sewa', total: 2 }]) {
      const { container } = setup(<RentalsSection />, { items: [KAMERA, { ...KAMERA, name: 'PS5', book_url: '/sewa?p=ps5' }], sections: { rentals_see_all: 'Semua sewaan' }, data });
      expect(container.querySelector('#disewakan').textContent).not.toContain('Semua sewaan');
      expect(container.querySelector('#disewakan a[href="/sewa"]')).toBeNull();
      cleanup();
    }
  });

  // The English shop never shows the kit's Indonesian "Sewa mulai".
  it('words the price in English and drops it without one', () => {
    const { container } = setup(<RentalsSection />, { items: [{ ...KAMERA, from_label: '' }] });
    expect(container.textContent).not.toMatch(/Sewa mulai/);
    expect(container.querySelector('article .price').textContent).toBe('fromRp 350.000');
    cleanup();

    const again = setup(<RentalsSection />, { items: [{ ...KAMERA, from_price: null }] });
    expect(again.container.querySelector('article .price')).toBeNull();
  });

  it("uses the merchant's words for the heading, the button and the nav link", () => {
    const { container } = setup(
      <>
        <Header />
        <RentalsSection />
      </>,
      { items: [KAMERA], sections: { rentals_title: ' Sewa Alat ', rental_button: 'Cek tanggal' } },
    );
    expect(container.querySelector('#disewakan h2').textContent).toBe('Sewa Alat');
    expect(screen.getByRole('link', { name: 'Cek tanggal' }).getAttribute('href')).toBe(KAMERA.book_url);
    expect(screen.getByRole('link', { name: 'Sewa Alat' }).getAttribute('href')).toBe('/sewa');
  });

  it('marks itself as the current page on /sewa', () => {
    setup(<Header />, { items: [KAMERA], at: '/sewa' });
    const here = screen.getByRole('link', { name: 'For rent' });
    expect(here.getAttribute('aria-current')).toBe('page');
    expect(here.classList.contains('active')).toBe(true);
  });

  it('links the nav to the booking page', () => {
    setup(<Header />, { items: [KAMERA] });
    expect(screen.getByRole('link', { name: 'For rent' }).getAttribute('href')).toBe('/sewa');
  });

  // The heading can be 80 characters; in the nav it stays one line, on a
  // desktop and in the phone's scrolling row alike.
  it('keeps a long heading to one cut-short line in the desktop menu', () => {
    const long = 'Handwoven Linen Tablecloths, Napkins and Runners to Rent for Your Event';
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = css;
    setup(<Header />, { items: [KAMERA], sections: { rentals_title: long } });

    const link = document.querySelector('.bl-nav a[href="/sewa"]');
    const { whiteSpace, overflow, textOverflow, maxWidth } = getComputedStyle(link);
    sheet.remove();
    expect(link.textContent).toBe(long);
    expect(link.getAttribute('title')).toBe(long);
    expect({ whiteSpace, overflow, textOverflow, maxWidth }).toEqual({
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      maxWidth: '180px',
    });
  });
});

describe('For rent on home', () => {
  const GRID = { id: 'g', type: 'grid', grid: { title: 'Bestsellers', products: [] } };
  const STORY = { id: 's', type: 'story', story: { title: 'Woven by hand', text: 'Text' } };

  it('sits after the products and before the closing story', () => {
    const { container } = setup(<HomeRoute />, { items: [KAMERA], homeSections: [GRID, STORY] });
    const headings = [...container.querySelectorAll('h2')].map((h) => h.textContent);
    expect(headings).toEqual(['Bestsellers', 'For rent', 'Woven by hand']);
  });

  it('is not an empty home when the shop only rents', () => {
    setup(<HomeRoute />, { items: [KAMERA] });
    expect(screen.getByRole('heading', { name: 'For rent' })).toBeTruthy();
    expect(screen.queryByText('The collection is being set up')).toBeNull();
  });

  it('keeps the empty home with nothing to rent', () => {
    setup(<HomeRoute />);
    expect(screen.getByText('The collection is being set up')).toBeTruthy();
  });
});
