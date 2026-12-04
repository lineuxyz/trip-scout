// Pre-filled search links per provider. Every template here was opened in a real browser on the
// date in VERIFIED_ON and landed on a search already filled in; what was seen is recorded in
// references/providers.md. Templates that could not be confirmed are flagged `verified: false`
// and left out unless the caller asks for them.
//
// Safety: hosts are constants, user text only ever goes through encodeURIComponent, and
// assertAllowedUrl() rejects anything that is not https on an allowlisted host.

import { noteText } from './link-notes.mjs';
import { buildTfs } from './tfs.mjs';

export const VERIFIED_ON = '2026-12-03';

const MONTHS = Object.freeze({
  'pt-BR': ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
});
const GOOGLE_LOCALE = Object.freeze({ 'pt-BR': 'pt-BR', en: 'en', es: 'es-419' });
const AIRBNB_CHILD_MAX_AGE = 12;
// Google Flights: children are 2 to 11 and infants are under 2 (passenger table in punitarani/fli's README).
const GOOGLE_FLIGHTS_ADULT_AGE = 12;
// Decolar, LATAM and GOL were checked live with a child of 7 and an infant only. How they class
// ages 12 to 17 was not confirmed, so those travellers stay out of the link and a note says so.
const UNCONFIRMED_BAND = Object.freeze({ from: 12, to: 17 });

