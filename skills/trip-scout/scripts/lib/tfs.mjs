// Encoder for the Google Flights `tfs` URL parameter (a small protobuf message, base64url, unpadded).
// Zero dependencies. Field layout learned from punitarani/fli (fli-js/src/search/proto.ts, MIT) and
// AWeirdDev/flights (fast_flights/pb/flights.proto, MIT); the test vectors in tests/tfs.test.mjs are
// tokens Google itself issued, as captured in fli's test suite.
//
// Message layout (only what a plain search needs):
//   1: 28 (varint)   2: 2 (varint)
//   3: segment, repeated { 2: "YYYY-MM-DD"  5: max stops (0 = non-stop)  13: {1: 1, 2: "IATA"}  14: {1: 1, 2: "IATA"} }
//   8: passenger kind, repeated (1 adult, 2 child, 3 infant on lap, 4 infant in own seat)
//   9: cabin (1 economy, 2 premium economy, 3 business, 4 first)
//   14: 1   19: trip type (1 round trip, 2 one way)

const WIRE_VARINT = 0;
const WIRE_BYTES = 2;
const MAX_PASSENGERS = 9;

export const CABIN_CODES = Object.freeze({ economy: 1, premium_economy: 2, business: 3, first: 4 });
export const PASSENGER_CODES = Object.freeze({ adult: 1, child: 2, infant_on_lap: 3, infant_in_seat: 4 });

const AIRPORT_RE = /^[A-Z]{3}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function varint(value) {
  if (!Number.isInteger(value) || value < 0) throw new RangeError(`varint needs a non-negative integer, got ${value}`);
  const bytes = [];
  let rest = value;
  do {
    const low = rest % 128;
    rest = Math.floor(rest / 128);
    bytes.push(rest > 0 ? low | 0x80 : low);
  } while (rest > 0);
  return bytes;
}

const tag = (field, wire) => varint(field * 8 + wire);
const varintField = (field, value) => [...tag(field, WIRE_VARINT), ...varint(value)];
const bytesField = (field, payload) => [...tag(field, WIRE_BYTES), ...varint(payload.length), ...payload];
const ascii = (text) => [...Buffer.from(text, 'ascii')];

function airportField(field, code) {
  if (!AIRPORT_RE.test(code)) throw new RangeError(`airport code must be three capital letters, got "${code}"`);
  return bytesField(field, [...varintField(1, 1), ...bytesField(2, ascii(code))]);
}

/** One flight segment (origin, destination, date, optional stop ceiling) as protobuf bytes. */
export function encodeSegment({ from, to, date, maxStops = null }) {
  if (!DATE_RE.test(date)) throw new RangeError(`date must be YYYY-MM-DD, got "${date}"`);
  if (maxStops !== null && (!Number.isInteger(maxStops) || maxStops < 0 || maxStops > 2)) {
    throw new RangeError(`maxStops must be 0, 1, 2 or null, got ${maxStops}`);
  }
  const body = [
    ...bytesField(2, ascii(date)),
    // null leaves the field out; writing 0 would pin the search to non-stop flights.
    ...(maxStops === null ? [] : varintField(5, maxStops)),
    ...airportField(13, from),
    ...airportField(14, to),
  ];
  return bytesField(3, body);
}

/** Passenger kinds in the order Google writes them: adults, children, lap infants, seat infants. */
export function passengerKinds({ adults = 1, children = 0, infantsOnLap = 0, infantsInSeat = 0 } = {}) {
  const counts = [
    [PASSENGER_CODES.adult, adults], [PASSENGER_CODES.child, children],
    [PASSENGER_CODES.infant_on_lap, infantsOnLap], [PASSENGER_CODES.infant_in_seat, infantsInSeat],
  ];
  for (const [, count] of counts) {
    if (!Number.isInteger(count) || count < 0) throw new RangeError(`passenger counts must be non-negative integers, got ${count}`);
  }
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  if (total < 1 || total > MAX_PASSENGERS) throw new RangeError(`1 to ${MAX_PASSENGERS} passengers, got ${total}`);
  if (adults < 1) throw new RangeError('at least one adult is required');
  if (infantsOnLap > adults) throw new RangeError('one lap infant per adult at most');
  return counts.flatMap(([code, count]) => Array(count).fill(code));
}

/**
 * Build the `tfs` value for a one-way or round-trip search.
 * @param {{from: string, to: string, depart: string, return?: string|null, maxStops?: number|null,
 *          cabin?: keyof typeof CABIN_CODES, passengers?: object}} query
 */
export function buildTfs({ from, to, depart, return: returnDate = null, maxStops = null, cabin = 'economy', passengers = {} }) {
  const cabinCode = CABIN_CODES[cabin];
  if (!cabinCode) throw new RangeError(`unknown cabin "${cabin}"`);
  const segments = [
    ...encodeSegment({ from, to, date: depart, maxStops }),
    ...(returnDate ? encodeSegment({ from: to, to: from, date: returnDate, maxStops }) : []),
  ];
  const payload = [
    ...varintField(1, 28),
    ...varintField(2, 2),
    ...segments,
    ...passengerKinds(passengers).flatMap((kind) => varintField(8, kind)),
    ...varintField(9, cabinCode),
    ...varintField(14, 1),
    ...varintField(19, returnDate ? 1 : 2),
  ];
  return Buffer.from(payload).toString('base64url');
}
