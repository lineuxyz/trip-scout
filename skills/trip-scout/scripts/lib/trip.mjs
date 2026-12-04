// Validation and normalisation of trip.json, the search request every other script reads.
// The schema is documented in references/schemas.md. Unknown fields are rejected on purpose:
// a typo such as "retrun" must fail loudly instead of silently producing a one-way search.

export const SCOPES = Object.freeze(['flights', 'lodging', 'flights+lodging', 'package']);
export const LOCALES = Object.freeze(['pt-BR', 'en', 'es']);
export const CABINS = Object.freeze(['economy', 'premium_economy', 'business', 'first']);
export const LODGING_TYPES = Object.freeze(['any', 'hotel', 'apartment']);

const MAX_TRAVELLERS = 9;
const MAX_CHILD_AGE = 17;
const INFANT_MAX_AGE = 1;
const MAX_ROOMS = 8;
const MAX_FLEX_DAYS = 7;
const MAX_DAYS_AHEAD = 730;
const MAX_NAME_LENGTH = 80;
const MAX_ASSUMPTIONS = 20;
const MAX_TEXT_LENGTH = 300;
const MS_PER_DAY = 86_400_000;
const DEFAULT_MARKET = Object.freeze({ 'pt-BR': 'BR', en: 'US', es: 'ES' });

const TOP_LEVEL_KEYS = ['scope', 'origin', 'destination', 'depart', 'return', 'flex_days', 'travellers', 'rooms',
  'cabin', 'max_stops', 'checked_bags', 'budget', 'currency', 'locale', 'market', 'lodging', 'assumptions'];
const PLACE_KEYS = ['name', 'iata', 'country'];
const TRAVELLER_KEYS = ['adults', 'children_ages'];
const BUDGET_KEYS = ['amount', 'per'];
const LODGING_KEYS = ['type', 'stars_min', 'area', 'free_cancellation'];

export class TripError extends Error {
  constructor(problems) {
    super(`invalid trip: ${problems.join('; ')}`);
    this.name = 'TripError';
    this.problems = problems;
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIntIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
// The type is checked first: String(["GRU"]) is "GRU", and an array must not pass as a code.
const isCode = (value, length) => typeof value === 'string' && new RegExp(`^[A-Z]{${length}}$`).test(value);
// Control characters have no place in a city name and can break out of a terminal or a log line.
const hasControlChars = (text) => /[\u0000-\u001f\u007f]/.test(text);

function unknownKeys(object, allowed, where, problems) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) problems.push(`unknown field "${where}${key}"`);
  }
}

/** Parse YYYY-MM-DD strictly (2027-02-30 is rejected) and return a UTC timestamp, or null. */
export function parseIsoDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const time = Date.parse(`${text}T00:00:00Z`);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString().slice(0, 10) === text ? time : null;
}

function checkText(value, where, problems, { required = false, max = MAX_NAME_LENGTH } = {}) {
  if (value === undefined && !required) return;
  if (typeof value !== 'string' || !value.trim()) { problems.push(`${where} must be a non-empty string`); return; }
  if (value.length > max) problems.push(`${where} is longer than ${max} characters`);
  if (hasControlChars(value)) problems.push(`${where} contains control characters`);
}

function checkPlace(place, where, needsIata, problems) {
  if (!isObject(place)) { problems.push(`${where} must be an object with a name`); return; }
  unknownKeys(place, PLACE_KEYS, `${where}.`, problems);
  checkText(place.name, `${where}.name`, problems, { required: true });
  if (place.iata !== undefined && !isCode(place.iata, 3)) {
    problems.push(`${where}.iata must be three capital letters (IATA airport or city code)`);
  }
  if (needsIata && place.iata === undefined) problems.push(`${where}.iata is required when the scope includes flights`);
  if (place.country !== undefined && !isCode(place.country, 2)) {
    problems.push(`${where}.country must be a two-letter ISO country code`);
  }
}

