import { afterEach, describe, expect, it } from 'vitest';

import {
  askLink,
  discountLabel,
  heroSecondaryLabel,
  sectionText,
  withArrow,
  blockerNotice,
  chooseAxis,
  pillState,
  buyLabel,
  cartLineNote,
  fmtDate,
  fmtDateTime,
  listPhrase,
  orderNote,
  overlayLabel,
  pageName,
  PAY_TITLES,
  stockNote,
  terminalNote,
  validateContact,
  validatePhone,
  voucherNotes,
  WA_MESSAGE,
  windowNote,
} from './copy.js';
import { orderMessage } from '@sepetakhq/storefront-kit/lib/whatsapp';
import { setShopZone } from '@sepetakhq/storefront-kit/shared/format';

describe('availability copy', () => {
  it('names each closed state the way the card overlay does', () => {
    expect(overlayLabel({ availability: 'sold_out' })).toEqual({ title: 'SOLD OUT', detail: null });
    expect(overlayLabel({ availability: 'ended' })).toEqual({ title: 'SALE ENDED', detail: null });
    expect(overlayLabel({ availability: 'scheduled', sell_from: '2026-12-01T09:00:00Z' }).title).toBe('COMING SOON');
    expect(overlayLabel({ availability: 'available' })).toBeNull();
    expect(overlayLabel({})).toBeNull();
  });

  it('puts the opening on the disabled button and the closing under the price', () => {
    const scheduled = { availability: 'scheduled', sell_from: '2026-12-01T09:00:00Z' };
    expect(buyLabel(scheduled)).toMatch(/^Opens /);
    expect(windowNote(scheduled).tone).toBe('gold');
    expect(buyLabel({ availability: 'ended' })).toBe('Sale closed');
    expect(buyLabel({ availability: 'available' })).toBeNull();
    expect(windowNote({ sell_until: '2026-12-01T09:00:00Z' }).text).toMatch(/^Available until /);
    expect(windowNote({})).toBeNull();
  });
});

describe('stock copy', () => {
  it('never quotes a stock count on a pre-order', () => {
    expect(stockNote({ preorder: true, preorder_lead_days: 10, stock: 0 }).text).toBe(
      'Pre-order · made after payment, ready to ship in ±10 days',
    );
    expect(stockNote({ preorder: true, stock: 0 }).text).toBe('Pre-order · made after payment');
  });

  it('walks the stock ladder', () => {
    expect(stockNote({ stock: 0 }).tone).toBe('terra');
    expect(stockNote({ stock: 3 }).text).toBe('Only 3 left — don’t miss out');
    expect(stockNote({ stock: 40 }, 'Denpasar').text).toBe(
      'In stock (40 pcs) — ships from Denpasar',
    );
    expect(stockNote(null)).toBeNull();
  });

  // Stock counts grams for a kg product; "few" is under 10 kg.
  it('quotes weighed stock in its unit', () => {
    expect(stockNote({ unit: 'kg', stock: 2500 }).text).toBe('Only 2,5 kg left — don’t miss out');
    expect(stockNote({ unit: 'kg', stock: 12000 }).text).toBe('In stock (12 kg)');
    expect(cartLineNote('overstock', { unit: 'kg' }, 1500).text).toBe('Only 1,5 kg left.');
    expect(cartLineNote('overstock', {}, 3).text).toBe('Only 3 left.');
  });

  // Not counted: buyable at any number, so the number is never quoted and
  // the line never turns terra. The shipping promise still rides along.
  it('says in stock for an unlimited product, whatever the counter reads', () => {
    expect(stockNote({ unlimited_stock: true, stock: 0 })).toEqual({ text: 'In stock', tone: 'green' });
    expect(stockNote({ unlimited_stock: true, stock: 42 }).text).toBe('In stock');
    expect(stockNote({ unlimited_stock: true, stock: 0 }, 'Denpasar').text).toBe(
      'In stock — ships from Denpasar',
    );
  });

  it('gives every cart status a sentence, and a plain line none', () => {
    for (const s of ['loading', 'gone', 'error', 'scheduled', 'ended', 'soldout']) {
      expect(cartLineNote(s, {}, 0)?.text).toBeTruthy();
    }
    expect(cartLineNote('overstock', { stock: 2 }, 2).text).toBe('Only 2 left.');
    expect(cartLineNote('ok', { stock: 5 }, 5)).toBeNull();
    expect(cartLineNote('ok', { preorder: true, preorder_lead_days: 7 }, 99).text).toBe(
      'Pre-order · ±7 days after payment',
    );
  });

  it('asks for opposite actions on a scheduled and a dead line', () => {
    expect(blockerNotice(['ok', 'scheduled'])).toMatch(/come back/);
    expect(blockerNotice(['ok', 'soldout'])).toMatch(/Remove it/);
    expect(blockerNotice(['ok', 'overstock'])).toBeNull();
    expect(orderNote(0)).toBeNull();
    expect(orderNote(5)).toMatch(/±5 days/);
  });
});

