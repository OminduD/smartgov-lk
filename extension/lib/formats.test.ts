import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFormat, guessKind, isValidCalendarDate } from './formats.js';

test('NIC accepts the old and new formats only', () => {
  for (const ok of ['961234567V', '961234567v', '961234567X', '199612345678']) assert.equal(checkFormat('nic', ok), null, ok);
  for (const bad of ['96123456V', '961234567', '1996123456789', '961234567Z', 'ABC']) assert.equal(checkFormat('nic', bad)?.severity, 'error', bad);
});

test('phone accepts 0 + 9 digits or +94 + 9 digits', () => {
  for (const ok of ['0771234567', '0112345678', '+94771234567']) assert.equal(checkFormat('phone', ok), null, ok);
  for (const bad of ['771234567', '077123456', '+9477123456', '94771234567', '077-123-4567']) assert.equal(checkFormat('phone', bad)?.kind, 'phone', bad);
});

test('dates must exist on the calendar', () => {
  for (const ok of ['1996-04-12', '2000-02-29', '12/04/1996', '29.02.2024']) assert.equal(isValidCalendarDate(ok), true, ok);
  for (const bad of ['1996-02-30', '1900-02-29', '2023-02-29', '1996-13-01', '31/04/1996', '12-04-96', 'tomorrow', '1850-01-01']) {
    assert.equal(isValidCalendarDate(bad), false, bad);
  }
  assert.equal(checkFormat('date', '1996-02-30')?.severity, 'error');
  assert.equal(checkFormat('date', '1996-04-12'), null);
});

test('postal code, email and full name', () => {
  assert.equal(checkFormat('postal_code', '10100'), null);
  assert.equal(checkFormat('postal_code', '1010')?.severity, 'error');
  assert.equal(checkFormat('email', 'a.perera@example.com'), null);
  for (const bad of ['a.perera@', 'a perera@example.com', 'a@example', '@example.com']) assert.equal(checkFormat('email', bad)?.severity, 'error', bad);
  assert.equal(checkFormat('full_name', 'Anura Bandara Perera'), null);
  assert.equal(checkFormat('full_name', 'A.B. Perera 2')?.severity, 'warning');
});

test('empty values and unchecked kinds never show a problem', () => {
  assert.equal(checkFormat('nic', '   '), null);
  assert.equal(checkFormat('address', '12/3 Temple Road'), null);
  assert.equal(checkFormat('text', 'anything'), null);
});

test('local kind guesses use the input type, then the label in any of the three languages', () => {
  assert.equal(guessKind('Contact', 'email'), 'email');
  assert.equal(guessKind('Anything', 'tel'), 'phone');
  assert.equal(guessKind('NIC number'), 'nic');
  assert.equal(guessKind('ජාතික හැඳුනුම්පත් අංකය'), 'nic');
  assert.equal(guessKind('Mobile number'), 'phone');
  assert.equal(guessKind('Postal code'), 'postal_code');
  assert.equal(guessKind('Date of birth'), 'date');
  assert.equal(guessKind('Full name'), 'full_name');
  assert.equal(guessKind('முழுப் பெயர்'), 'full_name');
  assert.equal(guessKind('Address'), 'text');
});