function checkDates(trip, today, needsReturn, problems) {
  const depart = parseIsoDate(trip.depart);
  if (depart === null) { problems.push('depart must be a real date in YYYY-MM-DD form'); return; }
  const todayTime = parseIsoDate(today);
  if (depart < todayTime) problems.push(`depart ${trip.depart} is in the past (today is ${today})`);
  if (depart > todayTime + MAX_DAYS_AHEAD * MS_PER_DAY) problems.push(`depart ${trip.depart} is more than ${MAX_DAYS_AHEAD} days ahead`);
  if (trip.return === undefined || trip.return === null) {
    if (needsReturn) problems.push('return is required for lodging and package searches (it is the check-out date)');
    return;
  }
  const back = parseIsoDate(trip.return);
  if (back === null) { problems.push('return must be a real date in YYYY-MM-DD form'); return; }
  if (back < depart) problems.push('return is before depart');
  if (needsReturn && back === depart) problems.push('check-out must be after check-in');
}

function checkTravellers(travellers, problems) {
  if (!isObject(travellers)) { problems.push('travellers must be an object with adults'); return; }
  unknownKeys(travellers, TRAVELLER_KEYS, 'travellers.', problems);
  if (!isIntIn(travellers.adults, 1, MAX_TRAVELLERS)) problems.push(`travellers.adults must be an integer from 1 to ${MAX_TRAVELLERS}`);
  const ages = travellers.children_ages ?? [];
  if (!Array.isArray(ages) || !ages.every((age) => isIntIn(age, 0, MAX_CHILD_AGE))) {
    problems.push(`travellers.children_ages must be a list of ages from 0 to ${MAX_CHILD_AGE}`);
    return;
  }
  const adults = isIntIn(travellers.adults, 1, MAX_TRAVELLERS) ? travellers.adults : 1;
  if (adults + ages.length > MAX_TRAVELLERS) problems.push(`at most ${MAX_TRAVELLERS} travellers in one search`);
  if (ages.filter((age) => age <= INFANT_MAX_AGE).length > adults) problems.push('at most one child under 2 per adult');
}

function checkOptions(trip, problems) {
  if (trip.flex_days !== undefined && !isIntIn(trip.flex_days, 0, MAX_FLEX_DAYS)) problems.push(`flex_days must be an integer from 0 to ${MAX_FLEX_DAYS}`);
  if (trip.rooms !== undefined && !isIntIn(trip.rooms, 1, MAX_ROOMS)) problems.push(`rooms must be an integer from 1 to ${MAX_ROOMS}`);
  if (trip.cabin !== undefined && !CABINS.includes(trip.cabin)) problems.push(`cabin must be one of ${CABINS.join(', ')}`);
  if (trip.max_stops !== undefined && trip.max_stops !== null && !isIntIn(trip.max_stops, 0, 2)) problems.push('max_stops must be 0, 1, 2 or null');
  if (trip.checked_bags !== undefined && !isIntIn(trip.checked_bags, 0, 4)) problems.push('checked_bags must be an integer from 0 to 4');
  if (!isCode(trip.currency, 3)) problems.push('currency must be a three-letter ISO code such as BRL, USD or EUR');
  if (!LOCALES.includes(trip.locale)) problems.push(`locale must be one of ${LOCALES.join(', ')}`);
  if (trip.market !== undefined && !isCode(trip.market, 2)) problems.push('market must be a two-letter ISO country code');
}

function checkBudget(budget, problems) {
  if (budget === undefined) return;
  if (!isObject(budget)) { problems.push('budget must be an object'); return; }
  unknownKeys(budget, BUDGET_KEYS, 'budget.', problems);
  if (typeof budget.amount !== 'number' || !Number.isFinite(budget.amount) || budget.amount <= 0) problems.push('budget.amount must be a positive number');
  if (budget.per !== undefined && !['total', 'person'].includes(budget.per)) problems.push('budget.per must be "total" or "person"');
}