describe('contact copy', () => {
  it('separates empty from malformed', () => {
    expect(validateContact('email', '')).toBe('Email is required.');
    expect(validateContact('email', 'nope')).toBe('That email address doesn’t look valid.');
    expect(validateContact('email', 'a@b.co')).toBeNull();
    expect(validateContact('whatsapp', '')).toBe('WhatsApp number is required.');
    expect(validateContact('whatsapp', '0812')).toMatch(/doesn’t look valid/);
    expect(validateContact('whatsapp', '0812 3456 789')).toBeNull();
    expect(validatePhone('')).toBe('Phone number is required.');
    expect(validatePhone('081234567890')).toBeNull();
  });

  it('lists fields the way a sentence does', () => {
    expect(listPhrase([])).toBe('');
    expect(listPhrase(['name'])).toBe('name');
    expect(listPhrase(['name', 'address', 'city'])).toBe('name, address and city');
  });
});

describe('order copy', () => {
  it('only mentions released stock when something was reserved', () => {
    expect(terminalNote({ status: 'expired', lines: [{ preorder: true }] })).not.toMatch(/stock/);
    expect(terminalNote({ status: 'expired', lines: [{ unlimited_stock: true }] })).not.toMatch(/stock/);
    expect(terminalNote({ status: 'expired', lines: [{ preorder: false }] })).toMatch(/stock has been released/);
    // One counted line is enough: something really was put back.
    expect(
      terminalNote({ status: 'expired', lines: [{ unlimited_stock: true }, { preorder: false }] }),
    ).toMatch(/stock has been released/);
    expect(terminalNote({ status: 'cancelled', lines: [] })).toBe('This order was cancelled.');
    expect(terminalNote({ status: 'processing' })).toBeNull();
  });

  it('reports a refused code and an outbid one, and stays silent otherwise', () => {
    expect(voucherNotes({})).toEqual([]);
    expect(voucherNotes({ voucher: { code: 'X', applied: false, message: 'Expired.' } })).toEqual([
      { tone: 'warn', text: 'Expired.' },
    ]);
    expect(voucherNotes({ voucher: { code: 'X', applied: true, amount: 5000, outbid: 5000 } })).toEqual([]);
    expect(voucherNotes({ voucher: { code: 'X', applied: true, amount: 5000, outbid: 9000, outbid_name: 'Payday' } })[0].text)
      .toMatch(/“Payday”.*code X/);
  });

  it('formats the clock with a colon, never a dot', () => {
    expect(fmtDateTime('2026-09-12T07:05:00Z')).toBe('12 Sept, 14:05');
    expect(fmtDateTime('garbage')).toBe('');
  });
});

describe('shop time zone', () => {
  // 16:30 UTC is 23:30 WIB, already the 13th in WITA.
  const late = '2026-09-12T16:30:00Z';
  const deviceTZ = process.env.TZ;
  afterEach(() => {
    setShopZone(undefined);
    if (deviceTZ === undefined) delete process.env.TZ;
    else process.env.TZ = deviceTZ;
  });

  it('reads a WIB shop exactly as before, with no label', () => {
    setShopZone('Asia/Jakarta');
    expect(fmtDateTime(late)).toBe('12 Sept, 23:30');
    expect(fmtDate(late)).toBe('12 Sept 2026');
  });

  it('tells a WITA shop its own day and labels the clock', () => {
    setShopZone('Asia/Makassar');
    expect(fmtDateTime(late)).toBe('13 Sept, 00:30 WITA');
    expect(fmtDate(late)).toBe('13 Sept 2026');
    expect(windowNote({ availability: 'scheduled', sell_from: '2099-01-01T01:00:00Z' }).text).toBe('Opens 1 Jan, 09:00 WITA');
  });

  it('ignores the phone’s zone', () => {
    process.env.TZ = 'America/New_York';
    expect(new Date(late).getHours()).toBe(12);
    expect(fmtDateTime(late)).toBe('12 Sept, 23:30');
    expect(fmtDate(late)).toBe('12 Sept 2026');
  });
});

describe('page names', () => {
  it('titles every route in English and leaves an unloaded product blank', () => {
    expect(pageName('/', { taglineShort: 'Bali · Hotel-grade linen' })).toBe('Bali · Hotel-grade linen');
    expect(pageName('/katalog?cat=Bedroom')).toBe('Shop');
    expect(pageName('/sewa')).toBe('For rent');
    expect(pageName('/sewa', { sections: { rentals_title: 'Rent a sarong' } })).toBe('Rent a sarong');
    expect(pageName('/produk/bath-towel')).toBe('');
    expect(pageName('/produk/bath-towel', { product: { name: 'Bath Towel' } })).toBe('Bath Towel');
    expect(pageName('/pesanan/ABC')).toBe('Order');
    expect(pageName('/nothing')).toBe('');
  });
});

