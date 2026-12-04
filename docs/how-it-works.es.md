# Cómo funciona trip-scout

[English](how-it-works.md) | [Português](how-it-works.pt-BR.md) | Español

## El problema que resuelve

Pídele vuelos a un asistente y muchas veces recibes una tabla ordenada: aerolínea, horarios,
precio. Si el asistente no podía abrir un sitio de viajes, cada celda de esa tabla salió de su
memoria o de ningún lado. La tarifa no existe, el número de vuelo parece real, y te enteras al
momento de pagar.

Tres cosas vuelven difícil la búsqueda de viajes para un agente:

1. Los precios en vivo están en páginas que suelen rechazar lecturas automáticas (captcha,
   verificación de persona, error 403).
2. Es fácil equivocarse en un enlace de búsqueda, y un enlace mal armado abre otras fechas.
3. La oferta más barata de internet a veces ni siquiera es un boleto.

trip-scout responde a cada una con una regla que se puede comprobar, y pasa todo lo posible a
scripts para que el modelo tenga menos espacio para improvisar.

## El flujo

```mermaid
flowchart TD
    A[Mensaje del usuario] --> B{¿Quiere que se busquen<br>o comparen ofertas?}
    B -- no, pregunta simple --> C[Responde directo, sin archivos]
    B -- sí --> D{¿Origen, destino, fechas,<br>viajeros y tipo de búsqueda?}
    D -- falta algo --> E[Pregunta lo que falta<br>una vez y espera]
    E --> D
    D -- completo --> F[Escribe trip.json<br>los valores por defecto<br>quedan como supuestos]
    F --> G[build-links.mjs<br>valida y arma enlaces https<br>en sitios de la lista permitida]
    G --> H{Mejor forma de leer precios<br>en esta sesión}
    H -- navegador --> I[Nivel A: abre los enlaces<br>y lee las páginas de resultados]
    H -- herramienta de viajes conectada --> J[Nivel B: consulta la herramienta]
    H -- búsqueda y lectura web --> K[Nivel C: busca y lee páginas]
    H -- nada, o todo bloqueado --> L[Nivel D: no lee nada]
    I --> M[Marca cada fila:<br>verificado, citado o no verificado]
    J --> M
    K --> M
    L --> M
    M --> N{¿La oferta tiene<br>señales de fraude?}
    N -- sí --> O[No recomendada,<br>con los motivos]
    N -- no --> P[Tablas de ofertas y destacados]
    O --> Q[Escribe report.json]
    P --> Q
    Q --> R[render-report.mjs<br>revisa las reglas de honestidad,<br>genera Markdown y HTML]
    R --> S[make-pdf.mjs<br>imprime el HTML con un navegador local]
    S --> T[Resumen en el chat, unas 15 líneas,<br>con las rutas de los archivos]
```

## Preguntas: una ronda y luego valores por defecto

Cinco datos son esenciales: origen (cuando hay vuelo), destino, fechas, viajeros con la edad de
cada niño, y el tipo de búsqueda. Si falta alguno, la skill los pide todos en un solo mensaje y
espera. Si no falta ninguno, no pregunta nada.

Lo demás tiene valor por defecto: clase económica, cualquier número de escalas, una habitación,
sin maleta documentada. Cada valor por defecto entra en `trip.json` como supuesto y aparece al
inicio del informe. Así ves qué se decidió por ti.

## Los enlaces salen de un script

`build-links.mjs` recibe `trip.json` y devuelve un enlace por sitio. Hace tres trabajos que el
modelo no debe hacer a mano:

- Valida el viaje. Rechaza campos desconocidos, fechas imposibles o pasadas, códigos de aeropuerto
  mal escritos y cantidades negativas, y lista todos los problemas.
- Codifica lo que nadie arma a mano. Google Flights recibe la búsqueda como un protobuf en base64 dentro del
  parámetro `tfs`. El script trae un codificador pequeño, probado contra valores emitidos por
  Google.
- Mantiene los enlaces en su lugar. Los dominios son constantes. El texto del viajero se codifica y solo puede caer
  en un segmento de la ruta o en el valor de un parámetro. Una revisión final rechaza cualquier
  URL que no sea `https` en uno de los 21 dominios permitidos. Las pruebas pasan cadenas como
  `Lisboa"><script>` y `evil.com/` por todos los sitios y comprueban que el dominio nunca cambia.

Cada plantilla se abrió en un navegador el 03/12/2026 y está en
[providers.md](../skills/trip-scout/references/providers.md), con lo que mostró la página. Una
(Expedia) no se pudo confirmar porque el sitio pidió una verificación; queda apagada salvo que
pases `--include-unverified`. Los sitios de paquetes no aceptaron un enlace precargado que se
pudiera confirmar, así que el script entrega su página de búsqueda y lo avisa.

