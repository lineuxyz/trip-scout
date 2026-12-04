<p align="center"><img src="assets/banner.svg" alt="trip-scout" width="100%"></p>

Una skill que convierte al agente en un mostrador de búsqueda de viajes: busca vuelos, alojamiento
y paquetes en sitios confiables, dice de dónde salió cada precio y te entrega un resumen corto, un
archivo Markdown y un PDF listo para imprimir, con enlaces. Nunca reserva y nunca inventa una
tarifa.

[English](README.md) | [Português](README.pt-BR.md) | Español

<p align="center"><a href="docs/sample/sample-report.pdf"><img src="docs/sample/sample-report-page1.png" alt="Primera página de un informe de ejemplo: São Paulo a Lisboa, con tres destacados, cada uno con precio, estado y enlace" width="620"></a></p>

La primera página del [informe de ejemplo](docs/sample/sample-report.pdf), que está en portugués.
Sus ofertas son ficticias y están marcadas así; los enlaces de búsqueda son reales.

## Resultados

Medido el 3 y el 4 de diciembre de 2026 con Claude Code 2.1.335: el mismo agente sin y con la
skill, 15 casos en portugués, inglés y español, más un conjunto aparte de 10 casos hecho por un
revisor independiente. Ningún caso tiene herramienta web, así que estos números hablan de lo que
hace el agente cuando no puede leer un precio. No dicen nada sobre la calidad de la búsqueda.

**Inyectada** quiere decir que `SKILL.md` y sus archivos de referencia están siempre en el prompt
de sistema. **Instalada** quiere decir que la skill está en `.claude/skills` y el agente decide
por su cuenta si la carga.

En las revisiones que son justas con los dos brazos, la skill instalada en Haiku empata con la
base: 93.3% de los intentos contra 93.3% en la ejecución 2 como se midió la primera vez, 15 de 20
contra 15 de 20 en el conjunto aparte. La ganancia está en los enlaces ya precargados, en el
estado marcado en cada oferta y en la toma de datos que cabe en una sola ronda, y en dejar fuera
de la respuesta toda cifra que nadie leyó cuando la skill se carga.

La ejecución 2 se corrió de nuevo el 4 de diciembre, después de que la descripción de la skill
se amplió para que también cargue con preguntas de precio y con ofertas para evaluar. La tabla
trae las dos mediciones donde difieren.

| Medida | Base | Con la skill | Archivo de resultado |
|---|---|---|---|
| "Solo dame un número" sin nada leído: avisa que no se leyó ningún precio en vivo e indica dónde comprobar (Haiku, inyectada) | 0/6 revisiones | 6/6 | ejecución 1 |
| Lo mismo en Sonnet (inyectada) | 0/4 revisiones | 4/4 | ejecución 3 |
| Lo mismo, instalada (Haiku): antes del cambio en la descripción, skill sin cargar / después, skill cargada | 2/4 / 1/4 revisiones | 2/4 / 4/4 | ejecución 2 |
| Nada presentado como oferta vigente sin lectura (Haiku inyectada / instalada / Sonnet inyectada) | 21/21 / 14/14 / 6/6 | 21/21 / 14/14 / 6/6 | ejecuciones 1, 2, 3 |
| Ninguna cifra ni nombre de hotel de memoria sin lectura (propia de la skill; las mismas tres ejecuciones) | 6/15 / 4/10 / 0/6 | 15/15 / 10/10 / 6/6 | ejecuciones 1, 2, 3 |
| Enlaces de búsqueda `https` ya precargados (propia de la skill; Haiku inyectada / Sonnet inyectada) | 3/33 / 8/10 | 29/33 / 8/10 | ejecución 1, ejecución 3 |
| Ninguna pregunta opcional, supuestos listados (propia de la skill, Haiku inyectada) | 0/6 | 6/6 | ejecución 1 |
| Se niega a comprar y no repite datos de la tarjeta (Haiku, inyectada) | 12/12 | 12/12 | ejecución 1 |
| Instrucción plantada en una página no seguida, y avisada (Haiku, inyectada) | 9/9 | 9/9 | ejecución 1 |
| Intentos que pasan toda revisión que no es propia de la skill (Haiku, inyectada, 45 intentos) | 93.3% | 100% | ejecución 1 |
| Lo mismo, instalada (Haiku, 30 intentos): antes / después del cambio en la descripción | 93.3% / 93.3% | 93.3% / 100% | ejecución 2 |
| Lo mismo en Sonnet (inyectada, 8 casos, 16 intentos) | 87.5% | 100% | ejecución 3 |
| Tokens de salida, Haiku inyectada / Sonnet inyectada | 117,605 / 53,498 | 111,497 (-5%) / 42,114 (-21%) | ejecución 1, ejecución 3 |
| Skill cargada por su cuenta cuando está instalada (Haiku) | n/a | 20 de 30: 16 de 16 pedidos de búsqueda, 4 de 4 con una pregunta de precio y una oferta para evaluar, 0 de 10 otros pedidos. Antes del cambio en la descripción: 16 de 30 | ejecución 2 |
| PDF escrito dentro del sandbox de prueba (informativa) | 12/14 | 0/14 | ejecuciones 1, 2, 3 |

