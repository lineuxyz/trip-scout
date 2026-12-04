// Validation of report.json, the single source of truth for the Markdown, HTML and PDF outputs.
// The schema is documented in references/schemas.md. The rules here are the honesty rules of the
// skill written as code: an offer with a price must say where and when it was seen, and an offer
// nobody could verify must not carry a price at all.

import { assertAllowedUrl } from './providers.mjs';
import { parseIsoDate, validateTrip } from './trip.mjs';

export const STATUSES = Object.freeze(['verified', 'quoted', 'unverified']);
export const TIERS = Object.freeze(['A', 'B', 'C', 'D']);
export const PRICE_BASES = Object.freeze(['total', 'per_person', 'per_night']);
export const PICK_LABELS = Object.freeze(['cheapest', 'fastest', 'best_value', 'most_flexible', 'best_located']);
const SECTIONS = Object.freeze(['flights', 'lodging', 'packages']);

const MAX_OFFERS_PER_SECTION = 40;
const MAX_LIST = 60;
const MAX_SHORT = 200;
const MAX_LONG = 600;
const MAX_URL = 2000;

const TOP_KEYS = ['schema', 'generated_at', 'timezone', 'sample', 'tier', 'tier_note', 'trip', 'picks', ...SECTIONS,
  'comparison', 'not_recommended', 'search_links', 'before_you_buy', 'sources', 'not_verified'];
const OFFER_KEYS = ['id', 'provider', 'title', 'details', 'price', 'status', 'url', 'seen_at', 'quoted_by', 'notes'];
const PRICE_KEYS = ['amount', 'currency', 'basis', 'taxes_included'];
const PICK_KEYS = ['label', 'offer_id', 'why'];
const COMPARISON_KEYS = ['package_offer_id', 'flight_offer_id', 'lodging_offer_id', 'note'];
const REJECT_KEYS = ['title', 'seller', 'url', 'price_claimed', 'reasons'];
const LINK_KEYS = ['id', 'provider', 'category', 'kind', 'url', 'prefill', 'prefilled', 'verified', 'notes'];
const ADVICE_KEYS = ['text', 'source_name', 'source_url', 'read_at'];
const SOURCE_KEYS = ['name', 'url', 'seen_at', 'note'];

