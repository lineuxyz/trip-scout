// The link builder: every URL is https, on an allowlisted host, and no input can change the host.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALLOWED_HOSTS, PROVIDERS, VERIFIED_ON, airbnbSlug, assertAllowedUrl, buildLinks,
} from '../skills/trip-scout/scripts/lib/providers.mjs';
import { buildTfs } from '../skills/trip-scout/scripts/lib/tfs.mjs';
import { validateTrip } from '../skills/trip-scout/scripts/lib/trip.mjs';
import { baseTrip, HOSTILE_STRINGS, TODAY } from './support/fixtures.mjs';

const trip = (overrides) => validateTrip(baseTrip(overrides), { today: TODAY });
const byId = (links, id) => links.find((link) => link.id === id);
const SCOPES = ['flights', 'lodging', 'flights+lodging', 'package'];
const VARIANTS = [
  { locale: 'pt-BR', currency: 'BRL' }, { locale: 'en', currency: 'USD' }, { locale: 'es', currency: 'EUR' },
  { locale: 'es', currency: 'ARS', market: 'AR' }, { locale: 'en', currency: 'GBP', market: 'GB' },
];

function assertSafe(link) {
  const url = new URL(link.url);
  assert.equal(url.protocol, 'https:', link.url);
  assert.ok(ALLOWED_HOSTS.includes(url.hostname), `host not allowlisted: ${url.hostname}`);
  assert.equal(url.username + url.password + url.port, '', link.url);
  assert.doesNotMatch(link.url, /["'<>\s\\`]/, link.url);
  const provider = PROVIDERS.find((item) => item.id === link.id);
  assert.ok(provider.hosts.includes(url.hostname), `${link.id} left its own hosts: ${url.hostname}`);
}

test('every scope, locale and market builds only safe links', () => {
  let count = 0;
  for (const scope of SCOPES) {
    for (const variant of VARIANTS) {
      for (const link of buildLinks(trip({ scope, ...variant }), { includeUnverified: true })) {
        assertSafe(link);
        count += 1;
      }
    }
  }
  assert.ok(count > 100, `only ${count} links were checked`);
});

test('hostile place names never change the host or leave the URL', () => {
  for (const hostile of HOSTILE_STRINGS) {
    for (const variant of VARIANTS) {
      const links = buildLinks(trip({
        ...variant,
        origin: { name: hostile, iata: 'GRU' },
        destination: { name: hostile, iata: 'LIS' },
        lodging: { area: hostile },
      }), { includeUnverified: true });
      assert.ok(links.length > 5);
      for (const link of links) {
        assertSafe(link);
        assert.doesNotMatch(new URL(link.url).hostname, /evil/);
        assert.doesNotMatch(link.url, /<script|javascript:/i);
      }
    }
  }
});

test('a hostile name ends up percent-encoded inside one path segment or one query value', () => {
  const links = buildLinks(trip({ destination: { name: 'evil.com/../x?y=1#z', iata: 'LIS' } }));

  const airbnb = new URL(byId(links, 'airbnb').url);
  assert.equal(airbnb.hostname, 'www.airbnb.com.br');
  assert.equal(airbnb.pathname.split('/').length, 4, airbnb.pathname);
  assert.equal(airbnb.hash, '');
  const booking = new URL(byId(links, 'booking').url);
  assert.equal(booking.searchParams.get('ss'), 'evil.com/../x?y=1#z');
  assert.equal(booking.searchParams.get('y'), null);
});

test('scope decides which categories come back', () => {
  const categories = (scope) => [...new Set(buildLinks(trip({ scope })).map((link) => link.category))].sort();

  assert.deepEqual(categories('flights'), ['flights']);
  assert.deepEqual(categories('lodging'), ['lodging']);
  assert.deepEqual(categories('flights+lodging'), ['flights', 'lodging']);
  assert.deepEqual(categories('package'), ['flights', 'lodging', 'package']);
});

test('unverified templates stay out unless asked for, and are marked', () => {
  assert.equal(byId(buildLinks(trip()), 'expedia'), undefined);
  const expedia = byId(buildLinks(trip(), { includeUnverified: true }), 'expedia');
  assert.equal(expedia.verified, null);
  assert.equal(byId(buildLinks(trip()), 'booking').verified, VERIFIED_ON);
});

test('Google Flights link carries the tfs value, language, country and currency', () => {
  const url = new URL(byId(buildLinks(trip()), 'google-flights').url);

  assert.equal(url.pathname, '/travel/flights/search');
  assert.match(url.searchParams.get('tfs'), /^[A-Za-z0-9_-]+$/);
  assert.equal(url.searchParams.get('hl'), 'pt-BR');
  assert.equal(url.searchParams.get('gl'), 'BR');
  assert.equal(url.searchParams.get('curr'), 'BRL');
});

test('flight templates match the forms that were checked live', () => {
  const links = buildLinks(trip({ travellers: { adults: 2, children_ages: [7, 1] } }));

  assert.equal(byId(links, 'skyscanner').url,
    'https://www.skyscanner.com.br/transporte/passagens-aereas/gru/lis/270310/270320/?adultsv2=2&childrenv2=1%7C7&cabinclass=economy&rtn=1');
  assert.equal(byId(links, 'kayak').url,
    'https://www.kayak.com.br/flights/GRU-LIS/2027-03-10/2027-03-20/2adults/children-1L-7?sort=bestflight_a');
  assert.equal(byId(links, 'decolar').url,
    'https://www.decolar.com/shop/flights/results/roundtrip/GRU/LIS/2027-03-10/2027-03-20/2/1/1');
  const latam = new URL(byId(links, 'latam').url);
  assert.equal(latam.pathname, '/br/pt/oferta-voos');
  assert.equal(latam.searchParams.get('outbound'), '2027-03-10T12:00:00.000Z');
  assert.equal(`${latam.searchParams.get('adt')}${latam.searchParams.get('chd')}${latam.searchParams.get('inf')}`, '211');
  const gol = new URL(byId(links, 'gol').url);
  assert.equal(gol.searchParams.get('ida'), '10-03-2027');
  assert.equal(gol.searchParams.get('volta'), '20-03-2027');
});

test('one-way trips use the one-way form and skip providers that need a return', () => {
  const links = buildLinks(trip({ scope: 'flights', return: undefined, travellers: { adults: 1 } }));

  assert.match(byId(links, 'decolar').url, /\/results\/oneway\/GRU\/LIS\/2027-03-10\/1\/0\/0$/);
  assert.match(byId(links, 'skyscanner').url, /\/gru\/lis\/270310\/\?adultsv2=1.*rtn=0$/);
  assert.equal(byId(links, 'gol'), undefined);
  assert.equal(byId(links, 'azul'), undefined);
});

test('market decides the regional sellers', () => {
  const ids = (overrides) => buildLinks(trip(overrides)).map((link) => link.id);

  assert.ok(ids().includes('cvc') && ids().includes('latam') && ids().includes('gol'));
  const us = ids({ locale: 'en', currency: 'USD' });
  assert.ok(!us.includes('cvc') && !us.includes('latam') && !us.includes('decolar'));
  const ar = buildLinks(trip({ locale: 'es', currency: 'ARS', market: 'AR' }));
  assert.equal(new URL(byId(ar, 'decolar').url).hostname, 'www.despegar.com.ar');
  assert.ok(byId(ar, 'despegar-paquetes'));
});

test('lodging links carry dates, guests and child ages', () => {
  const links = buildLinks(trip({ scope: 'lodging', rooms: 2, travellers: { adults: 2, children_ages: [7, 1] } }));

  const booking = new URL(byId(links, 'booking').url);
  assert.equal(booking.pathname, '/searchresults.pt-br.html');
  assert.equal(booking.searchParams.get('checkin'), '2027-03-10');
  assert.equal(booking.searchParams.get('checkout'), '2027-03-20');
  assert.equal(booking.searchParams.get('group_adults'), '2');
  assert.equal(booking.searchParams.get('no_rooms'), '2');
  assert.deepEqual(booking.searchParams.getAll('age').sort(), ['1', '7']);
  const hotels = new URL(byId(links, 'hotels-com').url);
  assert.equal(hotels.hostname, 'www.hoteis.com');
  assert.equal(hotels.searchParams.get('children'), '1_1,1_7');
  const google = new URL(byId(links, 'google-hotels').url);
  assert.match(google.searchParams.get('q'), /^hotéis em Lisboa de 10 a 20 de março de 2027$/);
});

test('Google Hotels phrase follows the locale and handles a stay across two months', () => {
  const phrase = (overrides) => new URL(byId(buildLinks(trip({ scope: 'lodging', ...overrides })), 'google-hotels').url).searchParams.get('q');

  assert.equal(phrase({ locale: 'en', currency: 'USD' }), 'hotels in Lisboa from March 10 to March 20, 2027');
  assert.equal(phrase({ locale: 'es', currency: 'EUR' }), 'hoteles en Lisboa del 10 al 20 de marzo de 2027');
  assert.equal(phrase({ depart: '2027-03-28', return: '2027-04-03' }), 'hotéis em Lisboa de 28 de março a 3 de abril de 2027');
});

test('package providers are search pages with nothing pre-filled, and say so', () => {
  const packages = buildLinks(trip()).filter((link) => link.category === 'package');

  assert.ok(packages.length >= 3);
  for (const link of packages) {
    assert.equal(link.prefill, 'none');
    assert.deepEqual(link.prefilled, []);
    assert.ok(link.notes.length > 0);
  }
});

test('notes are written in the language of the trip', () => {
  const noteOf = (locale, currency) => byId(buildLinks(trip({ locale, currency, market: 'BR' })), 'cvc').notes[0];

  assert.match(noteOf('pt-BR', 'BRL'), /digite|página/i);
  assert.match(noteOf('en', 'USD'), /type|page/i);
  assert.match(noteOf('es', 'EUR'), /escribe|página/i);
});

test('a name with an apostrophe or brackets still builds links', () => {
  const links = buildLinks(trip({ scope: 'lodging', destination: { name: "Côte d'Azur (França)!*" } }));

  assert.ok(links.length >= 4);
  assert.equal(new URL(byId(links, 'booking').url).searchParams.get('ss'), "Côte d'Azur (França)!*");
  for (const link of links) assertSafe(link);
});

test('airbnbSlug keeps the name inside one path segment', () => {
  assert.equal(airbnbSlug('Paris, France'), 'Paris--France');
  assert.equal(airbnbSlug('Rio de Janeiro'), 'Rio-de-Janeiro');
  assert.doesNotMatch(airbnbSlug('a/b?c#d\\e'), /[/?#\\]/);
  assert.equal(airbnbSlug('..'), 'homes');
});

test('assertAllowedUrl refuses anything off the allowlist', () => {
  const refused = [
    'http://www.booking.com/', 'https://evil.com/', 'https://www.booking.com.evil.com/', 'https://booking.com/',
    'https://user:pw@www.booking.com/', 'https://www.booking.com:8443/', 'https://www.booking.com/?q="x', 'javascript:alert(1)',
    'https://www.booking.com/ x', 'https://www.booking.com/<b>', '//www.booking.com/', 'not a url', 'https://www.booking.com@evil.com/',
  ];
  for (const url of refused) assert.throws(() => assertAllowedUrl(url), undefined, url);
  assert.equal(assertAllowedUrl('https://www.booking.com/searchresults.html?ss=Lisboa'), 'https://www.booking.com/searchresults.html?ss=Lisboa');
});

test('the allowlist is exactly the hosts the providers declare', () => {
  assert.equal(ALLOWED_HOSTS.length, 21);
  for (const host of ALLOWED_HOSTS) assert.match(host, /^[a-z0-9.-]+\.[a-z]{2,}$/);
  assert.ok(Object.isFrozen(ALLOWED_HOSTS) && Object.isFrozen(PROVIDERS));
});

test('Google Flights counts travellers of 12 and over as adults, and says so', () => {
  const family = trip({ scope: 'flights', travellers: { adults: 2, children_ages: [14, 11, 1] } });
  const link = byId(buildLinks(family), 'google-flights');

  const expected = buildTfs({ from: 'GRU', to: 'LIS', depart: '2027-03-10', return: '2027-03-20', cabin: 'economy',
    passengers: { adults: 3, children: 1, infantsOnLap: 1 } });
  assert.equal(new URL(link.url).searchParams.get('tfs'), expected);
  assert.ok(link.notes.some((note) => /12/.test(note) && /adult/i.test(note)), JSON.stringify(link.notes));
});

test('sites whose age band for 12 to 17 was not confirmed leave those travellers out, and say so', () => {
  const links = buildLinks(trip({ scope: 'flights', travellers: { adults: 2, children_ages: [14, 1] } }));

  assert.match(byId(links, 'decolar').url, /\/2\/0\/1$/);
  const latam = new URL(byId(links, 'latam').url).searchParams;
  assert.equal(`${latam.get('adt')}${latam.get('chd')}${latam.get('inf')}`, '201');
  const gol = new URL(byId(links, 'gol').url).searchParams;
  assert.equal(`${gol.get('ADT')}${gol.get('CHD')}${gol.get('INF')}`, '201');
  for (const id of ['decolar', 'latam', 'gol']) {
    assert.ok(byId(links, id).notes.some((note) => /12/.test(note) && /17/.test(note)), `${id}: ${JSON.stringify(byId(links, id).notes)}`);
  }
  const noTeens = buildLinks(trip({ scope: 'flights', travellers: { adults: 2, children_ages: [11] } }));
  assert.match(byId(noTeens, 'decolar').url, /\/2\/1\/0$/);
  assert.ok(!byId(noTeens, 'decolar').notes.some((note) => /17/.test(note)));
});

test('a Spanish request outside Spain keeps the Spanish storefront and says whose it is', () => {
  const mexico = buildLinks(trip({ scope: 'flights', locale: 'es', currency: 'MXN', market: 'MX' }));
  const spain = buildLinks(trip({ scope: 'flights', locale: 'es', currency: 'EUR', market: 'ES' }));

  for (const id of ['skyscanner', 'kayak']) {
    assert.match(new URL(byId(mexico, id).url).hostname, /\.es$/);
    assert.ok(byId(mexico, id).notes.some((note) => /España/.test(note) && /euros/.test(note)), `${id}: ${JSON.stringify(byId(mexico, id).notes)}`);
    assert.ok(!byId(spain, id).notes.some((note) => /España/.test(note)));
  }
});

test('a package request always gets at least one package page', () => {
  for (const variant of [...VARIANTS, { locale: 'es', currency: 'MXN', market: 'MX' }, { locale: 'pt-BR', currency: 'EUR', market: 'PT' }]) {
    const packages = buildLinks(trip({ scope: 'package', ...variant })).filter((link) => link.category === 'package');
    assert.ok(packages.length >= 1, JSON.stringify(variant));
  }
  const mexico = buildLinks(trip({ scope: 'package', locale: 'es', currency: 'MXN', market: 'MX' }));
  assert.ok(byId(mexico, 'kayak-packages').notes.some((note) => /inglés/.test(note)));
});

test('a host that also serves redirects is limited to its travel pages', () => {
  assert.throws(() => assertAllowedUrl('https://www.google.com/url?q=https://evil.example/'), /path/);
  assert.throws(() => assertAllowedUrl('https://www.google.com/travel/../url?q=https://evil.example/'), /path/);
  assert.throws(() => assertAllowedUrl('https://www.google.com/travel/%2e%2e/url?q=x'), /path/);
  assert.throws(() => assertAllowedUrl('https://www.google.com/'), /path/);
  assert.equal(assertAllowedUrl('https://www.google.com/travel/flights/search?tfs=abc'), 'https://www.google.com/travel/flights/search?tfs=abc');
  assert.equal(assertAllowedUrl('https://www.google.com/travel/search?q=hotels'), 'https://www.google.com/travel/search?q=hotels');
});