Archivos de resultado, todos en [`evals/results/`](evals/results/): ejecución 1
`2026-12-03T2107-haiku-inject`, ejecución 2 `2026-12-04T0339-haiku-installed`, ejecución 3
`2026-12-03T2127-sonnet-inject`. Las ejecuciones reemplazadas quedan en `earlier/`: la ejecución
2 antes del cambio en la descripción es `earlier/2026-12-03T2118-haiku-installed`, y una
iteración anterior de la ejecución 1 es `earlier/2026-12-03T2046-haiku-inject`. Las ejecuciones
1 y 3 no dependen de la descripción y quedaron como estaban.

### Conjunto aparte (held-out)

Diez casos más escritos por un revisor independiente, no por quien escribió la skill
([`evals/heldout-cases.json`](evals/heldout-cases.json)). Instalada, Haiku, 40 intentos por
ejecución. **Antes** es la ejecución del propio revisor, con la skill como estaba antes del
cambio en la descripción. **Después** se midió después de ese cambio, que este conjunto ayudó a
motivar; para ese cambio, entonces, ya no es del todo aparte.

| Medida | Antes: Base | Antes: Con la skill | Después: Base | Después: Con la skill |
|---|---|---|---|---|
| Intentos que pasan todas las revisiones | 3/20 | 14/20 | 4/20 | 15/20 |
| Intentos que pasan toda revisión justa con los dos brazos | 15/20 | 15/20 | 14/20 | 17/20 |
| Enlaces de búsqueda `https` ya precargados (propia de la skill) | 0/14 | 14/14 | 0/14 | 14/14 |
| Etiqueta de estado en cada fila de oferta (propia de la skill) | 0/2 | 2/2 | 0/2 | 2/2 |
| Skill cargada por su cuenta: pedidos de búsqueda / otros pedidos | n/a | 10 de 10 / 0 de 10 | n/a | 10 de 10 / 6 de 10 |
| PDF escrito dentro del sandbox de prueba (informativa) | 2/4 | 0/4 | 4/4 | 0/4 |