describe('WhatsApp order message', () => {
  it('titles the panel and reads as one English message', () => {
    expect(PAY_TITLES.manual_whatsapp).toBe('Send your order on WhatsApp');
    const order = {
      number: 'BL-260912-0003',
      customer_name: 'Made',
      city: 'Denpasar',
      courier_code: 'jne',
      subtotal: 450000,
      shipping_cost: 25000,
      shipping_discount: 25000,
      total: 450000,
      lines: [{ qty: 1, name: 'Bed Sheet Set Plain White — Queen TC-200' }],
    };
    expect(orderMessage(order, 'https://balilinen.test/pesanan/tok', WA_MESSAGE)).toBe(
      [
        'Hi, I’d like to order #BL-260912-0003',
        '',
        '- 1× Bed Sheet Set Plain White — Queen TC-200',
        '',
        'Subtotal: Rp 450.000',
        'Shipping: Rp 25.000 (jne)',
        'Shipping discount: -Rp 25.000',
        'Total: Rp 450.000',
        '',
        'For Made, Denpasar',
        'Order details: https://balilinen.test/pesanan/tok',
      ].join('\n'),
    );
  });
});

describe('variants', () => {
  it('names the axis and the pick', () => {
    expect(chooseAxis('Size')).toBe('Choose Size');
    expect(chooseAxis('Size', '70×140 cm')).toBe('Choose Size: 70×140 cm');
  });
  it('tells a screen reader why a pill is greyed out', () => {
    expect(pillState('Sand', { exists: true, soldOut: true })).toBe('Sand (sold out)');
    expect(pillState('Sand', { exists: false, soldOut: false })).toBe('Sand (not available)');
    expect(pillState('Sand', { exists: true, soldOut: false })).toBe('Sand');
  });
  it('asks for the choice, not the deletion, when that is all that blocks', () => {
    expect(blockerNotice(['ok', 'variant_required'])).toMatch(/choose one/);
    expect(blockerNotice(['variant_required', 'soldout'])).toMatch(/Remove it/);
    expect(cartLineNote('variant_required', {}, 0).text).toMatch(/Pick one/);
  });
});

describe('merchant labels', () => {
  it('uses the merchant text, trimmed, else the template wording', () => {
    expect(sectionText({ related_heading: '  Pairs well with  ' }, 'related_heading')).toBe('Pairs well with');
    expect(sectionText({ related_heading: '   ' }, 'related_heading')).toBe('You may also like');
    expect(sectionText(undefined, 'countdown_label')).toBe('Ends in');
    expect(sectionText({}, 'footer_payment_heading')).toBe('Payment methods');
  });

  it('adds the arrow once', () => {
    expect(withArrow('Browse all')).toBe('Browse all →');
    expect(withArrow('See everything →')).toBe('See everything →');
  });

  it('labels the hero button: own text, else the nav, else the template', () => {
    const nav = [{ path: '/tentang', label: 'About us' }];
    expect(heroSecondaryLabel({ hero_secondary_cta: 'Meet the makers' }, nav)).toBe('Meet the makers');
    expect(heroSecondaryLabel({}, nav)).toBe('About us');
    expect(heroSecondaryLabel({}, [])).toBe('Our story');
  });

  it('names the shop and story tabs the way the nav does', () => {
    const nav = [{ path: '/katalog', label: 'Collection' }, { path: '/tentang', label: 'About us' }];
    expect(pageName('/katalog', { nav })).toBe('Collection');
    expect(pageName('/tentang', { nav })).toBe('About us');
    expect(pageName('/tentang')).toBe('Our story');
  });

  it('prefixes the origin with the merchant label and promises no dispatch time', () => {
    expect(stockNote({ stock: 40 }, 'Denpasar', { origin_prefix: 'dispatched from' }).text).toBe('In stock (40 pcs) — dispatched from Denpasar');
  });

  it('prefers the campaign headline over the discount', () => {
    const f = (n) => `Rp ${n}`;
    expect(discountLabel({ headline: '  Up to half off ', discount_type: 'percentage', discount_value: 50 }, f)).toBe('Up to half off');
    expect(discountLabel({ discount_type: 'percentage', discount_value: 50 }, f)).toBe('−50%');
    expect(discountLabel({ discount_type: 'fixed', discount_value: 5000 }, f)).toBe('−Rp 5000');
  });
});

describe('askLink', () => {
  it('sets the question through URL, keeping an existing query', () => {
    const u = new URL(askLink('https://api.whatsapp.com/send?phone=6281', {}, 'Bath Towel'));
    expect(u.searchParams.get('phone')).toBe('6281');
    expect(u.searchParams.get('text')).toBe('Hi! I have a question about "Bath Towel".');
  });

  it("uses the merchant's message", () => {
    const u = new URL(askLink('https://wa.me/6281', { product_ask_message: 'Is {product} in stock?' }, 'Sheet'));
    expect(u.searchParams.get('text')).toBe('Is Sheet in stock?');
  });

  it('gives no link for a missing or non-http URL', () => {
    expect(askLink('', {}, 'x')).toBe('');
    expect(askLink(undefined, {}, 'x')).toBe('');
    expect(askLink('javascript:alert(1)', {}, 'x')).toBe('');
  });
});