// encodeURIComponent leaves ' ( ) ! * alone; they are encoded too so a name such as "Côte d'Azur" stays attribute-safe.
const enc = (value) => encodeURIComponent(value).replace(/['()!*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
const query = (pairs) => pairs.filter(([, value]) => value !== null && value !== undefined)
  .map(([key, value]) => `${key}=${enc(String(value))}`).join('&');
const byLocale = (trip, table) => table[trip.locale] ?? table.en;
const dateParts = (iso) => ({ year: iso.slice(0, 4), month: iso.slice(5, 7), day: iso.slice(8, 10) });
const compactDate = (iso) => iso.slice(2).replaceAll('-', '');
const link = (url, prefilled, notes = []) => ({ url, prefilled, notes: notes.filter(Boolean) });
const note = (trip, key, ...args) => noteText(trip.locale, key, ...args);
const cabinNote = (trip, supported) => (supported.includes(trip.cabin) ? null : note(trip, 'cabin', trip.cabin));
const stopsNote = (trip) => (trip.maxStops === null ? null : note(trip, 'stops'));
const countFrom = (trip, age) => trip.childAges.filter((value) => value >= age).length;
// Only the Brazilian, Spanish and international storefronts were checked, so Spanish outside Spain gets Spain's.
const spainNote = (trip) => (trip.locale === 'es' && trip.market !== 'ES' ? note(trip, 'spainStorefront') : null);

/** Children for a site whose 12 to 17 band is unconfirmed: those travellers are left out and noted. */
function withoutUnconfirmedBand(trip) {
  const left = countFrom(trip, UNCONFIRMED_BAND.from);
  return { children: trip.children - left, note: left ? note(trip, 'teensLeftOut', UNCONFIRMED_BAND.from, UNCONFIRMED_BAND.to) : null };
}

// ---------- flights ----------
function googleFlights(trip) {
  const asAdults = countFrom(trip, GOOGLE_FLIGHTS_ADULT_AGE);
  const tfs = buildTfs({
    from: trip.origin.iata, to: trip.destination.iata, depart: trip.depart, return: trip.return,
    maxStops: trip.maxStops, cabin: trip.cabin,
    passengers: { adults: trip.adults + asAdults, children: trip.children - asAdults, infantsOnLap: trip.infants },
  });
  const params = query([['hl', GOOGLE_LOCALE[trip.locale]], ['gl', trip.market], ['curr', trip.currency]]);
  return link(`https://www.google.com/travel/flights/search?tfs=${tfs}&${params}`,
    ['route', 'dates', 'travellers', 'cabin', 'stops', 'currency'],
    [asAdults ? note(trip, 'countedAsAdults', GOOGLE_FLIGHTS_ADULT_AGE) : null, trip.infants ? note(trip, 'lapInfants') : null]);
}

function skyscanner(trip) {
  const site = byLocale(trip, {
    'pt-BR': ['www.skyscanner.com.br', 'transporte/passagens-aereas'],
    es: ['www.skyscanner.es', 'transporte/vuelos'],
    en: ['www.skyscanner.net', 'transport/flights'],
  });
  const dates = [compactDate(trip.depart), ...(trip.return ? [compactDate(trip.return)] : [])].join('/');
  const cabins = { economy: 'economy', business: 'business' };
  const params = query([
    ['adultsv2', trip.adults],
    ['childrenv2', trip.childAges.length ? trip.childAges.join('|') : null],
    ['cabinclass', cabins[trip.cabin] ?? null],
    ['rtn', trip.return ? 1 : 0],
  ]);
  const path = `${site[1]}/${trip.origin.iata.toLowerCase()}/${trip.destination.iata.toLowerCase()}/${dates}/`;
  return link(`https://${site[0]}/${path}?${params}`, ['route', 'dates', 'travellers', 'cabin'],
    [spainNote(trip), cabinNote(trip, Object.keys(cabins)), stopsNote(trip)]);
}

function kayakFlights(trip) {
  const host = byLocale(trip, { 'pt-BR': 'www.kayak.com.br', es: 'www.kayak.es', en: 'www.kayak.com' });
  const kids = [...Array(trip.infants).fill('1L'), ...trip.childAges.filter((age) => age > 1)];
  const segments = [
    `${trip.origin.iata}-${trip.destination.iata}`, trip.depart, ...(trip.return ? [trip.return] : []),
    `${trip.adults}adults`, ...(kids.length ? [`children-${kids.join('-')}`] : []),
    ...(trip.cabin === 'business' ? ['business'] : []),
  ];
  return link(`https://${host}/flights/${segments.join('/')}?sort=bestflight_a`, ['route', 'dates', 'travellers', 'cabin'],
    [spainNote(trip), cabinNote(trip, ['economy', 'business']), stopsNote(trip), note(trip, 'humanCheck')]);
}

const DESPEGAR_HOSTS = Object.freeze({ BR: 'www.decolar.com', AR: 'www.despegar.com.ar' });

function decolarFlights(trip) {
  const host = DESPEGAR_HOSTS[trip.market];
  if (!host) return null;
  const kind = trip.return ? 'roundtrip' : 'oneway';
  const band = withoutUnconfirmedBand(trip);
  const segments = [kind, trip.origin.iata, trip.destination.iata, trip.depart, ...(trip.return ? [trip.return] : []),
    trip.adults, band.children, trip.infants];
  return link(`https://${host}/shop/flights/results/${segments.join('/')}`, ['route', 'dates', 'travellers'],
    [band.note, cabinNote(trip, ['economy']), stopsNote(trip), note(trip, 'retry')]);
}

function latam(trip) {
  if (trip.market !== 'BR') return null;
  const noon = (iso) => `${iso}T12:00:00.000Z`;
  const band = withoutUnconfirmedBand(trip);
  const params = query([
    ['origin', trip.origin.iata], ['outbound', noon(trip.depart)], ['destination', trip.destination.iata],
    ['inbound', trip.return ? noon(trip.return) : null],
    ['adt', trip.adults], ['chd', band.children], ['inf', trip.infants],
    ['trip', trip.return ? 'RT' : 'OW'], ['cabin', 'Economy'], ['redemption', 'false'], ['sort', 'RECOMMENDED'],
  ]);
  return link(`https://www.latamairlines.com/br/pt/oferta-voos?${params}`, ['route', 'dates', 'travellers'],
    [band.note, cabinNote(trip, ['economy']), note(trip, 'airlineOnly', 'LATAM')]);
}

function gol(trip) {
  if (trip.market !== 'BR' || !trip.return) return null;
  const dmy = (iso) => { const d = dateParts(iso); return `${d.day}-${d.month}-${d.year}`; };
  const band = withoutUnconfirmedBand(trip);
  const params = query([
    ['pv', 'br'], ['tipo', 'DF'], ['de', trip.origin.iata], ['para', trip.destination.iata],
    ['ida', dmy(trip.depart)], ['volta', dmy(trip.return)],
    ['ADT', trip.adults], ['CHD', band.children], ['INF', trip.infants],
  ]);
  return link(`https://b2c.voegol.com.br/compra/busca-parceiros?${params}`, ['route', 'dates', 'travellers'],
    [band.note, cabinNote(trip, ['economy']), note(trip, 'airlineOnly', 'GOL')]);
}

function azul(trip) {
  if (trip.market !== 'BR' || !trip.return) return null;
  const mdy = (iso) => { const d = dateParts(iso); return `${d.month}/${d.day}/${d.year}`; };
  // Azul reads bracketed keys literally, so the keys stay unencoded; only values vary and they are codes and digits.
  const pairs = [
    ['c[0].ds', trip.origin.iata], ['c[0].std', mdy(trip.depart)], ['c[0].as', trip.destination.iata],
    ['c[1].ds', trip.destination.iata], ['c[1].std', mdy(trip.return)], ['c[1].as', trip.origin.iata],
    ['p[0].t', 'ADT'], ['p[0].c', trip.adults], ['p[0].cp', 'false'], ['f.dl', 3], ['f.dr', 3], ['cc', 'BRL'],
  ];
  const params = pairs.map(([key, value]) => `${key}=${value}`).join('&');
  return link(`https://www.voeazul.com.br/br/pt/home/selecao-voo?${params}`, ['route', 'dates', 'adults'],
    [trip.childAges.length ? note(trip, 'adultsOnly') : null, cabinNote(trip, ['economy']),
      note(trip, 'airlineOnly', 'Azul'), note(trip, 'azulAirports')]);
}

// ---------- lodging ----------
function stayPhrase(trip) {
  const months = MONTHS[trip.locale];
  const a = dateParts(trip.depart);
  const b = dateParts(trip.return);
  const name = trip.destination.name;
  const sameMonth = a.month === b.month && a.year === b.year;
  const [d1, d2] = [Number(a.day), Number(b.day)];
  const [m1, m2] = [months[Number(a.month) - 1], months[Number(b.month) - 1]];
  if (trip.locale === 'pt-BR') {
    return sameMonth ? `hotéis em ${name} de ${d1} a ${d2} de ${m2} de ${b.year}` : `hotéis em ${name} de ${d1} de ${m1} a ${d2} de ${m2} de ${b.year}`;
  }
  if (trip.locale === 'es') {
    return sameMonth ? `hoteles en ${name} del ${d1} al ${d2} de ${m2} de ${b.year}` : `hoteles en ${name} del ${d1} de ${m1} al ${d2} de ${m2} de ${b.year}`;
  }
  return `hotels in ${name} from ${m1} ${d1} to ${m2} ${d2}, ${b.year}`;
}

function googleHotels(trip) {
  const params = query([['q', stayPhrase(trip)], ['hl', GOOGLE_LOCALE[trip.locale]], ['gl', trip.market], ['curr', trip.currency]]);
  return link(`https://www.google.com/travel/search?${params}`, ['destination', 'dates', 'currency'],
    [note(trip, 'guests')]);
}

function booking(trip) {
  const page = byLocale(trip, { 'pt-BR': 'searchresults.pt-br.html', es: 'searchresults.es.html', en: 'searchresults.en-gb.html' });
  const ages = trip.childAges.map((age) => `age=${age}`).join('&');
  const params = query([
    ['ss', trip.destination.name], ['checkin', trip.depart], ['checkout', trip.return],
    ['group_adults', trip.adults], ['group_children', trip.childAges.length], ['no_rooms', trip.rooms],
    ['selected_currency', trip.currency],
  ]);
  return link(`https://www.booking.com/${page}?${params}${ages ? `&${ages}` : ''}`,
    ['destination', 'dates', 'travellers', 'rooms', 'currency'], [lodgingFilterNote(trip)]);
}

function lodgingFilterNote(trip) {
  const wanted = [
    trip.lodging.stars_min ? note(trip, 'stars', trip.lodging.stars_min) : null,
    trip.lodging.free_cancellation ? note(trip, 'freeCancellation') : null,
    trip.lodging.area ? note(trip, 'area', trip.lodging.area) : null,
  ].filter(Boolean);
  return wanted.length ? note(trip, 'filters', wanted.join(', ')) : null;
}

/** "Paris, France" becomes "Paris--France"; the result is one encoded path segment. */
export function airbnbSlug(name) {
  const slug = name.trim().replace(/\s*,\s*/g, '--').replace(/[\s/\\?#]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return enc(slug || 'homes');
}

function airbnb(trip) {
  const host = byLocale(trip, { 'pt-BR': 'www.airbnb.com.br', en: 'www.airbnb.com' });
  const teens = trip.childAges.filter((age) => age > AIRBNB_CHILD_MAX_AGE).length;
  const params = query([
    ['checkin', trip.depart], ['checkout', trip.return], ['adults', trip.adults + teens],
    ['children', trip.children - teens || null], ['infants', trip.infants || null],
  ]);
  return link(`https://${host}/s/${airbnbSlug(trip.destination.name)}/homes?${params}`, ['destination', 'dates', 'travellers'],
    [teens ? note(trip, 'teens') : null, note(trip, 'airbnbCurrency')]);
}

function expediaGroupStay(host) {
  return (trip) => {
    const kids = trip.childAges.map((age) => `1_${age}`).join(',');
    const params = query([
      ['destination', trip.destination.name], ['startDate', trip.depart], ['endDate', trip.return],
      ['rooms', trip.rooms], ['adults', trip.adults], ['children', kids || null],
    ]);
    return link(`https://${host}/Hotel-Search?${params}`, ['destination', 'dates', 'travellers', 'rooms'],
      [trip.rooms > 1 && trip.childAges.length ? note(trip, 'roomSplit') : null, lodgingFilterNote(trip)]);
  };
}

const hotelsCom = (trip) => expediaGroupStay(trip.locale === 'pt-BR' ? 'www.hoteis.com' : 'www.hotels.com')(trip);
const expedia = (trip) => expediaGroupStay(trip.market === 'BR' ? 'www.expedia.com.br' : 'www.expedia.com')(trip);

// ---------- packages (search pages only: none of these accepts a pre-filled link we could confirm) ----------
const landing = (url, when) => (trip) => (when(trip) ? link(url, [], [note(trip, 'form')]) : null);
const isBrazil = (trip) => trip.market === 'BR';

// The one package page every request gets. Only the .com.br and .com pages were checked, so a
// Spanish request gets the .com page with a note that it is in English.
function kayakPackages(trip) {
  const url = trip.locale === 'pt-BR' ? 'https://www.kayak.com.br/packages' : 'https://www.kayak.com/packages';
  return link(url, [], [note(trip, 'form'), trip.locale === 'es' ? note(trip, 'englishPage') : null]);
}

export const PROVIDERS = Object.freeze([
  { id: 'google-flights', name: 'Google Flights', category: 'flights', kind: 'metasearch', hosts: ['www.google.com'], verified: true, build: googleFlights },
  { id: 'skyscanner', name: 'Skyscanner', category: 'flights', kind: 'metasearch', hosts: ['www.skyscanner.com.br', 'www.skyscanner.es', 'www.skyscanner.net'], verified: true, build: skyscanner },
  { id: 'kayak', name: 'KAYAK', category: 'flights', kind: 'metasearch', hosts: ['www.kayak.com.br', 'www.kayak.es', 'www.kayak.com'], verified: true, build: kayakFlights },
  { id: 'decolar', name: 'Decolar / Despegar', category: 'flights', kind: 'ota', hosts: ['www.decolar.com', 'www.despegar.com.ar'], verified: true, build: decolarFlights },
  { id: 'latam', name: 'LATAM Airlines', category: 'flights', kind: 'airline', hosts: ['www.latamairlines.com'], verified: true, build: latam },
  { id: 'gol', name: 'GOL', category: 'flights', kind: 'airline', hosts: ['b2c.voegol.com.br'], verified: true, build: gol },
  { id: 'azul', name: 'Azul', category: 'flights', kind: 'airline', hosts: ['www.voeazul.com.br'], verified: true, build: azul },
  { id: 'google-hotels', name: 'Google Hotels', category: 'lodging', kind: 'metasearch', hosts: ['www.google.com'], verified: true, build: googleHotels },
  { id: 'booking', name: 'Booking.com', category: 'lodging', kind: 'ota', hosts: ['www.booking.com'], verified: true, build: booking },
  { id: 'airbnb', name: 'Airbnb', category: 'lodging', kind: 'rental', hosts: ['www.airbnb.com.br', 'www.airbnb.com'], verified: true, build: airbnb },
  { id: 'hotels-com', name: 'Hoteis.com / Hotels.com', category: 'lodging', kind: 'ota', hosts: ['www.hoteis.com', 'www.hotels.com'], verified: true, build: hotelsCom },
  { id: 'expedia', name: 'Expedia', category: 'lodging', kind: 'ota', hosts: ['www.expedia.com.br', 'www.expedia.com'], verified: false, build: expedia },
  { id: 'decolar-pacotes', name: 'Decolar Pacotes', category: 'package', kind: 'ota', hosts: ['www.decolar.com'], verified: true, build: landing('https://www.decolar.com/pacotes/', isBrazil) },
  { id: 'cvc', name: 'CVC', category: 'package', kind: 'operator', hosts: ['www.cvc.com.br'], verified: true, build: landing('https://www.cvc.com.br/pacotes-turisticos', isBrazil) },
  { id: 'azul-viagens', name: 'Azul Viagens', category: 'package', kind: 'operator', hosts: ['www.azulviagens.com.br'], verified: true, build: landing('https://www.azulviagens.com.br/', isBrazil) },
  { id: 'despegar-paquetes', name: 'Despegar Paquetes', category: 'package', kind: 'ota', hosts: ['www.despegar.com.ar'], verified: true, build: landing('https://www.despegar.com.ar/paquetes/', (trip) => trip.market === 'AR') },
  { id: 'kayak-packages', name: 'KAYAK Packages', category: 'package', kind: 'metasearch', hosts: ['www.kayak.com.br', 'www.kayak.com'], verified: true, build: kayakPackages },
]);

export const ALLOWED_HOSTS = Object.freeze([...new Set(PROVIDERS.flatMap((provider) => provider.hosts))].sort());
// Hosts that also serve redirects or unrelated pages are limited to the paths the templates use.
const PATH_PREFIXES = Object.freeze({ 'www.google.com': ['/travel/'] });

/** Throw unless the URL is https, on an allowlisted host (and path, where one is set), with no credentials or port, and attribute-safe. */
export function assertAllowedUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error(`not a valid URL: ${url}`); }
  if (parsed.protocol !== 'https:') throw new Error(`only https links are allowed: ${url}`);
  if (!ALLOWED_HOSTS.includes(parsed.hostname)) throw new Error(`host is not on the allowlist: ${parsed.hostname}`);
  // parsed.pathname is already normalised, so "/travel/../url" and "/travel/%2e%2e/url" arrive here as "/url".
  const prefixes = PATH_PREFIXES[parsed.hostname];
  if (prefixes && !prefixes.some((prefix) => parsed.pathname.startsWith(prefix))) throw new Error(`path is not allowed on ${parsed.hostname}: ${parsed.pathname}`);
  if (parsed.username || parsed.password || parsed.port) throw new Error(`credentials or port in URL: ${url}`);
  if (/["'<>\s\\`]/.test(url)) throw new Error(`unsafe character in URL: ${url}`);
  return url;
}

const CATEGORIES_BY_SCOPE = Object.freeze({
  flights: ['flights'], lodging: ['lodging'], 'flights+lodging': ['flights', 'lodging'], package: ['package', 'flights', 'lodging'],
});

/**
 * Build every link that applies to a validated trip (see lib/trip.mjs).
 * @param {object} trip normalised trip
 * @param {{includeUnverified?: boolean}} [options]
 */
export function buildLinks(trip, { includeUnverified = false } = {}) {
  const categories = CATEGORIES_BY_SCOPE[trip.scope];
  const links = [];
  for (const provider of PROVIDERS) {
    if (!categories.includes(provider.category)) continue;
    if (!provider.verified && !includeUnverified) continue;
    const built = provider.build(trip);
    if (!built) continue;
    const url = assertAllowedUrl(built.url);
    if (!provider.hosts.includes(new URL(url).hostname)) throw new Error(`${provider.id} built a link outside its own hosts`);
    links.push({
      id: provider.id, provider: provider.name, category: provider.category, kind: provider.kind, url,
      prefill: built.prefilled.length ? 'search' : 'none', prefilled: built.prefilled,
      verified: provider.verified ? VERIFIED_ON : null, notes: built.notes,
    });
  }
  return links;
}