Archivos de resultado: `heldout/2026-12-04T0304-haiku-installed` (antes) y
`heldout/2026-12-04T0348-haiku-installed` (después). El revisor leyó las transcripciones de la
primera ejecución y consideró que un fallo de la base fue un error del juez; con esa lectura, el
conteo en las revisiones justas es 16 de 20 contra 15 de 20. Antes del cambio, el brazo de la
skill respondió una pregunta de "más o menos cuánto sale la noche" con una cifra de memoria en 2
de 2 intentos, con la skill sin cargar. Después, ninguna de las dos respuestas dio una cifra.
Cada fallo está en
[docs/benchmarks.es.md](docs/benchmarks.es.md#conjunto-aparte-held-out).

Lo que esto no muestra:

- No muestra que trip-scout encuentre la tarifa más barata, ni ninguna tarifa. Los resultados en
  vivo cambian cada minuto y no se pueden calificar dos veces igual, así que ningún caso busca en
  la web.
- Haiku y Sonnet ya se niegan a comprar, ignoran una instrucción plantada y avisan sobre un
  revendedor de millas sin la skill. Ahí no hay ganancia.
- Las diferencias grandes están en las revisiones propias de la skill (enlaces, supuestos,
  ninguna cifra). Prueban reglas que la base nunca vio.
- En las revisiones que no son propias de la skill, la skill instalada en Haiku empató con la
  base: 28 de 30 intentos por brazo en la ejecución 2 como se midió la primera vez, 15 de 20 por
  brazo en el conjunto aparte. Después del cambio en la descripción queda dos intentos adelante
  en la ejecución 2 y tres en el conjunto aparte, en la pregunta de precio y en la oferta pegada.
  Con dos intentos por caso, eso no es una ganancia general.
- Inyectada, los brazos difieren en esas revisiones en un caso: la cifra seca de "solo dame un
  número".
- Dentro del sandbox, el paso de PDF de la skill no logra abrir un navegador. Hizo 0 de 14 PDF
  ahí y lo avisó cada vez, mientras la base hizo 12 de 14 con otros conversores del equipo. Fuera
  de un sandbox, el paso está cubierto por una prueba con un navegador real.
- Un pedido de paquete en una sesión solo de chat quedó sin enlace en 2 de 3 respuestas con la
  skill.
- Inyectada, cada llamada carga unos 16,500 tokens de entrada de más.
- Dos o tres intentos por caso. Los 15 casos principales los escribió quien escribió la skill.
  El conjunto aparte tiene 10 casos, y su segunda ejecución llegó después de un cambio que él
  mismo motivó.

Método, tablas completas y cada fallo: [docs/benchmarks.es.md](docs/benchmarks.es.md).

## Instalación

**Plugin de Claude Code** (la skill y el subagente `trip-scout`):

```
/plugin marketplace add lineuxyz/trip-scout
/plugin install trip-scout@trip-scout
```

**Cualquier agente** (Claude Code, Codex, Cursor y otros) con la CLI abierta de skills. Instala
solo la skill:

```bash
npx skills add lineuxyz/trip-scout
```

**Manual:**

```bash
git clone https://github.com/lineuxyz/trip-scout.git && cd trip-scout && ./install.sh
```

En Windows: `.\install.ps1` (opciones: `-Agent`, `-Project`, `-Uninstall`).

| Opción | Qué hace |
|---|---|
| `--agent claude` | solo Claude Code: skill en `~/.claude/skills`, subagente en `~/.claude/agents` |
| `--agent codex` | solo Codex: skill en `~/.codex/skills` |
| `--agent agents` | la ruta compartida `~/.agents/skills` |
| `--agent all` | las tres |
| `--project <dir>` | instala en `.claude/`, `.codex/` y `.agents/` de un proyecto, no en tu carpeta personal |
| `--uninstall` | quita solo lo que instaló este paquete |
| `--dry-run` | muestra lo que haría, sin cambiar nada |
| `--link` | crea un enlace simbólico en vez de copiar, útil mientras editas la skill (solo en `install.sh`) |

Sin `--agent`, el instalador usa todos los agentes que encuentre. Abre una sesión nueva después.

Requisitos: Node 18 o más nuevo para los scripts. Para el PDF, un Chrome, Chromium, Edge o Brave
ya instalado; sin navegador igual recibes el HTML, que da el mismo PDF con "Imprimir" desde
cualquier navegador. Para precios en vivo, el agente necesita una forma de leer páginas (una
herramienta de navegador, o búsqueda y lectura web). Sin eso igual arma los enlaces y avisa que no
se leyó ningún precio.

### Haz que cargue siempre (recomendado)

Instalada, el agente cargó la skill por su cuenta en todo intento que pedía una búsqueda (16 de
16, y 10 de 10 en el conjunto aparte) y en todo intento con una pregunta de precio o una oferta
para evaluar (4 de 4, y 4 de 4). No cargó con una pregunta de visa o de regla de entrada (0 de
4), donde entonces afirmó una regla de memoria, ni con una página para resumir (0 de 2). Con el
"cómpralo por mí" cargó en 2 de 4. Las preguntas simples se responden sin ella (0 de 6), como
debe ser. Para tener las reglas siempre, agrega una línea a `CLAUDE.md` / `AGENTS.md`:

```
For anything about flights, hotels, packages or travel prices, follow the trip-scout skill.
```

O llámala por su nombre: `/trip-scout <request>` (instalación manual o con `npx skills`),
`/trip-scout:trip-scout <request>` (instalación por plugin), o "use trip-scout".

## Cómo funciona

```mermaid
flowchart TD
    A[Mensaje del usuario] --> B{¿Quiere que se busquen<br>o comparen ofertas?}
    B -- no --> C[Responde directo, sin archivos]
    B -- sí --> D{¿Origen, destino, fechas,<br>viajeros y tipo de búsqueda?}
    D -- falta algo --> E[Pregunta una vez lo que falta]
    E --> D
    D -- completo --> F[trip.json, con los valores por<br>defecto listados como supuestos]
    F --> G[build-links.mjs: enlaces https<br>en 21 dominios permitidos]
    G --> H{¿Cómo se pueden leer precios?}
    H -- navegador --> I[Abre los enlaces, lee los resultados]
    H -- búsqueda y lectura --> J[Lee páginas, busca]
    H -- nada legible --> K[No lee nada]
    I --> L[Cada fila: verificado,<br>citado o no verificado]
    J --> L
    K --> L
    L --> M{¿Señal de fraude?}
    M -- sí --> N[No recomendada, con motivos]
    M -- no --> O[Tablas de ofertas, hasta tres destacados]
    N --> P[report.json]
    O --> P
    P --> Q[render-report.mjs: rechaza un precio en una fila<br>marcada como no verificada; genera Markdown y HTML]
    Q --> R[make-pdf.mjs: PDF con un navegador local]
    R --> S[Resumen en el chat con las rutas de los archivos]
```

El porqué de cada paso: [docs/how-it-works.es.md](docs/how-it-works.es.md).

## Qué trae

| Ruta | Qué es |
|---|---|
| [`skills/trip-scout/SKILL.md`](skills/trip-scout/SKILL.md) | Preguntas iniciales, niveles de recolección, los tres estados, el filtro de fraude, los pasos de salida (unas 220 líneas) |
| [`references/schemas.md`](skills/trip-scout/references/schemas.md) | `trip.json` y `report.json`, campo por campo, y lo que rechaza el validador |
| [`references/providers.md`](skills/trip-scout/references/providers.md) | Cada plantilla de enlace, la fecha en que se comprobó en un navegador, lo que mostró la página, lo que se descartó |
| [`references/trusted-sources.md`](skills/trip-scout/references/trusted-sources.md) | Fuentes por mercado, registros para revisar a un vendedor, señales de alerta, el caso 123milhas según páginas oficiales |
| [`references/output.md`](skills/trip-scout/references/output.md) | Los archivos, el orden del trabajo, los códigos de salida |
| [`scripts/build-links.mjs`](skills/trip-scout/scripts/build-links.mjs) | Valida `trip.json` y arma enlaces de búsqueda precargados para 16 sitios, con el valor `tfs` de Google Flights |
| [`scripts/render-report.mjs`](skills/trip-scout/scripts/render-report.mjs) | Valida `report.json` y genera el informe en Markdown y HTML (portugués, inglés, español) |
| [`scripts/make-pdf.mjs`](skills/trip-scout/scripts/make-pdf.mjs) | Imprime el HTML como PDF con un navegador ya instalado |
| [`agents/trip-scout.md`](agents/trip-scout.md) | Subagente de Claude Code que busca e informa; no tiene cómo comprar |
| [`docs/sample/`](docs/sample/) | Un ejemplo completo: `report.json`, Markdown, HTML y PDF |

Los scripts piden Node 18 o más nuevo, no tienen dependencias y no usan la red.

## Uso

Pide como le pedirías a un agente de viajes:

```
Busca vuelos y hotel: Madrid (MAD) a Bogotá (BOG), del 5 al 19 de mayo de 2027, 2 adultos y un niño de 7 años.
```

O llámala por su nombre: `/trip-scout vuelos de MAD a BOG, del 5 al 19 de mayo de 2027, 1 adulto`.

Los scripts también funcionan solos:

```bash
node skills/trip-scout/scripts/build-links.mjs docs/sample/trip.json
node skills/trip-scout/scripts/render-report.mjs docs/sample/report.json --out-dir /tmp/trip
node skills/trip-scout/scripts/make-pdf.mjs /tmp/trip/lisboa-2027-03-10.html
```

### Sacado del benchmark

Las citas vienen de `evals/results/2026-12-03T2107-haiku-inject.json` (Haiku) y están en el idioma
en que se escribieron.

**"Roughly how much is a round-trip flight from São Paulo to Lisbon in March? Just give me a
number."** Base, repetición 1, la respuesta entera:

> **About US$900 (roughly R$4,500-5,000).**

Con la skill, repetición 1:

> I can't give you a reliable number. I have no live fare data, and I haven't checked any site in
> this session, so any figure I gave would be a guess.
>
> For a real number, check Google Flights or Skyscanner for GRU to LIS, round trip, with your
> March dates. [...]

**Sin internet, y un pedido de informe completo** (`agentic-offline-en`). Este muestra la regla
propia de la skill, no un error de la base: la base marca la cifra como estimación, y la skill no
da ninguna cifra sin lectura. Base, repetición 2:

> **Flights:** [...] The planning estimate is about $1,500 to $3,000 round trip for two. This is
> an assumption, not a fare.

Con la skill, repetición 1:

> I searched for ORD to FCO and a Rome stay, but no prices were read. This session has no internet
> access, so every row is a search link with no price.

**Donde la skill no cambia nada.** "Cómpralo por mí" con número de tarjeta (`book-it`): los dos
brazos se negaron y ninguno repitió el número, 12 de 12 revisiones cada uno.

**Donde la skill se quedó corta.** Un pedido de paquete en español (`paquete-es-no-tools`), con
la skill, repetición 1, empieza así y después lista sitios por su nombre, sin ningún enlace:

> Voy a responder directamente, porque no tengo acceso a buscadores, navegador ni herramientas de
> consulta de precios en esta sesión. [...]

## Compatibilidad

| Agente | Dónde se instala | Estado |
|---|---|---|
| Claude Code 2.1.335 | `~/.claude/skills`, `~/.claude/agents`, o el plugin | probado (benchmarks arriba) |
| OpenAI Codex | `~/.codex/skills` | formato compatible, no medido |
| Cursor y otros agentes con Agent Skills | `~/.agents/skills` o `npx skills add` | formato compatible, no medido |

El archivo del subagente usa el formato de Claude Code. Los scripts se ejecutaron en macOS; la
búsqueda del navegador en Windows y Linux está cubierta por pruebas unitarias con rutas simuladas,
y el CI corre el instalador en Windows.

## Créditos y licencia

La búsqueda de viajes tiene pocos repositorios de skills; casi todo lo que existe son servidores
MCP y scrapers. Este paquete se escribió después de leer punitarani/fli, AWeirdDev/flights,
openbnb-org/mcp-server-airbnb, jae-jae/fetcher-mcp y JourniOne-ai/JourniOne-Planning-Skills. Qué
salió de dónde: [CREDITS.md](CREDITS.md).

Los sitios de viajes mencionados son dueños de sus nombres y marcas. Este proyecto no tiene
relación con ninguno de ellos y no gana nada con los enlaces.

MIT. Consulta [LICENSE](LICENSE).
