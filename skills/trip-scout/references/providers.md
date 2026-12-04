# Providers and link templates

`scripts/build-links.mjs` is the only thing that builds search links. This file documents what it
emits and what evidence there is that each template works.

How a template gets in: it was opened in a real browser, with a real trip, and the result page
showed the route, dates and travellers that the link carried. Date of every check below:
**2026-12-03**. A template that could not be confirmed is either dropped or kept behind
`--include-unverified` with `verified: null`. Nothing here was guessed.

Sites change their URLs without notice. A link that worked on the date above can stop working;
the report prints the check date beside every link for that reason. If a link opens the wrong
search, tell the user and fall back to the site's search form.

## Flights

| Provider (`id`) | Emitted when | Template | What was seen |
|---|---|---|---|
| Google Flights (`google-flights`) | always | `https://www.google.com/travel/flights/search?tfs={tfs}&hl={lang}&gl={market}&curr={currency}` | GRU to LIS, 10 to 20 Mar 2027, 2 adults, a child and a lap infant: page titled with both cities, "4 passengers", prices in BRL. The city code SAO also resolved |
| Skyscanner (`skyscanner`) | always | `https://{host}/{path}/{from}/{to}/{yymmdd}[/{yymmdd}]/?adultsv2={n}&childrenv2={age|age}&cabinclass={economy|business}&rtn={1|0}` with `www.skyscanner.com.br/transporte/passagens-aereas` (pt-BR), `www.skyscanner.es/transporte/vuelos` (es), `www.skyscanner.net/transport/flights` (en) | .com.br: "São Paulo (GRU) - Lisboa (LIS), 4 passageiros, Econômica" with the dates. .net: LHR to JFK in business. .es: MAD to BOG one way |
| KAYAK (`kayak`) | always | `https://{www.kayak.com.br|www.kayak.es|www.kayak.com}/flights/{FROM}-{TO}/{date}[/{date}]/{n}adults[/children-{1L}-{age}][/{cabin}]?sort=bestflight_a` | .com.br: "GRU para LIS, 10/3 – 20/3" with results. .com: LHR to JFK business. .es: MAD to BOG one way. An automated browser got a "confirm you are human" page first |
| Decolar / Despegar (`decolar`) | market BR or AR | `https://{www.decolar.com|www.despegar.com.ar}/shop/flights/results/{roundtrip|oneway}/{FROM}/{TO}/{date}[/{date}]/{adults}/{children}/{infants}` | Round trip and one way from São Paulo, 1 adult and 2 adults plus a child: results. Buenos Aires to Madrid on .com.ar: results. The first load sometimes says "no results"; a reload fixed it |
| LATAM (`latam`) | market BR | `https://www.latamairlines.com/br/pt/oferta-voos?origin=&outbound={date}T12:00:00.000Z&destination=&inbound=&adt=&chd=&inf=&trip={RT|OW}&cabin=Economy&redemption=false&sort=RECOMMENDED` | GRU to LIS round trip with 2 adults, a child and an infant: results. GRU to SSA one way: results |
| GOL (`gol`) | market BR, round trip | `https://b2c.voegol.com.br/compra/busca-parceiros?pv=br&tipo=DF&de=&para=&ida={dd-mm-yyyy}&volta={dd-mm-yyyy}&ADT=&CHD=&INF=` | CGH to SSA, 2 adults and a child: results, after a redirect to the flight selection page |
| Azul (`azul`) | market BR, round trip | `https://www.voeazul.com.br/br/pt/home/selecao-voo?c[0].ds=&c[0].std={MM/DD/YYYY}&c[0].as=&c[1]...&p[0].t=ADT&p[0].c={adults}&p[0].cp=false&f.dl=3&f.dr=3&cc=BRL` | VCP to SSA, 2 adults: route, passenger count and dates shown. Adding child or infant parameters broke the page, so the link carries adults only and the note says so |

