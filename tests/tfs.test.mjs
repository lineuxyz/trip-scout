// The Google Flights `tfs` encoder against known-good values. The first three strings were issued by
// Google Flights itself (they are the fixtures of punitarani/fli, MIT); the rest were produced by
// fli's encoder for the same inputs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTfs, passengerKinds, PASSENGER_CODES } from '../skills/trip-scout/scripts/lib/tfs.mjs';

const oneAdult = { adults: 1, children: 0, infantsOnLap: 0, infantsInSeat: 0 };
const base = { from: 'JFK', to: 'LAX', depart: '2026-09-15', cabin: 'economy', passengers: oneAdult };

test('encodes a one-way economy search exactly as Google does', () => {
  assert.equal(buildTfs(base), 'CBwQAhoeEgoyMDI2LTA5LTE1agcIARIDSkZLcgcIARIDTEFYQAFIAXABmAEC');
});

test('encodes a non-stop filter', () => {
  assert.equal(buildTfs({ ...base, maxStops: 0 }), 'CBwQAhogEgoyMDI2LTA5LTE1KABqBwgBEgNKRktyBwgBEgNMQVhAAUgBcAGYAQI');
});

test('encodes a round trip as two segments with the trip type switched', () => {
  assert.equal(
    buildTfs({ ...base, return: '2026-09-19' }),
    'CBwQAhoeEgoyMDI2LTA5LTE1agcIARIDSkZLcgcIARIDTEFYGh4SCjIwMjYtMDktMTlqBwgBEgNMQVhyBwgBEgNKRktAAUgBcAGYAQE',
  );
});

test('encodes each cabin', () => {
  const later = { ...base, depart: '2030-09-15' };
  assert.equal(buildTfs({ ...later, cabin: 'business' }), 'CBwQAhoeEgoyMDMwLTA5LTE1agcIARIDSkZLcgcIARIDTEFYQAFIA3ABmAEC');
  assert.ok(buildTfs({ ...later, cabin: 'premium_economy' }).endsWith('QAFIAnABmAEC'));
  assert.ok(buildTfs({ ...later, cabin: 'first' }).endsWith('QAFIBHABmAEC'));
});

test('encodes a family: adults, child, lap infant and seat infant', () => {
  const passengers = { adults: 2, children: 1, infantsOnLap: 1, infantsInSeat: 1 };
  assert.equal(
    buildTfs({ ...base, depart: '2030-09-15', passengers }),
    'CBwQAhoeEgoyMDMwLTA5LTE1agcIARIDSkZLcgcIARIDTEFYQAFAAUACQANABEgBcAGYAQI',
  );
});

test('encodes a one-stop limit', () => {
  assert.equal(buildTfs({ ...base, depart: '2030-09-15', maxStops: 1 }), 'CBwQAhogEgoyMDMwLTA5LTE1KAFqBwgBEgNKRktyBwgBEgNMQVhAAUgBcAGYAQI');
});

test('lap infants are code 3 and seat infants code 4', () => {
  assert.equal(PASSENGER_CODES.infant_on_lap, 3);
  assert.equal(PASSENGER_CODES.infant_in_seat, 4);
  assert.deepEqual(passengerKinds({ adults: 1, children: 0, infantsOnLap: 1, infantsInSeat: 0 }), [1, 3]);
});

test('the output is unpadded base64url', () => {
  for (const cabin of ['economy', 'premium_economy', 'business', 'first']) {
    assert.match(buildTfs({ ...base, cabin, return: '2026-09-19', maxStops: 2 }), /^[A-Za-z0-9_-]+$/);
  }
});

test('refuses input that is not an airport code, a date or a known cabin', () => {
  assert.throws(() => buildTfs({ ...base, from: 'evil.com/' }));
  assert.throws(() => buildTfs({ ...base, to: 'la' }));
  assert.throws(() => buildTfs({ ...base, depart: '15/09/2026' }));
  assert.throws(() => buildTfs({ ...base, cabin: 'throne' }));
  assert.throws(() => buildTfs({ ...base, passengers: { ...oneAdult, adults: 0 } }));
});
