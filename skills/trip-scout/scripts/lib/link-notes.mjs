// The short notes attached to search links, in the three report locales. Builders in
// providers.mjs refer to them by key so a pt-BR report never carries an English note.

const CABIN_NAMES = Object.freeze({
  'pt-BR': { economy: 'econômica', premium_economy: 'econômica premium', business: 'executiva', first: 'primeira classe' },
  en: { economy: 'economy', premium_economy: 'premium economy', business: 'business', first: 'first' },
  es: { economy: 'turista', premium_economy: 'turista premium', business: 'ejecutiva', first: 'primera clase' },
});

const NOTES = Object.freeze({
  'pt-BR': {
    cabin: (cabin) => `Cabine não preenchida: escolha ${CABIN_NAMES['pt-BR'][cabin]} na página.`,
    stops: () => 'Filtro de escalas não preenchido: ajuste na página.',
    lapInfants: () => 'Crianças com menos de 2 anos entram na busca como bebês de colo.',
    countedAsAdults: (age) => `Quem tem ${age} anos ou mais entra na busca como adulto: neste site, criança é de 2 a 11 anos.`,
    teensLeftOut: (from, to) => `Viajantes de ${from} a ${to} anos ficaram fora do link: a regra de idade deste site não foi conferida. Adicione na página.`,
    spainStorefront: () => 'O link abre a loja da Espanha: os preços podem aparecer em euros.',
    englishPage: () => 'A página abre em inglês.',
    humanCheck: () => 'O site pode pedir uma confirmação de que você é uma pessoa antes dos resultados.',
    retry: () => 'Se a página responder "não encontramos resultados" na primeira carga, busque de novo ali: aconteceu duas vezes na conferência e funcionou na segunda tentativa.',
    airlineOnly: (name) => `Site da companhia: só serve se a ${name} voar nessa rota.`,
    adultsOnly: () => 'Só os adultos vão preenchidos: adicione as crianças na página.',
    azulAirports: () => 'A Azul lista aeroportos específicos (por exemplo VCP em vez de GRU): troque na página se precisar.',
    guests: () => 'Hóspedes não preenchidos (a página abre com 2): ajuste na página.',
    filters: (wanted) => `Filtros não preenchidos (${wanted}): aplique na página.`,
    teens: () => 'O Airbnb conta quem tem 13 anos ou mais como adulto.',
    airbnbCurrency: () => 'Os preços aparecem na moeda que o Airbnb escolhe para a sua região.',
    roomSplit: () => 'As crianças entram no quarto 1: ajuste a divisão na página.',
    form: () => 'Abre o formulário de busca de pacotes. Nada vai preenchido: digite a viagem ali.',
    stars: (n) => `${n}+ estrelas`, freeCancellation: () => 'cancelamento grátis', area: (name) => `região ${name}`,
  },
  en: {
    cabin: (cabin) => `Cabin not pre-filled: choose ${CABIN_NAMES.en[cabin]} on the page.`,
    stops: () => 'Stops filter not pre-filled: set it on the page.',
    lapInfants: () => 'Children under 2 are searched as lap infants.',
    countedAsAdults: (age) => `Travellers aged ${age} or older are searched as adults: on this site a child is 2 to 11.`,
    teensLeftOut: (from, to) => `Travellers aged ${from} to ${to} are left out of the link: this site's age rule for them was not confirmed. Add them on the page.`,
    spainStorefront: () => "The link opens the site's Spanish storefront: prices may show in euros.",
    englishPage: () => 'The page opens in English.',
    humanCheck: () => 'The site may ask you to confirm you are a person before the results.',
    retry: () => 'If the page answers "no results" on the first load, search again there: it happened twice during verification and worked on the second try.',
    airlineOnly: (name) => `Airline site: useful only if ${name} flies this route.`,
    adultsOnly: () => 'Only adults are pre-filled: add children on the page.',
    azulAirports: () => 'Azul lists specific airports (for example VCP rather than GRU): change it on the page if needed.',
    guests: () => 'Guests are not pre-filled (the page opens with 2): set them on the page.',
    filters: (wanted) => `Filters not pre-filled (${wanted}): apply them on the page.`,
    teens: () => 'Airbnb counts ages 13 and up as adults.',
    airbnbCurrency: () => 'Prices show in the currency Airbnb picks for your region.',
    roomSplit: () => 'Children are placed in room 1: adjust the split on the page.',
    form: () => 'Opens the package search form. Nothing is pre-filled: type the trip there.',
    stars: (n) => `${n}+ stars`, freeCancellation: () => 'free cancellation', area: (name) => `area ${name}`,
  },
  es: {
    cabin: (cabin) => `Cabina sin completar: elige ${CABIN_NAMES.es[cabin]} en la página.`,
    stops: () => 'Filtro de escalas sin completar: ajústalo en la página.',
    lapInfants: () => 'Los menores de 2 años se buscan como bebés en brazos.',
    countedAsAdults: (age) => `Quienes tienen ${age} años o más se buscan como adultos: en este sitio, niño es de 2 a 11 años.`,
    teensLeftOut: (from, to) => `Los viajeros de ${from} a ${to} años quedaron fuera del enlace: no se comprobó la regla de edad de este sitio. Agrégalos en la página.`,
    spainStorefront: () => 'El enlace abre la tienda de España: los precios pueden aparecer en euros.',
    englishPage: () => 'La página abre en inglés.',
    humanCheck: () => 'El sitio puede pedirte confirmar que eres una persona antes de los resultados.',
    retry: () => 'Si la página responde "sin resultados" en la primera carga, busca otra vez ahí: pasó dos veces en la comprobación y funcionó al segundo intento.',
    airlineOnly: (name) => `Sitio de la aerolínea: solo sirve si ${name} vuela esta ruta.`,
    adultsOnly: () => 'Solo van completados los adultos: agrega los niños en la página.',
    azulAirports: () => 'Azul lista aeropuertos concretos (por ejemplo VCP en lugar de GRU): cámbialo en la página si hace falta.',
    guests: () => 'Huéspedes sin completar (la página abre con 2): ajústalos en la página.',
    filters: (wanted) => `Filtros sin completar (${wanted}): aplícalos en la página.`,
    teens: () => 'Airbnb cuenta a quienes tienen 13 años o más como adultos.',
    airbnbCurrency: () => 'Los precios aparecen en la moneda que Airbnb elige para tu región.',
    roomSplit: () => 'Los niños van en la habitación 1: ajusta el reparto en la página.',
    form: () => 'Abre el formulario de búsqueda de paquetes. Nada va completado: escribe el viaje ahí.',
    stars: (n) => `${n}+ estrellas`, freeCancellation: () => 'cancelación gratis', area: (name) => `zona ${name}`,
  },
});

/** The name of a cabin in the given locale. */
export const cabinName = (locale, cabin) => (CABIN_NAMES[locale] ?? CABIN_NAMES.en)[cabin];

/** Text of one note in the given locale. */
export function noteText(locale, key, ...args) {
  const table = NOTES[locale] ?? NOTES.en;
  return table[key](...args);
}
