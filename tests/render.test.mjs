// The Markdown and HTML renderers: everything escaped, only https links, nothing remote.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { esc, renderHtml } from '../skills/trip-scout/scripts/lib/html.mjs';
import { mdText, renderMarkdown } from '../skills/trip-scout/scripts/lib/markdown.mjs';
import { validateReport } from '../skills/trip-scout/scripts/lib/report.mjs';
import { buildView } from '../skills/trip-scout/scripts/lib/view.mjs';
import { baseReport, baseTrip, HOSTILE_STRINGS, HOSTILE_TIME_LIMIT_MS, offer } from './support/fixtures.mjs';

function render(overrides) {
  const { report, trip } = validateReport(baseReport(overrides));
  const view = buildView(report, trip);
  return { html: renderHtml(view), markdown: renderMarkdown(view), view };
}

const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
const body = (html) => html.slice(html.indexOf('<body>'));

/** A report with a hostile string in every free-text field. */
function hostileReport(text) {
  return {
    trip: baseTrip({ destination: { name: text, iata: 'LIS' }, assumptions: [text], lodging: { area: text } }),
    tier_note: text,
    picks: [{ label: 'cheapest', offer_id: 'f1', why: text }],
    flights: [offer({ provider: text, title: text, details: [text], notes: text }),
      offer({ id: 'f2', status: 'quoted', quoted_by: text })],
    not_recommended: [{ title: text, seller: text, price_claimed: text, reasons: [text] }],
    before_you_buy: [{ text, source_name: text, source_url: 'https://www.example.com/rules' }],
    sources: [{ name: text, url: 'https://www.example.com/src', seen_at: '2026-12-03T20:00:00Z', note: text }],
    not_verified: [text],
  };
}

test('the HTML has every section, numbered, with a working table of contents', () => {
  const { html } = render();

  const anchors = hrefs(html).filter((href) => href.startsWith('#')).map((href) => href.slice(1));
  assert.deepEqual(anchors, ['picks', 'flights', 'lodging', 'packages', 'comparison', 'not-recommended', 'search-links', 'before-you-buy', 'not-verified', 'sources']);
  for (const id of anchors) assert.equal(html.split(`<section id="${id}">`).length, 2, `section ${id}`);
});

