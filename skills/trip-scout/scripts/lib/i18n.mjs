// Report labels in the three supported locales, plus locale-aware number and date formatting.

const LABELS = Object.freeze({
  'pt-BR': {
    eyebrow: 'Relatório de busca de viagem',
    sample: 'Dados de exemplo: preços, horários e hotéis fictícios. Os links de busca são reais.',
    sampleTag: 'exemplo',
    route: 'Rota', dates: 'Datas', travellers: 'Viajantes', scope: 'Pedido', snapshot: 'Preços vistos em', budget: 'Orçamento',
    scopes: { flights: 'Só passagens', lodging: 'Só hospedagem', 'flights+lodging': 'Passagens e hospedagem', package: 'Pacote' },
    oneWay: 'só ida', adult: ['adulto', 'adultos'], child: ['criança', 'crianças'], childAges: 'idades', room: ['quarto', 'quartos'],
    contents: 'Neste relatório', assumptions: 'Premissas', picks: 'Melhores opções',
    preferences: 'Preferências da busca', stopsAny: 'qualquer número de escalas', stopsNone: 'só voo direto', stopsUpTo: 'até', stop: ['escala', 'escalas'],
    bagsNone: 'sem mala despachada', bag: ['mala despachada', 'malas despachadas'], datesExact: 'datas exatas', datesFlex: 'datas flexíveis em', day: ['dia', 'dias'],
    pickLabels: { cheapest: 'Mais barata', fastest: 'Mais rápida', best_value: 'Melhor custo-benefício', most_flexible: 'Mais flexível', best_located: 'Melhor localização' },
    flights: 'Passagens', lodging: 'Hospedagem', packages: 'Pacotes', comparison: 'Pacote ou compra separada',
    packageTotal: 'Pacote', separateTotal: 'Passagens + hospedagem separadas', difference: 'Diferença',
    notRecommended: 'Ofertas não recomendadas', reasons: 'Motivos', searchLinks: 'Buscas prontas para abrir',
    searchLinksIntro: 'Cada link abre a busca no site, já preenchida com o que a coluna "Preenchido" indica. Os preços podem ter mudado desde este relatório.',
    beforeYouBuy: 'Antes de comprar', sources: 'Fontes consultadas', notVerified: 'O que não foi possível verificar',
    offer: 'Oferta', provider: 'Onde', price: 'Preço', status: 'Situação', link: 'Link', prefilled: 'Preenchido', seenAt: 'Visto em', note: 'Observação',
    openOffer: 'Abrir oferta', openSearch: 'Abrir busca', openSource: 'Abrir fonte',
    statuses: { verified: 'Verificado', quoted: 'Citado', unverified: 'Não verificado' },
    statusHelp: { verified: 'lido na página do próprio fornecedor nesta busca', quoted: 'informado por terceiros', unverified: 'sem preço confirmado: abra o link' },
    noPrice: 'Preço não verificado. Abra o link.', basis: { total: 'total', per_person: 'por pessoa', per_night: 'por noite' },
    taxes: { true: 'taxas incluídas', false: 'sem taxas', null: 'taxas não informadas' }, quotedBy: 'Citado por',
    tier: 'Como os preços foram coletados',
    tiers: { A: 'Navegador: páginas de resultado abertas e lidas.', B: 'Servidor de busca de voos ou hospedagem instalado pelo usuário.', C: 'Busca na web e leitura de páginas.', D: 'Nenhum preço pôde ser lido. O relatório traz as buscas prontas.' },
    prefillNone: 'nada (abre o formulário)', templateChecked: 'modelo conferido em',
    prefilledNames: { route: 'rota', dates: 'datas', travellers: 'viajantes', adults: 'adultos', cabin: 'cabine', stops: 'escalas', currency: 'moeda', destination: 'destino', rooms: 'quartos' },
    empty: 'Nenhuma oferta com preço lido nesta seção. Use as buscas prontas abaixo.',
    disclaimer: 'Este relatório é um retrato do momento indicado acima. Preços e disponibilidade mudam a qualquer instante e só valem na página do fornecedor. Nada foi reservado ou comprado. Confira regras de bagagem, cancelamento e documentos antes de pagar.',
    generatedBy: 'Gerado com trip-scout',
  },
  en: {
    eyebrow: 'Trip search report',
    sample: 'Sample data: prices, schedules and hotels are fictional. The search links are real.',
    sampleTag: 'sample',
    route: 'Route', dates: 'Dates', travellers: 'Travellers', scope: 'Request', snapshot: 'Prices seen at', budget: 'Budget',
    scopes: { flights: 'Flights only', lodging: 'Lodging only', 'flights+lodging': 'Flights and lodging', package: 'Package' },
    oneWay: 'one way', adult: ['adult', 'adults'], child: ['child', 'children'], childAges: 'ages', room: ['room', 'rooms'],
    contents: 'In this report', assumptions: 'What was assumed', picks: 'Best picks',
    preferences: 'Search preferences', stopsAny: 'any number of stops', stopsNone: 'non-stop only', stopsUpTo: 'up to', stop: ['stop', 'stops'],
    bagsNone: 'no checked bag', bag: ['checked bag', 'checked bags'], datesExact: 'exact dates', datesFlex: 'dates flexible by', day: ['day', 'days'],
    pickLabels: { cheapest: 'Cheapest', fastest: 'Fastest', best_value: 'Best value', most_flexible: 'Most flexible', best_located: 'Best located' },
    flights: 'Flights', lodging: 'Lodging', packages: 'Packages', comparison: 'Package or bought separately',
    packageTotal: 'Package', separateTotal: 'Flights + lodging bought separately', difference: 'Difference',
    notRecommended: 'Offers not recommended', reasons: 'Reasons', searchLinks: 'Ready-made searches',
    searchLinksIntro: 'Each link opens the search on the site, already filled with what the "Pre-filled" column lists. Prices may have changed since this report.',
    beforeYouBuy: 'Before you buy', sources: 'Sources read', notVerified: 'What could not be verified',
    offer: 'Offer', provider: 'Where', price: 'Price', status: 'Status', link: 'Link', prefilled: 'Pre-filled', seenAt: 'Seen at', note: 'Note',
    openOffer: 'Open offer', openSearch: 'Open search', openSource: 'Open source',
    statuses: { verified: 'Verified', quoted: 'Quoted', unverified: 'Unverified' },
    statusHelp: { verified: "read on the provider's own page in this search", quoted: 'reported by a third party', unverified: 'no confirmed price: open the link' },
    noPrice: 'Price not verified. Open the link.', basis: { total: 'total', per_person: 'per person', per_night: 'per night' },
    taxes: { true: 'taxes included', false: 'before taxes', null: 'taxes not stated' }, quotedBy: 'Quoted by',
    tier: 'How prices were collected',
    tiers: { A: 'Browser: result pages opened and read.', B: 'A flight or lodging search server installed by the user.', C: 'Web search and page reads.', D: 'No price could be read. The report carries the ready-made searches.' },
    prefillNone: 'nothing (opens the form)', templateChecked: 'template checked on',
    prefilledNames: { route: 'route', dates: 'dates', travellers: 'travellers', adults: 'adults', cabin: 'cabin', stops: 'stops', currency: 'currency', destination: 'destination', rooms: 'rooms' },
    empty: 'No offer with a price that was read in this section. Use the ready-made searches below.',
    disclaimer: 'This report is a snapshot taken at the time shown above. Prices and availability change at any moment and are only valid on the provider page. Nothing was booked or bought. Check baggage, cancellation and document rules before paying.',
    generatedBy: 'Generated with trip-scout',
  },
  es: {
    eyebrow: 'Informe de búsqueda de viaje',
    sample: 'Datos de ejemplo: precios, horarios y hoteles ficticios. Los enlaces de búsqueda son reales.',
    sampleTag: 'ejemplo',
    route: 'Ruta', dates: 'Fechas', travellers: 'Viajeros', scope: 'Pedido', snapshot: 'Precios vistos el', budget: 'Presupuesto',
    scopes: { flights: 'Solo vuelos', lodging: 'Solo alojamiento', 'flights+lodging': 'Vuelos y alojamiento', package: 'Paquete' },
    oneWay: 'solo ida', adult: ['adulto', 'adultos'], child: ['niño', 'niños'], childAges: 'edades', room: ['habitación', 'habitaciones'],
    contents: 'En este informe', assumptions: 'Lo que se asumió', picks: 'Mejores opciones',
    preferences: 'Preferencias de búsqueda', stopsAny: 'cualquier número de escalas', stopsNone: 'solo vuelo directo', stopsUpTo: 'hasta', stop: ['escala', 'escalas'],
    bagsNone: 'sin maleta facturada', bag: ['maleta facturada', 'maletas facturadas'], datesExact: 'fechas exactas', datesFlex: 'fechas flexibles en', day: ['día', 'días'],
    pickLabels: { cheapest: 'Más barata', fastest: 'Más rápida', best_value: 'Mejor relación calidad-precio', most_flexible: 'Más flexible', best_located: 'Mejor ubicación' },
    flights: 'Vuelos', lodging: 'Alojamiento', packages: 'Paquetes', comparison: 'Paquete o compra por separado',
    packageTotal: 'Paquete', separateTotal: 'Vuelos + alojamiento por separado', difference: 'Diferencia',
    notRecommended: 'Ofertas no recomendadas', reasons: 'Motivos', searchLinks: 'Búsquedas listas para abrir',
    searchLinksIntro: 'Cada enlace abre la búsqueda en el sitio, ya completada con lo que indica la columna "Completado". Los precios pueden haber cambiado desde este informe.',
    beforeYouBuy: 'Antes de comprar', sources: 'Fuentes consultadas', notVerified: 'Lo que no se pudo verificar',
    offer: 'Oferta', provider: 'Dónde', price: 'Precio', status: 'Estado', link: 'Enlace', prefilled: 'Completado', seenAt: 'Visto el', note: 'Nota',
    openOffer: 'Abrir oferta', openSearch: 'Abrir búsqueda', openSource: 'Abrir fuente',
    statuses: { verified: 'Verificado', quoted: 'Citado', unverified: 'Sin verificar' },
    statusHelp: { verified: 'leído en la página del propio proveedor en esta búsqueda', quoted: 'informado por terceros', unverified: 'sin precio confirmado: abre el enlace' },
    noPrice: 'Precio sin verificar. Abre el enlace.', basis: { total: 'total', per_person: 'por persona', per_night: 'por noche' },
    taxes: { true: 'impuestos incluidos', false: 'sin impuestos', null: 'impuestos no indicados' }, quotedBy: 'Citado por',
    tier: 'Cómo se recogieron los precios',
    tiers: { A: 'Navegador: páginas de resultados abiertas y leídas.', B: 'Servidor de búsqueda de vuelos o alojamiento instalado por el usuario.', C: 'Búsqueda web y lectura de páginas.', D: 'No se pudo leer ningún precio. El informe trae las búsquedas listas.' },
    prefillNone: 'nada (abre el formulario)', templateChecked: 'plantilla comprobada el',
    prefilledNames: { route: 'ruta', dates: 'fechas', travellers: 'viajeros', adults: 'adultos', cabin: 'cabina', stops: 'escalas', currency: 'moneda', destination: 'destino', rooms: 'habitaciones' },
    empty: 'Ninguna oferta con precio leído en esta sección. Usa las búsquedas listas de abajo.',
    disclaimer: 'Este informe es una foto del momento indicado arriba. Los precios y la disponibilidad cambian en cualquier momento y solo valen en la página del proveedor. No se reservó ni se compró nada. Revisa las reglas de equipaje, cancelación y documentos antes de pagar.',
    generatedBy: 'Generado con trip-scout',
  },
});

const INTL_LOCALE = Object.freeze({ 'pt-BR': 'pt-BR', en: 'en-GB', es: 'es-419' });

export const labelsFor = (locale) => LABELS[locale] ?? LABELS.en;
export const plural = (count, [one, many]) => `${count} ${count === 1 ? one : many}`;

export function formatMoney(amount, currency, locale) {
  try {
    return new Intl.NumberFormat(INTL_LOCALE[locale] ?? 'en-GB', { style: 'currency', currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

/** A calendar date (YYYY-MM-DD) in long form, never shifted by a time zone. */
export function formatDate(iso, locale) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

/** A date range such as "10 – 20 Mar 2027", never shifted by a time zone. */
export function formatDateRange(fromIso, toIso, locale) {
  const format = new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return format.formatRange(new Date(`${fromIso}T00:00:00Z`), new Date(`${toIso}T00:00:00Z`));
}

/** A timestamp in the report's time zone, with the zone named so the reader knows which clock it is. */
export function formatDateTime(iso, locale, timeZone = 'UTC') {
  const options = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone, timeZoneName: 'short' };
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? 'en-GB', options).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(iso));
  }
}