## Cuatro formas de leer un precio

| Nivel | La sesión tiene | Lo mejor que puede ser una fila |
|---|---|---|
| A | navegador | `verified` (verificado) |
| B | una herramienta de viajes que el usuario ya conectó | `verified` o `quoted` |
| C | búsqueda y lectura de páginas web | `verified` para la página del vendedor, `quoted` (citado) para fragmentos de búsqueda |
| D | nada de eso, o todos los sitios se negaron | `unverified` (no verificado) |

La skill nunca instala nada para subir de nivel y nunca esquiva un rechazo. Un sitio que muestra
captcha queda registrado como no leído, y su enlace sigue en el informe para que lo abras tú.

## Tres estados que el validador hace cumplir

- `verified`: el agente leyó ese precio en la página del vendedor o del buscador, en esta
  búsqueda, para estas fechas y estos viajeros.
- `quoted`: lo dijo otra fuente, o es un precio "desde".
- `unverified`: nadie leyó un precio. La fila tiene enlace y no tiene número.

`render-report.mjs` rechaza un informe en el que una fila no verificada trae precio, o trae un
monto en el título, en los detalles o en las notas (símbolo, código o nombre de moneda junto a un
número); en el que un destacado apunta a una fila no verificada; en el que una comparación usa una
fila que no es un total verificado, o mezcla monedas; o en el que el nivel dice "no se leyó nada"
y aun así una fila trae precio. Los scripts no generan un informe que falla esas revisiones.

La revisión lee lo que el informe declara. No puede saber si una fila marcada como `verified` se
leyó de verdad en una página, y un número sin moneda al lado, en una nota, pasa. Esas dos cosas
dependen de que el agente siga la skill.

## El filtro de fraude

Lo normal son los vendedores de la lista permitida y los sitios de las propias aerolíneas y
hoteles. Cualquier otro se revisa en un registro (Cadastur y consumidor.gov.br en Brasil, ATOL y
ABTA en el Reino Unido, la consulta de códigos de IATA) antes de aparecer como fila normal.

Una oferta con señal de alerta va a un bloque aparte, "no recomendadas", con los motivos: precio
muy por debajo de todas las demás lecturas, pago solo por transferencia a una persona, boleto
emitido con millas de un tercero, paquete promocional con fechas abiertas, empresa sin número de
registro, atención solo por aplicaciones de mensajería. Los motivos describen lo que se vio. La
skill no llama fraudulenta a ninguna empresa.

[trusted-sources.md](../skills/trip-scout/references/trusted-sources.md) trae la lista completa y
el caso de 123milhas en Brasil en 2023, a partir de páginas del gobierno y del tribunal que sí se
leyeron. Las páginas que no abrieron figuran ahí como no leídas.

## El informe

El modelo solo escribe `report.json`. Los scripts lo convierten en tres archivos:

- un Markdown, para aplicaciones de notas y para pegar en un mensaje;
- una página HTML: un solo archivo, CSS incluido, sin scripts y sin recursos remotos;
- un PDF impreso desde esa página con un Chrome, Chromium, Edge o Brave que ya esté en el equipo.

La página se diseñó primero para A4: portada con los datos del viaje, una franja con hasta tres
destacados, los supuestos y la leyenda de estados, una tabla por sección con el enlace "abrir
oferta" en cada fila, la comparación entre paquete y compra por separado, el bloque de ofertas no
recomendadas, las búsquedas listas, "antes de comprar" con la fuente de cada punto, y la lista de
páginas consultadas con la hora de cada lectura. Las etiquetas de estado cambian en el relleno y
en el borde, así que se leen en una impresión en blanco y negro. Una fila nunca se parte entre
dos páginas.

Hay un ejemplo completo en [docs/sample](sample/): [PDF](sample/sample-report.pdf),
[HTML](sample/sample-report.html), [Markdown](sample/sample-report.md). El ejemplo está en
portugués. Sus ofertas son ficticias y están marcadas así; los enlaces de búsqueda son la salida
real del script.

Si no hay navegador, `make-pdf.mjs` termina con el código 3 y la skill avisa que el HTML es el
mismo documento y se puede imprimir como PDF desde cualquier navegador.

## Lo que no hace

- No reserva, no paga, no inicia sesión y no llena formularios.
- No encuentra la tarifa más barata que existe. Informa la más barata que se leyó y dice qué
  sitios se leyeron.
- No responde de memoria sobre visas, salud o reglas legales. Cita una página oficial leída en la
  misma búsqueda, o dice que el punto no se revisó y da la fuente oficial.
- No mantiene los precios al día. El informe es una foto con fecha y hora.
