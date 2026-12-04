// Markdown renderer for the report. Same content as the HTML, as plain tables and lists.
// Text is escaped so a hostile string cannot open a link, a table cell or an HTML tag.

import { isSafeHttpsUrl } from './report.mjs';

/** Escape text for use inside a Markdown paragraph, list item or table cell. */
export function mdText(value) {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/([\\`*_[\]|()!#~])/g, '\\$1');
}

/** Last line of every report this renderer writes; render-report uses it to recognise its own files. */
export const MARKDOWN_MARKER = '<!-- trip-scout report -->';

// Characters that are legal in a URL but would end a Markdown link or open a new table cell.
const MD_URL_ESCAPES = Object.freeze({ '(': '%28', ')': '%29', '|': '%7C' });

/** A Markdown link for a vetted https URL; plain text otherwise. */
function mdLink(text, url) {
  if (!isSafeHttpsUrl(url)) return mdText(text);
  return `[${mdText(text)}](${url.replace(/[()|]/g, (char) => MD_URL_ESCAPES[char])})`;
}

const row = (cells) => `| ${cells.join(' | ')} |`;
const bullets = (items) => items.map((item) => `- ${mdText(item)}`);

function priceCell(offer, view) {
  if (!offer.price) return mdText(view.t.noPrice);
  return `**${mdText(offer.price.amount)}**${view.sample ? ` (${mdText(view.t.sampleTag)})` : ''}<br>${mdText(offer.price.detail)}`;
}

function offerCell(offer, view) {
  const lines = [`**${mdText(offer.title)}**`, mdText(offer.provider), ...offer.details.map(mdText)];
  if (offer.notes) lines.push(`_${mdText(offer.notes)}_`);
  if (offer.quotedBy) lines.push(mdText(offer.quotedBy));
  if (offer.seenAt) lines.push(`${mdText(view.t.seenAt)} ${mdText(offer.seenAt)}`);
  return lines.join('<br>');
}

function offerSection(section, view) {
  const t = view.t;
  if (!section.offers.length) return [`## ${mdText(section.title)}`, '', mdText(t.empty), ''];
  return [
    `## ${mdText(section.title)}`, '',
    row([t.offer, t.price, t.status, t.link].map(mdText)), row(['---', '---', '---', '---']),
    ...section.offers.map((offer) => row([offerCell(offer, view), priceCell(offer, view), mdText(offer.statusLabel), mdLink(t.openOffer, offer.url)])),
    '',
  ];
}

function header(view) {
  const t = view.t;
  return [
    `# ${mdText(view.title)}`, '',
    ...(view.sample ? [`> **${mdText(t.sample)}**`, ''] : []),
    ...(view.codes ? [`${mdText(view.codes)}`, ''] : []),
    ...view.facts.map(([label, value]) => `- **${mdText(label)}:** ${mdText(value)}`),
    `- **${mdText(t.preferences)}:** ${mdText(view.preferences)}`, '',
    `**${mdText(t.tier)}:** ${mdText(view.tier.text)}${view.tier.note ? ` ${mdText(view.tier.note)}` : ''}`, '',
    ...['verified', 'quoted', 'unverified'].map((s) => `- **${mdText(t.statuses[s])}:** ${mdText(t.statusHelp[s])}`), '',
    ...(view.assumptions.length ? [`## ${mdText(t.assumptions)}`, '', ...bullets(view.assumptions), ''] : []),
  ];
}

function picks(view) {
  if (!view.picks.length) return [];
  const t = view.t;
  return [`## ${mdText(t.picks)}`, '', ...view.picks.map((pick) => {
    const price = pick.offer.price ? ` ${mdText(pick.offer.price.amount)} (${mdText(pick.offer.price.detail)}).` : '';
    return `- **${mdText(pick.label)}:** ${mdText(pick.offer.title)}.${price} ${mdText(pick.why)} ${mdText(pick.offer.statusLabel)}. ${mdLink(t.openOffer, pick.offer.url)}`;
  }), ''];
}

function comparison(view) {
  const c = view.comparison;
  if (!c) return [];
  return [
    `## ${mdText(view.t.comparison)}`, '',
    ...c.rows.map((item) => `- **${mdText(item.label)}:** ${mdText(item.amount)}${item.what ? ` (${mdText(item.what)})` : ''}`),
    ...(c.note ? ['', mdText(c.note)] : []), '',
  ];
}

function notRecommended(view) {
  if (!view.notRecommended.length) return [];
  return [`## ${mdText(view.t.notRecommended)}`, '', ...view.notRecommended.flatMap((item) => [
    `### ${mdText(item.title)}`, '',
    `${mdText(item.seller)}${item.price_claimed ? `, ${mdText(item.price_claimed)}` : ''}`, '',
    `${mdText(view.t.reasons)}:`, '', ...bullets(item.reasons), '',
  ])];
}

function searchLinks(view) {
  if (!view.linkGroups.length) return [];
  const t = view.t;
  return [`## ${mdText(t.searchLinks)}`, '', mdText(t.searchLinksIntro), '', ...view.linkGroups.flatMap((group) => [
    `### ${mdText(group.title)}`, '',
    row([t.provider, t.prefilled, t.link].map(mdText)), row(['---', '---', '---']),
    ...group.links.map((item) => row([`**${mdText(item.provider)}**`, [item.prefilled, ...item.notes].map(mdText).join('<br>'), mdLink(t.openSearch, item.url)])),
    '',
  ])];
}

function closing(view) {
  const t = view.t;
  const advice = view.beforeYouBuy.map((item) => `- ${mdText(item.text)} (${mdLink(item.source_name, item.source_url)}${item.readAt ? `, ${mdText(t.seenAt)} ${mdText(item.readAt)}` : ''})`);
  const sources = view.sources.map((item, i) => `${i + 1}. ${mdLink(item.name, item.url)}, ${mdText(t.seenAt)} ${mdText(item.seenAt)}${item.note ? `. ${mdText(item.note)}` : ''}`);
  return [
    ...(advice.length ? [`## ${mdText(t.beforeYouBuy)}`, '', ...advice, ''] : []),
    ...(view.notVerified.length ? [`## ${mdText(t.notVerified)}`, '', ...bullets(view.notVerified), ''] : []),
    ...(sources.length ? [`## ${mdText(t.sources)}`, '', ...sources, ''] : []),
    '---', '', mdText(t.disclaimer), '', MARKDOWN_MARKER, '',
  ];
}

/**
 * Render the Markdown document for a view model built by lib/view.mjs.
 * @param {object} view
 * @returns {string}
 */
export function renderMarkdown(view) {
  return [
    ...header(view), ...picks(view),
    ...view.sections.flatMap((section) => offerSection(section, view)),
    ...comparison(view), ...notRecommended(view), ...searchLinks(view), ...closing(view),
  ].join('\n');
}
