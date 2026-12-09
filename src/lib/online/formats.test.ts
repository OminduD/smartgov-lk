import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFormat } from './formats';

test('practice-screen format checks', () => {
  assert.equal(checkFormat('nic', '199610312345'), null);
  assert.equal(checkFormat('nic', '961234567V'), null);
  assert.equal(checkFormat('nic', '12345'), 'nic');
  assert.equal(checkFormat('phone', '0771234567'), null);
  assert.equal(checkFormat('phone', '077 123 4567'), 'phone');
  assert.equal(checkFormat('email', 'a.perera@example.com'), null);
  assert.equal(checkFormat('email', 'a.perera@'), 'email');
  assert.equal(checkFormat('date', '1996-10-31'), null);
  assert.equal(checkFormat('date', '31/02/1996'), 'date');
  assert.equal(checkFormat('postal', '10100'), null);
  assert.equal(checkFormat('index', '1234567'), null);
  assert.equal(checkFormat(undefined, 'anything'), null);
  assert.equal(checkFormat('nic', ''), null);
});