test('the HTML is self-contained: no script, no remote resource, a strict CSP', () => {
  const { html } = render();

  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">/);
  assert.doesNotMatch(html, /<script|<iframe|<object|<embed|<link\b|<img\b|<form\b|<base\b|@import|url\(|\bsrc=/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
});

test('every external link in the HTML is https, and nothing else gets an href', () => {
  const { html } = render();

  const external = hrefs(html).filter((href) => !href.startsWith('#'));
  assert.ok(external.length >= 6);
  for (const href of external) assert.match(href, /^https:\/\/[a-z0-9.-]+\//);
});

test('hostile text is escaped everywhere in the HTML', () => {
  for (const text of HOSTILE_STRINGS) {
    const { html } = render(hostileReport(text));

    const page = body(html);
    assert.doesNotMatch(page, /<script|<b>|onmouseover='/i, text);
    for (const href of hrefs(page)) assert.match(href, /^(#[a-z-]+|https:\/\/www\.(example|booking|iata)\.(com|org)\/)/, `${text} -> ${href}`);
    assert.equal((page.match(/<a /g) ?? []).length, hrefs(page).length);
  }
});

test('hostile text cannot open a link, an image or a tag in the Markdown', () => {
  for (const text of HOSTILE_STRINGS) {
    const { markdown } = render(hostileReport(text));

    const targets = [...markdown.matchAll(/\]\(([^)]*)\)/g)].map((match) => match[1]);
    for (const target of targets) assert.match(target, /^(#[a-z-]+|https:\/\/www\.(example|booking|iata)\.(com|org)\/)/, `${text} -> ${target}`);
    assert.doesNotMatch(markdown, /<script|<b>|!\[/i, text);
  }
});

test('a Markdown-flavoured attack is neutralised', () => {
  const attack = '[click](https://evil.example) ![x](https://evil.example/p.png) | col | `code` <img src=x>';
  const { markdown } = render({ ...hostileReport(attack), trip: baseTrip() });

  assert.doesNotMatch(markdown, /\]\(https:\/\/evil\.example/);
  assert.doesNotMatch(markdown, /<img/);
});

test('an unverified offer shows no number, in either format', () => {
  const { html, markdown } = render({
    flights: [offer(), offer({ id: 'f2', title: 'Fare nobody could read', status: 'unverified', price: null })],
  });

  const row = html.slice(html.indexOf('Fare nobody could read'));
  assert.match(row.slice(0, row.indexOf('</tr>')), /class="noprice"/);
  assert.doesNotMatch(row.slice(0, row.indexOf('</tr>')), /class="amount"/);
  const line = markdown.split('\n').find((text) => text.includes('Fare nobody could read'));
  assert.doesNotMatch(line, /R\$|BRL|14\.980/);
});

test('status chips carry the status in text and in a class, for print in black and white', () => {
  const { html } = render({ flights: [offer(), offer({ id: 'f2', status: 'quoted', quoted_by: 'A blog' }), offer({ id: 'f3', status: 'unverified', price: null })] });

  for (const status of ['verified', 'quoted', 'unverified']) assert.match(html, new RegExp(`class="chip chip-${status}">[^<]+<`));
  assert.match(html, /\.chip-unverified \{[^}]*dashed/);
});

test('labels follow the trip locale', () => {
  const labelIn = (locale, currency) => render({ trip: baseTrip({ locale, currency }) });

  assert.match(labelIn('pt-BR', 'BRL').html, /lang="pt-BR"[\s\S]*Antes de comprar/);
  assert.match(labelIn('en', 'USD').html, /lang="en"[\s\S]*Before you buy/);
  assert.match(labelIn('es', 'EUR').html, /lang="es"[\s\S]*Antes de comprar/);
  assert.match(labelIn('en', 'USD').markdown, /## Before you buy/);
  assert.match(labelIn('es', 'EUR').markdown, /Vuelos/);
});

test('a sample report is labelled as sample data on the page and beside every price', () => {
  const { html, markdown } = render({ sample: true });

  assert.match(html, /class="ribbon"/);
  assert.ok(html.split('class="sampletag"').length > 3);
  assert.match(markdown.split('\n').slice(0, 6).join('\n'), /fict|sample|ejemplo|exemplo/i);
  assert.doesNotMatch(render().html, /class="ribbon"|class="sampletag"/);
});

test('the comparison adds the separate prices and shows the difference', () => {
  const { html } = render();

  const table = html.slice(html.indexOf('<table class="compare">'));
  assert.match(table, /25\.040/);
  assert.match(table, /26\.180/);
  assert.match(table, /1\.140/);
});

test('empty sections that the scope expects say so instead of vanishing', () => {
  const { html, markdown } = render({ flights: [], lodging: [], packages: [], picks: [], comparison: null, tier: 'D' });

  assert.equal(html.split('class="empty"').length, 4);
  assert.match(markdown, /## /);
});

test('a pipe in a link cannot open a new table cell in the Markdown', () => {
  const { markdown } = render({ flights: [offer({ url: 'https://www.example.com/offer?ages=1|7' })],
    sources: [{ name: 'Results', url: 'https://www.example.com/r?a=1|2', seen_at: '2026-12-03T20:00:00Z' }] });

  assert.match(markdown, /\(https:\/\/www\.example\.com\/offer\?ages=1%7C7\)/);
  assert.match(markdown, /\(https:\/\/www\.example\.com\/r\?a=1%7C2\)/);
  assert.doesNotMatch(markdown, /\]\([^)]*\|/);
});

test('the report states the search preferences: cabin, stops, bags and date flexibility', () => {
  const prefs = { cabin: 'business', max_stops: 1, checked_bags: 2, flex_days: 3 };
  const english = render({ trip: baseTrip({ ...prefs, locale: 'en', currency: 'USD' }) });
  const portuguese = render({ trip: baseTrip(prefs) });
  const spanish = render({ trip: baseTrip({ ...prefs, locale: 'es', currency: 'EUR' }) });

  for (const text of [english.html, english.markdown]) assert.match(text, /business[^<\n]*1 stop[^<\n]*2 checked bags[^<\n]*3 days/i);
  for (const text of [portuguese.html, portuguese.markdown]) assert.match(text, /executiva[^<\n]*1 escala[^<\n]*2 malas despachadas[^<\n]*3 dias/i);
  for (const text of [spanish.html, spanish.markdown]) assert.match(text, /ejecutiva[^<\n]*1 escala[^<\n]*2 maletas facturadas[^<\n]*3 días/i);
  const defaults = render({ trip: baseTrip({ locale: 'en', currency: 'USD' }) });
  assert.match(defaults.markdown, /economy[^\n]*any number of stops[^\n]*no checked bag[^\n]*exact dates/i);
  const stay = render({ trip: baseTrip({ scope: 'lodging', locale: 'en', currency: 'USD' }), flights: [], packages: [], picks: [], comparison: null });
  assert.doesNotMatch(stay.markdown, /checked bag/i);
});

test('Portuguese reports call assumptions "premissas"', () => {
  const { html, markdown } = render({ trip: baseTrip({ assumptions: ['Classe econômica.'] }) });

  assert.match(html, /Premissas/);
  assert.match(markdown, /## Premissas/);
});

test('esc and mdText cover the characters that matter', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&\``), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&#96;');
  assert.equal(esc(null), '');
  assert.equal(mdText('a|b\n[c](d) <e> *f* _g_ `h`'), 'a\\|b \\[c\\]\\(d\\) &lt;e&gt; \\*f\\* \\_g\\_ \\`h\\`');
});

test('a large report renders quickly', () => {
  const flights = Array.from({ length: 40 }, (_, index) => offer({ id: `f${index + 1}`, title: `${'<x>'.repeat(60)} ${index}` }));
  const started = Date.now();

  const { html } = render({ flights });

  assert.ok(html.length > 50_000);
  assert.ok(Date.now() - started < HOSTILE_TIME_LIMIT_MS);
});