function checkLodging(lodging, problems) {
  if (lodging === undefined) return;
  if (!isObject(lodging)) { problems.push('lodging must be an object'); return; }
  unknownKeys(lodging, LODGING_KEYS, 'lodging.', problems);
  if (lodging.type !== undefined && !LODGING_TYPES.includes(lodging.type)) problems.push(`lodging.type must be one of ${LODGING_TYPES.join(', ')}`);
  if (lodging.stars_min !== undefined && !isIntIn(lodging.stars_min, 1, 5)) problems.push('lodging.stars_min must be an integer from 1 to 5');
  checkText(lodging.area, 'lodging.area', problems);
  if (lodging.free_cancellation !== undefined && typeof lodging.free_cancellation !== 'boolean') problems.push('lodging.free_cancellation must be true or false');
}

function checkAssumptions(assumptions, problems) {
  if (assumptions === undefined) return;
  if (!Array.isArray(assumptions) || assumptions.length > MAX_ASSUMPTIONS) { problems.push(`assumptions must be a list of at most ${MAX_ASSUMPTIONS} strings`); return; }
  assumptions.forEach((line, index) => checkText(line, `assumptions[${index}]`, problems, { required: true, max: MAX_TEXT_LENGTH }));
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Validate a parsed trip.json and return a normalised copy with defaults filled in.
 * @param {unknown} raw
 * @param {{today?: string}} [options] today in YYYY-MM-DD, for tests and reproducible runs
 * @throws {TripError} listing every problem found
 */
export function validateTrip(raw, { today = todayIso() } = {}) {
  if (!isObject(raw)) throw new TripError(['trip must be a JSON object']);
  if (parseIsoDate(today) === null) throw new TripError(['today must be YYYY-MM-DD']);
  const problems = [];
  unknownKeys(raw, TOP_LEVEL_KEYS, '', problems);
  if (!SCOPES.includes(raw.scope)) throw new TripError([...problems, `scope must be one of ${SCOPES.join(', ')}`]);
  const hasFlights = raw.scope !== 'lodging';
  const hasLodging = raw.scope !== 'flights';
  if (hasFlights || raw.origin !== undefined) checkPlace(raw.origin, 'origin', hasFlights, problems);
  checkPlace(raw.destination, 'destination', hasFlights, problems);
  checkDates(raw, today, hasLodging, problems);
  checkTravellers(raw.travellers, problems);
  checkOptions(raw, problems);
  checkBudget(raw.budget, problems);
  checkLodging(raw.lodging, problems);
  checkAssumptions(raw.assumptions, problems);
  if (problems.length) throw new TripError(problems);
  return normalise(raw, hasFlights, hasLodging);
}

function normalise(raw, hasFlights, hasLodging) {
  const ages = [...(raw.travellers.children_ages ?? [])].sort((a, b) => a - b);
  return {
    scope: raw.scope,
    hasFlights,
    hasLodging,
    origin: raw.origin ? { ...raw.origin } : null,
    destination: { ...raw.destination },
    depart: raw.depart,
    return: raw.return ?? null,
    flexDays: raw.flex_days ?? 0,
    adults: raw.travellers.adults,
    childAges: ages,
    infants: ages.filter((age) => age <= INFANT_MAX_AGE).length,
    children: ages.filter((age) => age > INFANT_MAX_AGE).length,
    rooms: raw.rooms ?? 1,
    cabin: raw.cabin ?? 'economy',
    maxStops: raw.max_stops ?? null,
    checkedBags: raw.checked_bags ?? 0,
    budget: raw.budget ? { amount: raw.budget.amount, per: raw.budget.per ?? 'total' } : null,
    currency: raw.currency,
    locale: raw.locale,
    market: raw.market ?? DEFAULT_MARKET[raw.locale],
    lodging: { type: 'any', ...(raw.lodging ?? {}) },
    assumptions: [...(raw.assumptions ?? [])],
  };
}
