// report.json validation. The schema carries the honesty rules: no price without a reading,
// no pick or comparison built on something nobody saw.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ReportError, findMoney, isSafeHttpsUrl, reportSlug, validateReport } from '../skills/trip-scout/scripts/lib/report.mjs';
import { baseReport, baseTrip, offer, REPO } from './support/fixtures.mjs';

function problemsOf(report) {
  try {
    validateReport(report);
  } catch (error) {
    assert.ok(error instanceof ReportError, `expected a ReportError, got ${error}`);
    return error.problems;
  }
  return [];
}

const rejects = (report, pattern) => {
  const problems = problemsOf(report);
  assert.ok(problems.some((problem) => pattern.test(problem)), `expected ${pattern} in ${JSON.stringify(problems)}`);
};

test('accepts a complete report', () => {
  const { report, trip } = validateReport(baseReport());

  assert.equal(report.schema, 1);
  assert.equal(trip.destination.name, 'Lisboa');
});

test('the shipped sample report is valid', () => {
  const sample = JSON.parse(readFileSync(join(REPO, 'docs', 'sample', 'report.json'), 'utf8'));

  assert.deepEqual(problemsOf(sample), []);
  assert.equal(sample.sample, true);
});

test('an unverified offer cannot carry a price', () => {
  rejects(baseReport({ flights: [offer({ status: 'unverified' })], picks: [], comparison: null }), /unverified, so price must be null/);
});

test('an unverified offer with no price is fine and needs no reading time', () => {
  const report = baseReport({ flights: [offer({ status: 'unverified', price: null, seen_at: undefined })], picks: [], comparison: null });

  assert.deepEqual(problemsOf(report), []);
});

test('a verified or quoted offer needs a price and the time it was seen', () => {
  rejects(baseReport({ flights: [offer({ price: null })] }), /flights\[0\]/);
  rejects(baseReport({ flights: [offer({ seen_at: undefined })] }), /seen_at/);
  rejects(baseReport({ flights: [offer({ seen_at: 'yesterday' })] }), /ISO timestamp/);
  rejects(baseReport({ flights: [offer({ status: 'quoted' })] }), /quoted_by/);
});

test('a price needs amount, currency, basis and a tax statement', () => {
  const withPrice = (price) => baseReport({ flights: [offer({ price })] });

  rejects(withPrice({ amount: -10, currency: 'BRL', basis: 'total', taxes_included: true }), /amount must be a positive number/);
  rejects(withPrice({ amount: 0, currency: 'BRL', basis: 'total', taxes_included: true }), /amount must be a positive number/);
  rejects(withPrice({ amount: '1.200', currency: 'BRL', basis: 'total', taxes_included: true }), /amount must be a positive number/);
  rejects(withPrice({ amount: 10, currency: 'R$', basis: 'total', taxes_included: true }), /currency/);
  rejects(withPrice({ amount: 10, currency: 'BRL', basis: 'each', taxes_included: true }), /basis/);
  rejects(withPrice({ amount: 10, currency: 'BRL', basis: 'total' }), /taxes_included/);
  assert.deepEqual(problemsOf(withPrice({ amount: 10, currency: 'BRL', basis: 'total', taxes_included: null })), []);
});

test('a pick must point to an offer whose price was read', () => {
  rejects(baseReport({ picks: [{ label: 'cheapest', offer_id: 'nope', why: 'x' }] }), /matches no offer/);
  rejects(baseReport({ picks: [{ label: 'nicest', offer_id: 'f1', why: 'x' }] }), /label must be one of/);
  const unverified = baseReport({
    flights: [offer(), offer({ id: 'f2', status: 'unverified', price: null })],
    picks: [{ label: 'cheapest', offer_id: 'f2', why: 'x' }],
  });
  rejects(unverified, /points to an unverified offer/);
});

