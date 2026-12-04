// HTML renderer for the report. Print-first (A4), one self-contained file: inline CSS, inline SVG,
// system fonts, no scripts and no remote resources, so the PDF builds offline.
// Every string from report.json goes through esc(); every href goes through safeHref().

import { isSafeHttpsUrl } from './report.mjs';
import { STYLES } from './styles.mjs';

const ESCAPES = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' });
/** Present in every report this renderer writes; render-report uses it to recognise its own files. */
export const HTML_MARKER = '<meta name="generator" content="trip-scout">';

export const esc = (value) => String(value ?? '').replace(/[&<>"'`]/g, (char) => ESCAPES[char]);

const HTML_LANG = Object.freeze({ 'pt-BR': 'pt-BR', en: 'en', es: 'es' });
const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
const MARK = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16.6 7.4 13.4 13.4 7.4 16.6 10.6 10.6z" fill="currentColor"/></svg>';

/** An anchor for a vetted https URL; plain text when the URL does not pass the check. */
function safeLink(url, text, className = 'open') {
  if (!isSafeHttpsUrl(url)) return `<span class="nolink">${esc(text)}</span>`;
  return `<a class="${className}" href="${esc(url)}" rel="noopener noreferrer">${esc(text)}<span aria-hidden="true"> →</span></a>`;
}

const chip = (offer) => `<span class="chip chip-${esc(offer.status)}">${esc(offer.statusLabel)}</span>`;
const list = (items, className) => (items.length ? `<ul class="${className}">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : '');
const section = (id, title, body, number) => `<section id="${id}"><h2><span class="num">${number}</span>${esc(title)}</h2>${body}</section>`;

function priceCell(offer, view) {
  if (!offer.price) return `<span class="noprice">${esc(view.t.noPrice)}</span>`;
  const tag = view.sample ? `<span class="sampletag">${esc(view.t.sampleTag)}</span>` : '';
  return `<span class="amount">${esc(offer.price.amount)}</span>${tag}<span class="pricedetail">${esc(offer.price.detail)}</span>`;
}

function cover(view) {
  const facts = view.facts.map(([label, value]) => `<div class="fact"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
  const ribbon = view.sample ? `<p class="ribbon">${esc(view.t.sample)}</p>` : '';
  return `${ribbon}<header class="cover">
<div class="brand">${MARK}<span class="brandname">trip-scout</span><span class="eyebrow">${esc(view.t.eyebrow)}</span></div>
<h1>${esc(view.title)}</h1>
${view.codes ? `<p class="codes">${esc(view.codes)}</p>` : ''}
<dl class="facts">${facts}</dl>
</header>`;
}

function picks(view) {
  const cards = view.picks.map((pick) => `<article class="card">
<p class="cardlabel">${esc(pick.label)}</p>
<h3>${esc(pick.offer.title)}</h3>
<p class="cardprice">${priceCell(pick.offer, view)}</p>
<p class="why">${esc(pick.why)}</p>
<p class="cardfoot">${chip(pick.offer)} ${safeLink(pick.offer.url, view.t.openOffer)}</p>
</article>`).join('');
  return `<div class="cards cards-${Math.min(view.picks.length, 3)}">${cards}</div>`;
}

function context(view) {
  const assumed = view.assumptions.length ? `<div class="box"><h3>${esc(view.t.assumptions)}</h3>${list(view.assumptions, 'plain')}</div>` : '';
  const note = view.tier.note ? ` ${esc(view.tier.note)}` : '';
  const legend = ['verified', 'quoted', 'unverified']
    .map((status) => `<li><span class="chip chip-${status}">${esc(view.t.statuses[status])}</span> ${esc(view.t.statusHelp[status])}</li>`).join('');
  const prefs = `<p class="prefs"><span class="prefslabel">${esc(view.t.preferences)}</span> ${esc(view.preferences)}</p>`;
  return `<div class="context">${prefs}<div class="boxes">${assumed}<div class="box"><h3>${esc(view.t.tier)}</h3><p>${esc(view.tier.text)}${note}</p></div><div class="box"><h3>${esc(view.t.status)}</h3><ul class="legend">${legend}</ul></div></div></div>`;
}

function offerRow(offer, view) {
  const meta = [offer.quotedBy, offer.seenAt ? `${view.t.seenAt} ${offer.seenAt}` : ''].filter(Boolean).join(' · ');
  return `<tr>
<td class="what"><span class="provider">${esc(offer.provider)}</span><strong>${esc(offer.title)}</strong>${list(offer.details, 'details')}
${offer.notes ? `<p class="notes">${esc(offer.notes)}</p>` : ''}${meta ? `<p class="meta">${esc(meta)}</p>` : ''}</td>
<td class="price">${priceCell(offer, view)}</td>
<td class="status">${chip(offer)}</td>
<td class="go">${safeLink(offer.url, view.t.openOffer)}</td>
</tr>`;
}

function offerTable(sectionView, view) {
  if (!sectionView.offers.length) return `<p class="empty">${esc(view.t.empty)}</p>`;
  const t = view.t;
  return `<table class="offers"><thead><tr><th>${esc(t.offer)}</th><th>${esc(t.price)}</th><th>${esc(t.status)}</th><th>${esc(t.link)}</th></tr></thead>
<tbody>${sectionView.offers.map((offer) => offerRow(offer, view)).join('')}</tbody></table>`;
}

function comparison(view) {
  const c = view.comparison;
  const rows = c.rows.map((row, index) => `<tr class="${index === c.rows.length - 1 ? 'total' : ''}"><td><strong>${esc(row.label)}</strong>${row.what ? `<span class="pricedetail">${esc(row.what)}</span>` : ''}</td><td class="price"><span class="amount">${esc(row.amount)}</span></td></tr>`).join('');
  return `${rows ? `<table class="compare"><tbody>${rows}</tbody></table>` : ''}${c.note ? `<p class="notes">${esc(c.note)}</p>` : ''}`;
}

function notRecommended(view) {
  return view.notRecommended.map((item) => `<article class="reject">
<h3>${esc(item.title)}</h3>
<p class="meta">${esc(item.seller)}${item.price_claimed ? ` · ${esc(item.price_claimed)}` : ''}</p>
<p class="reasonlabel">${esc(view.t.reasons)}</p>${list(item.reasons, 'plain')}
</article>`).join('');
}

function searchLinks(view) {
  const t = view.t;
  const groups = view.linkGroups.map((group) => `<h3>${esc(group.title)}</h3>
<table class="links"><thead><tr><th>${esc(t.provider)}</th><th>${esc(t.prefilled)}</th><th>${esc(t.link)}</th></tr></thead><tbody>
${group.links.map((item) => `<tr><td class="what"><strong>${esc(item.provider)}</strong>${item.checked ? `<p class="meta">${esc(item.checked)}</p>` : ''}</td>
<td>${esc(item.prefilled)}${list(item.notes, 'details')}</td><td class="go">${safeLink(item.url, t.openSearch)}</td></tr>`).join('')}
</tbody></table>`).join('');
  return `<p class="intro">${esc(t.searchLinksIntro)}</p>${groups}`;
}

function beforeYouBuy(view) {
  return `<ul class="advice">${view.beforeYouBuy.map((item) => `<li><p>${esc(item.text)}</p>
<p class="meta">${safeLink(item.source_url, item.source_name, 'source')}${item.readAt ? ` · ${esc(view.t.seenAt)} ${esc(item.readAt)}` : ''}</p></li>`).join('')}</ul>`;
}

function sources(view) {
  return `<ol class="sources">${view.sources.map((item) => `<li>${safeLink(item.url, item.name, 'source')}
<span class="meta"> · ${esc(view.t.seenAt)} ${esc(item.seenAt)}${item.note ? ` · ${esc(item.note)}` : ''}</span></li>`).join('')}</ol>`;
}

/** The ordered list of sections that have content, as [id, title, html]. */
function bodySections(view) {
  const t = view.t;
  return [
    view.picks.length ? ['picks', t.picks, picks(view)] : null,
    ...view.sections.map((s) => [s.id, s.title, offerTable(s, view)]),
    view.comparison ? ['comparison', t.comparison, comparison(view)] : null,
    view.notRecommended.length ? ['not-recommended', t.notRecommended, notRecommended(view)] : null,
    view.linkGroups.length ? ['search-links', t.searchLinks, searchLinks(view)] : null,
    view.beforeYouBuy.length ? ['before-you-buy', t.beforeYouBuy, beforeYouBuy(view)] : null,
    view.notVerified.length ? ['not-verified', t.notVerified, list(view.notVerified, 'plain')] : null,
    view.sources.length ? ['sources', t.sources, sources(view)] : null,
  ].filter(Boolean);
}

/**
 * Render the full HTML document for a view model built by lib/view.mjs.
 * @param {object} view
 * @returns {string}
 */
export function renderHtml(view) {
  const parts = bodySections(view);
  const number = (index) => String(index + 1).padStart(2, '0');
  const toc = parts.map(([id, title], index) => `<li><a href="#${id}"><span class="num">${number(index)}</span>${esc(title)}</a></li>`).join('');
  const rendered = parts.map(([id, title, html], index) => section(id, title, html, number(index)));
  // The assumptions and status legend sit right under the best picks, or first when there are none.
  rendered.splice(parts[0]?.[0] === 'picks' ? 1 : 0, 0, context(view));
  const body = rendered.join('\n');
  return `<!doctype html>
<html lang="${HTML_LANG[view.locale] ?? 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
${HTML_MARKER}
<title>${esc(view.title)} · ${esc(view.t.eyebrow)}</title>
<style>${STYLES}</style>
</head>
<body>
<main class="sheet">
${cover(view)}
<nav class="toc" aria-label="${esc(view.t.contents)}"><p class="toctitle">${esc(view.t.contents)}</p><ol>${toc}</ol></nav>
${body}
<footer class="foot"><p>${esc(view.t.disclaimer)}</p><p class="by">${esc(view.t.generatedBy)}</p></footer>
</main>
</body>
</html>
`;
}