The `tfs` value is a base64url protobuf. The encoder is `scripts/lib/tfs.mjs`, about 100 lines,
tested against three values issued by Google Flights and five more from the encoder of
[punitarani/fli](https://github.com/punitarani/fli) (MIT). Lap infants are passenger code 3 and
seat infants code 4.

Ages. Google Flights counts a child as 2 to 11 (the bands in fli's README), so a traveller of 12
or more goes into its link as an adult, and the link's note says so. Skyscanner and KAYAK receive
each child's age and apply their own bands. Decolar, LATAM and GOL take a count of children with
no ages, and their band for ages 12 to 17 was not confirmed: those travellers are left out of the
link, and the note tells the user to add them on the page. Azul carries adults only.

Locale `es` with a market other than `ES`: the Skyscanner and KAYAK links still open the Spanish
storefront, the only Spanish-language hosts that were checked. The link's note says so, and that
prices may show in euros.

Airline links only show that airline's own flights and only for airports it serves. The note on
each link says so.

## Lodging

| Provider (`id`) | Emitted when | Template | What was seen |
|---|---|---|---|
| Google Hotels (`google-hotels`) | always | `https://www.google.com/travel/search?q={phrase}&hl=&gl=&curr=`, phrase such as "hotels in Lisboa from March 10 to March 20, 2027" | The phrase was read correctly in Portuguese, English and Spanish, including a stay across two months. The `checkin` and `checkout` parameters were ignored, so they are not used. Guests cannot be pre-filled |
| Booking.com (`booking`) | always | `https://www.booking.com/searchresults.{pt-br|es|en-gb}.html?ss=&checkin=&checkout=&group_adults=&group_children=&no_rooms=&selected_currency=&age=` | Results in the three languages with dates and "2 adults · 2 children · 1 room" |
| Airbnb (`airbnb`) | always | `https://{www.airbnb.com.br|www.airbnb.com}/s/{slug}/homes?checkin=&checkout=&adults=&children=&infants=` | Results for Lisbon with dates and guests. airbnb.com redirected to .com.br from Brazil and kept the parameters. Airbnb counts ages 13 and up as adults |
| Hoteis.com / Hotels.com (`hotels-com`) | always | `https://{www.hoteis.com|www.hotels.com}/Hotel-Search?destination=&startDate=&endDate=&rooms=&adults=&children={room_age,...}` | hoteis.com: "10 de mar. - 20 de mar.", "4 viajantes, 1 quarto". hotels.com redirected to hoteis.com from Brazil and kept the parameters |
| Expedia (`expedia`) | only with `--include-unverified` | same parameters as Hotels.com on `www.expedia.com.br` or `www.expedia.com` | **Unverified.** Both browsers got a bot check, so no result page was ever seen |

Star rating, free cancellation and neighbourhood are not sent in any link. They are listed in the
link's notes as filters to apply on the page.

## Packages

No package site accepted a pre-filled link that could be confirmed. The script emits the search
page of each one (`prefill: "none"`) and the note tells the user to type the trip there.

| Provider (`id`) | Emitted when | URL |
|---|---|---|
| Decolar Pacotes (`decolar-pacotes`) | market BR | `https://www.decolar.com/pacotes/` |
| CVC (`cvc`) | market BR | `https://www.cvc.com.br/pacotes-turisticos` |
| Azul Viagens (`azul-viagens`) | market BR | `https://www.azulviagens.com.br/` |
| Despegar Paquetes (`despegar-paquetes`) | market AR | `https://www.despegar.com.ar/paquetes/` |
| KAYAK Packages (`kayak-packages`) | always | `https://www.kayak.com.br/packages` (pt-BR), `https://www.kayak.com/packages` (en and es; for es the note says the page opens in English) |

A package request therefore always gets at least one package page, whatever the market.

## Dropped

| What | Why |
|---|---|
| Google Flights `?q=` phrase | Worked with IATA codes, landed on the home page with city names and passenger words. `tfs` is used instead |
| Google Hotels `checkin` / `checkout` parameters | Ignored by the page: it showed default dates |
| KAYAK hotels free-text link | Redirected to the stays home page without the destination |
| Decolar package deep link | Returned 404 |
| LATAM packages page (`/br/pt/pacotes`) | Returned 404 |
| Decolar long flight path (`/NA/NA/...`) | Returned 404 |
| Despegar on other country domains (.com.mx, .com.co, .cl) | Not tested, so not emitted |
| Trivago, Expedia packages | Not tested |

## The allowlist

`node scripts/build-links.mjs --hosts` prints it. Twenty-one hosts, all listed above. The script
refuses to emit a URL that is not `https`, is on any other host, has credentials or a port, or
contains a quote, an angle bracket, a backslash or a space. On `www.google.com` only paths under
`/travel/` pass, so a redirect or search URL on that host is refused. Traveller text (city names, a
neighbourhood) is always percent-encoded and can only land in one path segment or one query
value. `render-report.mjs` applies the same allowlist to `search_links`.

Offers found during collection may live on other hosts (a hotel's own site, another airline).
Those are allowed as offer rows when the page was read and the seller passes the screen in
[trusted-sources.md](trusted-sources.md); they are never added to the search links.