test('package versus separate needs three verified total prices', () => {
  const quoted = baseReport({ lodging: [offer({ id: 'h1', status: 'quoted', quoted_by: 'A blog' })] });
  rejects(quoted, /comparison\.lodging_offer_id must point to a verified offer/);
  const perNight = baseReport({ lodging: [offer({ id: 'h1', price: { amount: 900, currency: 'BRL', basis: 'per_night', taxes_included: false } })] });
  rejects(perNight, /must have a total price/);
  rejects(baseReport({ comparison: { package_offer_id: 'p9', flight_offer_id: 'f1', lodging_offer_id: 'h1' } }), /matches no offer/);
});

test('tier D means nothing was read, so no offer may have a price', () => {
  rejects(baseReport({ tier: 'D' }), /tier D means no price was read/);
  const honest = baseReport({
    tier: 'D', picks: [], comparison: null, lodging: [], packages: [],
    flights: [offer({ status: 'unverified', price: null })],
  });
  assert.deepEqual(problemsOf(honest), []);
});

test('rejects unknown fields, duplicate ids and a wrong schema number', () => {
  rejects(baseReport({ booking_reference: 'ABC123' }), /unknown field "report\.booking_reference"/);
  rejects(baseReport({ flights: [offer({ card_number: '4111' })] }), /unknown field/);
  rejects(baseReport({ lodging: [offer({ id: 'f1' })] }), /duplicate offer id "f1"/);
  rejects(baseReport({ schema: 2 }), /schema must be 1/);
  rejects(baseReport({ tier: 'E' }), /tier must be one of/);
});

test('every link must be https and attribute-safe', () => {
  for (const url of ['http://www.example.com/', 'javascript:alert(1)', 'https://example.com/"onclick="x', 'data:text/html,x', '/relative', 'https://user:pw@example.com/']) {
    rejects(baseReport({ flights: [offer({ url })] }), /must be an absolute https URL/);
  }
  rejects(baseReport({ sources: [{ name: 'x', url: 'ftp://example.com/', seen_at: '2026-12-03T20:00:00Z' }] }), /sources\[0\]\.url/);
  rejects(baseReport({ before_you_buy: [{ text: 'x', source_name: 'y', source_url: 'http://example.com' }] }), /source_url/);
});

test('a search link must be on the provider allowlist', () => {
  const link = (url) => ({ ...baseReport().search_links[0], url });

  rejects(baseReport({ search_links: [link('https://www.booking.com.evil.example/search')] }), /not on the provider allowlist/);
  rejects(baseReport({ search_links: [link('https://evil.example/')] }), /not on the provider allowlist/);
  assert.deepEqual(problemsOf(baseReport({ search_links: [link('https://www.booking.com/searchresults.html?ss=Porto')] })), []);
});

test('a not-recommended entry needs at least one reason', () => {
  rejects(baseReport({ not_recommended: [{ title: 'x', seller: 'y', reasons: [] }] }), /needs at least one reason/);
});

test('the trip inside the report is validated against the day the report was made', () => {
  rejects(baseReport({ trip: baseTrip({ depart: '2026-11-01', return: '2026-11-05' }) }), /trip: depart 2026-11-01 is in the past/);
  rejects(baseReport({ trip: baseTrip({ travellers: { adults: 0 } }) }), /trip: travellers\.adults/);
});

test('rejects values that are not a report object', () => {
  for (const value of [null, [], 'report', 7]) assert.throws(() => validateReport(value), ReportError);
});

test('isSafeHttpsUrl', () => {
  assert.equal(isSafeHttpsUrl('https://www.example.com/a?b=c'), true);
  for (const bad of ['https://localhost/', 'https://example.com/ a', "https://example.com/'", 'HTTPS//x', '', null, 42, `https://example.com/${'a'.repeat(5000)}`]) {
    assert.equal(isSafeHttpsUrl(bad), false, String(bad).slice(0, 40));
  }
});