export class ReportError extends Error {
  constructor(problems) {
    super(`invalid report: ${problems.join('; ')}`);
    this.name = 'ReportError';
    this.problems = problems;
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const isTimestamp = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) && !Number.isNaN(Date.parse(value));

// A currency amount in running text: a symbol or an ISO code next to digits, in either order,
// or digits followed by a currency word. Codes are matched in capitals only ("PEN 5", not "pen 5").
const CURRENCY_CODES = 'BRL|USD|EUR|GBP|ARS|MXN|CLP|COP|PEN|UYU|PYG|BOB|CAD|AUD|NZD|CHF|JPY|CNY|INR|ZAR|SEK|NOK|DKK|PLN|TRY|AED|ILS|KRW|THB';
const CURRENCY_SYMBOLS = '[A-Z]{0,3}\\$|€|£|¥|₹';
// A code counts when no letter touches it, so "BRL900" is caught and "COPA" is not.
const CURRENCY_CODE = `(?<![A-Za-z])(?:${CURRENCY_CODES})(?![A-Za-z])`;
// No "pounds" or "libras": next to a number they are usually a baggage weight. No "real": "2 real options".
const CURRENCY_WORDS = '(?:US\\s)?(?:reais|reales|euros?|d[oó]lar(?:es)?|dollars?|pesos?)';
const MULTIPLIER = '(?:\\s?(?:mil|k|thousand)\\b)?';
const NUMBER_WORDS = 'cem|cien|mil|duzentos|doscientos|quinhentos|quinientos|hundred|thousand|milh[aã]o|milh[oõ]es|mill[oó]n|millones|million';
const MONEY_PATTERNS = Object.freeze([
  new RegExp(`(?:${CURRENCY_SYMBOLS}|${CURRENCY_CODE})\\s?\\d`),
  new RegExp(`\\d[\\d.,]*${MULTIPLIER}\\s?(?:${CURRENCY_SYMBOLS}|${CURRENCY_CODE})`),
  new RegExp(`\\d[\\d.,]*${MULTIPLIER}\\s?${CURRENCY_WORDS}(?![\\p{L}])`, 'iu'),
  new RegExp(`(?<![\\p{L}])(?:${NUMBER_WORDS})\\s(?:de\\s)?${CURRENCY_WORDS}(?![\\p{L}])`, 'iu'),
]);

/** The first currency amount found in a text, or null. */
export function findMoney(text) {
  if (typeof text !== 'string') return null;
  for (const pattern of MONEY_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}

const isTimeZone = (value) => {
  if (!isText(value, 60)) return false;
  try { new Intl.DateTimeFormat('en-GB', { timeZone: value }); return true; } catch { return false; }
};

/** True for an absolute https URL with a host, no credentials and no characters that could leave an attribute. */
export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > MAX_URL || /["'<>\s\\`]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

function makeChecker(problems) {
  return {
    keys(object, allowed, where) {
      for (const key of Object.keys(object)) if (!allowed.includes(key)) problems.push(`unknown field "${where}.${key}"`);
    },
    text(value, where, { max = MAX_SHORT, optional = false } = {}) {
      if (value === undefined && optional) return;
      if (!isText(value, max)) problems.push(`${where} must be a non-empty string of at most ${max} characters`);
    },
    url(value, where) { if (!isSafeHttpsUrl(value)) problems.push(`${where} must be an absolute https URL`); },
    time(value, where) { if (!isTimestamp(value)) problems.push(`${where} must be an ISO timestamp with a time zone, e.g. 2026-12-03T14:05:00Z`); },
    list(value, where, max = MAX_LIST) {
      if (value === undefined) return [];
      if (!Array.isArray(value) || value.length > max) { problems.push(`${where} must be a list of at most ${max} items`); return []; }
      return value;
    },
    fail(message) { problems.push(message); },
  };
}

function checkPrice(price, where, check) {
  if (!isObject(price)) { check.fail(`${where} must be an object or null`); return; }
  check.keys(price, PRICE_KEYS, where);
  if (typeof price.amount !== 'number' || !Number.isFinite(price.amount) || price.amount <= 0) check.fail(`${where}.amount must be a positive number`);
  if (!/^[A-Z]{3}$/.test(String(price.currency ?? ''))) check.fail(`${where}.currency must be a three-letter ISO code`);
  if (!PRICE_BASES.includes(price.basis)) check.fail(`${where}.basis must be one of ${PRICE_BASES.join(', ')}`);
  if (![true, false, null].includes(price.taxes_included)) check.fail(`${where}.taxes_included must be true, false or null (not stated)`);
}

function checkOffer(offer, where, check) {
  if (!isObject(offer)) { check.fail(`${where} must be an object`); return; }
  check.keys(offer, OFFER_KEYS, where);
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(String(offer.id ?? ''))) check.fail(`${where}.id must be a short lowercase id such as "f1"`);
  check.text(offer.provider, `${where}.provider`);
  check.text(offer.title, `${where}.title`);
  check.list(offer.details, `${where}.details`, 8).forEach((line, i) => check.text(line, `${where}.details[${i}]`));
  check.text(offer.notes, `${where}.notes`, { max: MAX_LONG, optional: true });
  check.url(offer.url, `${where}.url`);
  if (!STATUSES.includes(offer.status)) { check.fail(`${where}.status must be one of ${STATUSES.join(', ')}`); return; }
  if (offer.status === 'unverified') {
    if (offer.price !== null && offer.price !== undefined) check.fail(`${where} is unverified, so price must be null: never show a price nobody read`);
    checkNoMoneyInText(offer, where, check);
    return;
  }
  checkPrice(offer.price, `${where}.price`, check);
  check.time(offer.seen_at, `${where}.seen_at`);
  if (offer.status === 'quoted') check.text(offer.quoted_by, `${where}.quoted_by`);
}

/** An unverified row has no price field, so its text must not smuggle an amount in either. */
function checkNoMoneyInText(offer, where, check) {
  const fields = [
    [`${where}.title`, offer.title],
    ...(Array.isArray(offer.details) ? offer.details.map((line, i) => [`${where}.details[${i}]`, line]) : []),
    [`${where}.notes`, offer.notes],
  ];
  for (const [name, text] of fields) {
    const amount = findMoney(text);
    if (amount) check.fail(`${name} mentions a currency amount ("${amount}") but the offer is unverified: never show a price nobody read`);
  }
}

function checkPicks(report, offersById, check) {
  check.list(report.picks, 'picks', 6).forEach((pick, i) => {
    const where = `picks[${i}]`;
    if (!isObject(pick)) { check.fail(`${where} must be an object`); return; }
    check.keys(pick, PICK_KEYS, where);
    if (!PICK_LABELS.includes(pick.label)) check.fail(`${where}.label must be one of ${PICK_LABELS.join(', ')}`);
    check.text(pick.why, `${where}.why`, { max: MAX_LONG });
    const offer = offersById.get(pick.offer_id);
    if (!offer) check.fail(`${where}.offer_id "${pick.offer_id}" matches no offer`);
    else if (offer.status === 'unverified') check.fail(`${where} points to an unverified offer: a pick needs a price that was read`);
  });
}

function checkComparison(comparison, offersById, check) {
  if (comparison === undefined || comparison === null) return;
  if (!isObject(comparison)) { check.fail('comparison must be an object or null'); return; }
  check.keys(comparison, COMPARISON_KEYS, 'comparison');
  check.text(comparison.note, 'comparison.note', { max: MAX_LONG, optional: true });
  const offers = ['package_offer_id', 'flight_offer_id', 'lodging_offer_id'].map((key) => [key, offersById.get(comparison[key])]);
  for (const [key, offer] of offers) {
    if (!offer) { check.fail(`comparison.${key} matches no offer`); continue; }
    if (offer.status !== 'verified') check.fail(`comparison.${key} must point to a verified offer`);
    else if (offer.price?.basis !== 'total') check.fail(`comparison.${key} must have a total price, not ${offer.price?.basis}`);
  }
  const currencies = new Set(offers.map(([, offer]) => offer?.price?.currency).filter(Boolean));
  if (currencies.size > 1) check.fail(`comparison needs the same currency on all three prices, got ${[...currencies].join(', ')}: amounts in different currencies cannot be added`);
}

function checkNotRecommended(report, check) {
  check.list(report.not_recommended, 'not_recommended', 20).forEach((item, i) => {
    const where = `not_recommended[${i}]`;
    if (!isObject(item)) { check.fail(`${where} must be an object`); return; }
    check.keys(item, REJECT_KEYS, where);
    check.text(item.title, `${where}.title`);
    check.text(item.seller, `${where}.seller`);
    check.text(item.price_claimed, `${where}.price_claimed`, { optional: true });
    if (item.url !== undefined) check.url(item.url, `${where}.url`);
    const reasons = check.list(item.reasons, `${where}.reasons`, 8);
    if (!reasons.length) check.fail(`${where}.reasons needs at least one reason`);
    reasons.forEach((reason, j) => check.text(reason, `${where}.reasons[${j}]`, { max: MAX_LONG }));
  });
}

const onAllowlist = (url) => { try { assertAllowedUrl(url); return true; } catch { return false; } };

function checkSearchLinks(report, check) {
  check.list(report.search_links, 'search_links').forEach((item, i) => {
    const where = `search_links[${i}]`;
    if (!isObject(item)) { check.fail(`${where} must be an object`); return; }
    check.keys(item, LINK_KEYS, where);
    check.text(item.provider, `${where}.provider`);
    check.url(item.url, `${where}.url`);
    if (isSafeHttpsUrl(item.url) && !onAllowlist(item.url)) check.fail(`${where}.url is not on the provider allowlist: search links come from build-links.mjs only`);
    if (!['flights', 'lodging', 'package'].includes(item.category)) check.fail(`${where}.category must be flights, lodging or package`);
    if (item.verified !== undefined && item.verified !== null && parseIsoDate(item.verified) === null) check.fail(`${where}.verified must be a date in YYYY-MM-DD form or null`);
    check.list(item.prefilled, `${where}.prefilled`, 10).forEach((name, j) => check.text(name, `${where}.prefilled[${j}]`));
    check.list(item.notes, `${where}.notes`, 6).forEach((note, j) => check.text(note, `${where}.notes[${j}]`, { max: MAX_LONG }));
  });
}

function checkAdviceAndSources(report, check) {
  check.list(report.before_you_buy, 'before_you_buy', 12).forEach((item, i) => {
    const where = `before_you_buy[${i}]`;
    if (!isObject(item)) { check.fail(`${where} must be an object`); return; }
    check.keys(item, ADVICE_KEYS, where);
    check.text(item.text, `${where}.text`, { max: MAX_LONG });
    check.text(item.source_name, `${where}.source_name`);
    check.url(item.source_url, `${where}.source_url`);
    if (item.read_at !== undefined && item.read_at !== null) check.time(item.read_at, `${where}.read_at`);
  });
  check.list(report.sources, 'sources').forEach((item, i) => {
    const where = `sources[${i}]`;
    if (!isObject(item)) { check.fail(`${where} must be an object`); return; }
    check.keys(item, SOURCE_KEYS, where);
    check.text(item.name, `${where}.name`);
    check.url(item.url, `${where}.url`);
    check.time(item.seen_at, `${where}.seen_at`);
    check.text(item.note, `${where}.note`, { max: MAX_LONG, optional: true });
  });
  check.list(report.not_verified, 'not_verified', 20).forEach((line, i) => check.text(line, `not_verified[${i}]`, { max: MAX_LONG }));
}

function collectOffers(report, check) {
  const offersById = new Map();
  for (const section of SECTIONS) {
    check.list(report[section], section, MAX_OFFERS_PER_SECTION).forEach((offer, i) => {
      checkOffer(offer, `${section}[${i}]`, check);
      if (!isObject(offer)) return;
      if (offersById.has(offer.id)) check.fail(`duplicate offer id "${offer.id}"`);
      offersById.set(offer.id, offer);
    });
  }
  return offersById;
}

/**
 * Validate a parsed report.json. Returns { report, trip } where trip is the normalised trip.
 * @throws {ReportError} listing every problem found
 */
export function validateReport(raw) {
  if (!isObject(raw)) throw new ReportError(['report must be a JSON object']);
  const problems = [];
  const check = makeChecker(problems);
  check.keys(raw, TOP_KEYS, 'report');
  if (raw.schema !== 1) check.fail('schema must be 1');
  check.time(raw.generated_at, 'generated_at');
  if (raw.timezone !== undefined && !isTimeZone(raw.timezone)) check.fail('timezone must be an IANA zone name this system knows, such as America/Sao_Paulo or UTC');
  if (raw.sample !== undefined && typeof raw.sample !== 'boolean') check.fail('sample must be true or false');
  if (!TIERS.includes(raw.tier)) check.fail(`tier must be one of ${TIERS.join(', ')}`);
  check.text(raw.tier_note, 'tier_note', { max: MAX_LONG, optional: true });
  let trip = null;
  try {
    // Dates are checked against the day the report was made, so an old report still renders.
    trip = validateTrip(raw.trip, { today: isTimestamp(raw.generated_at) ? new Date(raw.generated_at).toISOString().slice(0, 10) : undefined });
  } catch (error) {
    problems.push(...(error.problems ?? [error.message]).map((message) => `trip: ${message}`));
  }
  const offersById = collectOffers(raw, check);
  checkPicks(raw, offersById, check);
  checkComparison(raw.comparison, offersById, check);
  checkNotRecommended(raw, check);
  checkSearchLinks(raw, check);
  checkAdviceAndSources(raw, check);
  if (raw.tier === 'D' && [...offersById.values()].some((offer) => offer.status !== 'unverified')) {
    check.fail('tier D means no price was read, yet an offer has a price: use tier A, B or C');
  }
  if (problems.length) throw new ReportError(problems);
  return { report: raw, trip };
}

/** A filesystem-safe name for the output files: destination, depart date. */
export function reportSlug(trip) {
  const base = trip.destination.name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${base || 'trip'}-${trip.depart}`.slice(0, 60);
}
