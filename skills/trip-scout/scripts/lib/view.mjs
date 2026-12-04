// Turns a validated report into plain display strings shared by the Markdown and HTML renderers.
// Nothing here escapes anything: each renderer escapes for its own format.

import { formatDate, formatDateRange, formatDateTime, formatMoney, labelsFor, plural } from './i18n.mjs';
import { cabinName } from './link-notes.mjs';

const SECTION_ORDER = Object.freeze(['flights', 'lodging', 'packages']);

function travellersText(trip, t) {
  const parts = [plural(trip.adults, t.adult)];
  if (trip.childAges.length) parts.push(`${plural(trip.childAges.length, t.child)} (${t.childAges}: ${trip.childAges.join(', ')})`);
  if (trip.hasLodging) parts.push(plural(trip.rooms, t.room));
  return parts.join(', ');
}

/** One compact line with what was searched for: cabin, stops and bags for flights, and how fixed the dates are. */
function preferencesText(trip, t) {
  const stops = trip.maxStops === null ? t.stopsAny : (trip.maxStops === 0 ? t.stopsNone : `${t.stopsUpTo} ${plural(trip.maxStops, t.stop)}`);
  const flights = trip.hasFlights ? [cabinName(trip.locale, trip.cabin), stops, trip.checkedBags ? plural(trip.checkedBags, t.bag) : t.bagsNone] : [];
  return [...flights, trip.flexDays ? `${t.datesFlex} ${plural(trip.flexDays, t.day)}` : t.datesExact].join(' · ');
}

function priceText(price, t, locale) {
  if (!price) return null;
  return {
    amount: formatMoney(price.amount, price.currency, locale),
    detail: `${t.basis[price.basis]}, ${t.taxes[String(price.taxes_included)]}`,
  };
}

function offerView(offer, report, t, locale) {
  return {
    id: offer.id,
    title: offer.title,
    provider: offer.provider,
    details: offer.details ?? [],
    notes: offer.notes ?? '',
    price: priceText(offer.price, t, locale),
    status: offer.status,
    statusLabel: t.statuses[offer.status],
    quotedBy: offer.status === 'quoted' ? `${t.quotedBy}: ${offer.quoted_by}` : '',
    seenAt: offer.seen_at ? formatDateTime(offer.seen_at, locale, report.timezone) : '',
    url: offer.url,
  };
}

function comparisonView(report, offersById, t, locale) {
  const c = report.comparison;
  if (!c) return null;
  // The validator has already checked that the three prices are verified totals in one currency.
  const [pack, flight, stay] = [offersById.get(c.package_offer_id), offersById.get(c.flight_offer_id), offersById.get(c.lodging_offer_id)];
  const currency = pack.price.currency;
  const separate = flight.price.amount + stay.price.amount;
  const money = (amount) => formatMoney(amount, currency, locale);
  return {
    note: c.note ?? '',
    rows: [
      { label: t.packageTotal, what: pack.title, amount: money(pack.price.amount) },
      { label: t.separateTotal, what: `${flight.title} + ${stay.title}`, amount: money(separate) },
      { label: t.difference, what: '', amount: money(Math.abs(pack.price.amount - separate)) },
    ],
  };
}

function searchLinkView(item, t, locale) {
  const names = (item.prefilled ?? []).map((name) => t.prefilledNames[name] ?? name);
  return {
    provider: item.provider,
    category: item.category,
    url: item.url,
    prefilled: names.length ? names.join(', ') : t.prefillNone,
    checked: item.verified ? `${t.templateChecked} ${formatDate(item.verified, locale)}` : '',
    notes: item.notes ?? [],
  };
}

/**
 * Build the view model for a validated report.
 * @param {object} report report.json as validated by lib/report.mjs
 * @param {object} trip normalised trip
 */
export function buildView(report, trip) {
  const locale = trip.locale;
  const t = labelsFor(locale);
  const offersById = new Map(SECTION_ORDER.flatMap((s) => report[s] ?? []).map((offer) => [offer.id, offer]));
  const sections = SECTION_ORDER
    .filter((name) => (report[name] ?? []).length || sectionExpected(name, trip))
    .map((name) => ({ id: name, title: t[name], offers: (report[name] ?? []).map((offer) => offerView(offer, report, t, locale)) }));
  const categoryTitle = { flights: t.flights, lodging: t.lodging, package: t.packages };
  const linkGroups = ['flights', 'lodging', 'package']
    .map((category) => ({ title: categoryTitle[category], links: (report.search_links ?? []).filter((l) => l.category === category).map((l) => searchLinkView(l, t, locale)) }))
    .filter((group) => group.links.length);
  return {
    t, locale, sample: Boolean(report.sample),
    title: trip.origin && trip.hasFlights ? `${trip.origin.name} → ${trip.destination.name}` : trip.destination.name,
    codes: trip.hasFlights ? `${trip.origin.iata} – ${trip.destination.iata}` : '',
    facts: [
      [t.dates, trip.return ? formatDateRange(trip.depart, trip.return, locale) : `${formatDate(trip.depart, locale)} (${t.oneWay})`],
      [t.travellers, travellersText(trip, t)],
      [t.scope, t.scopes[trip.scope]],
      ...(trip.budget ? [[t.budget, `${formatMoney(trip.budget.amount, trip.currency, locale)} (${t.basis[trip.budget.per === 'person' ? 'per_person' : 'total']})`]] : []),
      [t.snapshot, formatDateTime(report.generated_at, locale, report.timezone)],
    ],
    tier: { code: report.tier, text: t.tiers[report.tier], note: report.tier_note ?? '' },
    preferences: preferencesText(trip, t),
    assumptions: trip.assumptions,
    picks: (report.picks ?? []).map((pick) => ({ label: t.pickLabels[pick.label], why: pick.why, offer: offerView(offersById.get(pick.offer_id), report, t, locale) })),
    sections,
    comparison: comparisonView(report, offersById, t, locale),
    notRecommended: (report.not_recommended ?? []).map((item) => ({ ...item, reasons: item.reasons ?? [] })),
    linkGroups,
    beforeYouBuy: (report.before_you_buy ?? []).map((item) => ({ ...item, readAt: item.read_at ? formatDateTime(item.read_at, locale, report.timezone) : '' })),
    sources: (report.sources ?? []).map((item) => ({ ...item, seenAt: formatDateTime(item.seen_at, locale, report.timezone) })),
    notVerified: report.not_verified ?? [],
  };
}

function sectionExpected(name, trip) {
  if (name === 'flights') return trip.hasFlights;
  if (name === 'lodging') return trip.hasLodging;
  return trip.scope === 'package';
}