test('reportSlug is a safe file name', () => {
  const slugOf = (name) => reportSlug({ destination: { name }, depart: '2027-03-10' });

  assert.equal(slugOf('São Paulo'), 'sao-paulo-2027-03-10');
  assert.equal(slugOf('../../etc/passwd'), 'etc-passwd-2027-03-10');
  assert.equal(slugOf('東京'), 'trip-2027-03-10');
  assert.match(slugOf('x'.repeat(200)), /^[a-z0-9-]{1,60}$/);
});

test('findMoney catches amounts written with multipliers, glued codes and trailing symbols', () => {
  const amounts = ['3 mil reais', 'uns mil reais', '3200 reales', '900 US dollars', 'BRL900', '3 200 R$', '1.5k reais',
    '2 thousand dollars', '3k USD', 'cem euros', 'cien dólares', 'two hundred dollars'];

  for (const text of amounts) assert.notEqual(findMoney(text), null, text);
});

test('findMoney leaves years, counts, flight numbers and times alone', () => {
  const plain = ['março de 2027', 'Hotel 3 estrelas', '10 noites', 'voo LA8084', 'saída 18:30', '2 adultos', 'mil pessoas',
    '23 kg por adulto', 'gate B12', '2 real options', 'COPA flight 208', 'route 66 USA'];

  for (const text of plain) assert.equal(findMoney(text), null, text);
});

test('an unverified offer cannot carry a currency amount in its text either', () => {
  const unverified = (fields) => baseReport({ picks: [], comparison: null, flights: [offer({ status: 'unverified', price: null, seen_at: undefined, ...fields })] });

  rejects(unverified({ title: 'GRU–LIS por cerca de R$ 3.200' }), /flights\[0\]\.title .*unverified/);
  rejects(unverified({ details: ['Direct', 'from US$ 640 return'] }), /flights\[0\]\.details\[1\]/);
  rejects(unverified({ notes: 'Usually 590 EUR in March' }), /flights\[0\]\.notes/);
  for (const text of ['about 3200 reais', '€540', '£ 410', 'ARS 950.000', '1.200 MXN', '$ 700', '700 dólares', '640 euros']) {
    rejects(unverified({ title: text }), /flights\[0\]\.title/);
  }
  for (const text of ['Search on Google Flights', 'GRU to LIS, 10 to 20 March 2027, 3 travellers', 'Hotel 4 estrelas, 10 noites']) {
    assert.deepEqual(problemsOf(unverified({ title: text })), [], text);
  }
  assert.deepEqual(problemsOf(baseReport({ flights: [offer({ notes: 'Bag fee R$ 300 each way, read on the page' })] })), []);
});

test('the date a link template was checked must be a date or null', () => {
  const link = (verified) => ({ ...baseReport().search_links[0], verified });

  rejects(baseReport({ search_links: [link('soon')] }), /search_links\[0\]\.verified/);
  rejects(baseReport({ search_links: [link('2026-13-40')] }), /search_links\[0\]\.verified/);
  rejects(baseReport({ search_links: [link(true)] }), /search_links\[0\]\.verified/);
  assert.deepEqual(problemsOf(baseReport({ search_links: [link(null)] })), []);
});

test('a search link on a redirect path of an allowlisted host is refused', () => {
  const link = { ...baseReport().search_links[0], url: 'https://www.google.com/url?q=https://evil.example/' };

  rejects(baseReport({ search_links: [link] }), /not on the provider allowlist/);
});

test('package versus separate needs one currency on all three prices', () => {
  const euros = offer({ id: 'h1', price: { amount: 2100, currency: 'EUR', basis: 'total', taxes_included: true } });

  rejects(baseReport({ lodging: [euros] }), /comparison .*same currency/);
});

test('the time zone must be one the runtime knows', () => {
  rejects(baseReport({ timezone: 'Not/AZone' }), /timezone/);
  rejects(baseReport({ timezone: 'Sao Paulo time' }), /timezone/);
  assert.deepEqual(problemsOf(baseReport({ timezone: 'UTC' })), []);
  assert.deepEqual(problemsOf(baseReport({ timezone: undefined })), []);
});
