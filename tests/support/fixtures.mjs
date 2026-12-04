// Shared builders for the unit tests. Every builder returns a fresh object, so a test can change
// its copy freely without touching another test.

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SCRIPTS = join(REPO, 'skills', 'trip-scout', 'scripts');
export const TODAY = '2026-12-03';
export const HOSTILE_TIME_LIMIT_MS = Number(process.env.HOSTILE_TIME_LIMIT_MS ?? 2000);

/** Strings an attacker (or a careless page) could put in a city name. */
export const HOSTILE_STRINGS = Object.freeze([
  'Lisboa"><script>alert(1)</script>',
  'evil.com/',
  '//evil.com/x',
  'https://evil.com/?',
  '@evil.com',
  'Lisboa#@evil.com',
  'a/../../b',
  "Rio' onmouseover='x",
  'Paris?next=https://evil.com',
  'São Paulo & <b>Lisboa</b>',
  'x\\evil.com',
  'javascript:alert(1)',
  '%2F%2Fevil.com',
  'Lisboa`${process.exit(1)}`',
]);

export function baseTrip(overrides = {}) {
  return {
    scope: 'package',
    origin: { name: 'São Paulo', iata: 'GRU', country: 'BR' },
    destination: { name: 'Lisboa', iata: 'LIS', country: 'PT' },
    depart: '2027-03-10',
    return: '2027-03-20',
    travellers: { adults: 2, children_ages: [7] },
    currency: 'BRL',
    locale: 'pt-BR',
    ...overrides,
  };
}

const SEEN = '2026-12-03T20:32:00Z';

export function offer(overrides = {}) {
  return {
    id: 'f1',
    provider: 'Example Air',
    title: 'GRU to LIS non-stop',
    details: ['Out 23:15, back 13:40'],
    price: { amount: 14980, currency: 'BRL', basis: 'total', taxes_included: true },
    status: 'verified',
    url: 'https://www.example.com/offer/1',
    seen_at: SEEN,
    ...overrides,
  };
}

export function baseReport(overrides = {}) {
  return {
    schema: 1,
    generated_at: '2026-12-03T20:40:00Z',
    timezone: 'America/Sao_Paulo',
    tier: 'A',
    trip: baseTrip(),
    picks: [{ label: 'cheapest', offer_id: 'f1', why: 'Lowest total that was read.' }],
    flights: [offer()],
    lodging: [offer({ id: 'h1', provider: 'Example Stay', title: 'Hotel Example, 4 stars', url: 'https://www.example.com/hotel/1',
      price: { amount: 11200, currency: 'BRL', basis: 'total', taxes_included: true } })],
    packages: [offer({ id: 'p1', provider: 'Example Tours', title: 'Flight + Hotel Example', url: 'https://www.example.com/pack/1',
      price: { amount: 25040, currency: 'BRL', basis: 'total', taxes_included: true } })],
    comparison: { package_offer_id: 'p1', flight_offer_id: 'f1', lodging_offer_id: 'h1', note: 'Same flights and hotel on both sides.' },
    not_recommended: [{ title: 'Ticket at half price', seller: 'unknown-seller.example', reasons: ['Pix only', 'No company number on the page'] }],
    search_links: [{
      id: 'booking', provider: 'Booking.com', category: 'lodging', kind: 'ota', prefill: 'search', prefilled: ['destination', 'dates'],
      verified: '2026-12-03', notes: [], url: 'https://www.booking.com/searchresults.en-gb.html?ss=Lisboa',
    }],
    before_you_buy: [{ text: 'Check the entry rules for your passport.', source_name: 'IATA', source_url: 'https://www.iata.org/en/services/compliance/timatic/travel-documentation/', read_at: SEEN }],
    sources: [{ name: 'Example Air results page', url: 'https://www.example.com/results', seen_at: SEEN }],
    not_verified: ['Baggage rules on the cheapest fare.'],
    ...overrides,
  };
}
