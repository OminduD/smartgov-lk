import test from 'node:test';
import assert from 'node:assert/strict';
import { findService } from '@/src/data/services/registry';
import { allMandatoryAdded, itemStatus, listChangingQuestions, splitRequirements } from './status';
import type { Pack } from './types';

const passport = findService('passport-new')!.service;
const basePack = (over: Partial<Pack> = {}): Pack => ({
  id: 'p1', serviceId: 'passport-new', answers: {}, createdAt: '', updatedAt: '', documents: [], problems: [], letters: [], ...over,
});
const version = (status: Pack['documents'][number]['versions'][number]['status'], checkedAt?: string) => ({
  id: 'v1', blobKey: 'b', mime: 'image/jpeg', pageCount: 1, width: 10, height: 10, addedAt: '', status, checkedAt,
});

test('only list-changing questions are asked, and conditional items follow the answers', () => {
  assert.deepEqual(listChangingQuestions(passport).map((q) => q.id), ['marriedName', 'includeProfession']);
  const none = splitRequirements(passport, {});
  assert.ok(!none.shown.some((r) => r.id === 'req-passport-marriage'), 'unanswered yes/no defaults to no');
  assert.ok(none.hidden.some((r) => r.id === 'req-passport-marriage'));
  const married = splitRequirements(passport, { marriedName: 'yes' });
  assert.ok(married.shown.some((r) => r.id === 'req-passport-marriage'));
});

test('item status: todo → added → ok, and open problems win', () => {
  assert.equal(itemStatus(basePack(), 'req-passport-nic').kind, 'todo');
  const doc = { id: 'd1', requirementId: 'req-passport-nic', versions: [version('pending_review')], currentVersionId: 'v1' };
  assert.equal(itemStatus(basePack({ documents: [doc] }), 'req-passport-nic').kind, 'added');
  const ok = { ...doc, versions: [version('requirement_satisfied', '2026-12-08')] };
  assert.equal(itemStatus(basePack({ documents: [ok] }), 'req-passport-nic').kind, 'ok');
  const problem = { id: 'x', kind: 'unreadable' as const, severity: 'wrong' as const, title: '', explanation: '', fixSteps: [], requirementIds: ['req-passport-nic'], boxes: [], status: 'open' as const };
  assert.deepEqual(itemStatus(basePack({ documents: [ok], problems: [problem] }), 'req-passport-nic'), { kind: 'wrong', count: 1 });
  assert.equal(itemStatus(basePack({ documents: [ok], problems: [{ ...problem, status: 'fixed' }] }), 'req-passport-nic').kind, 'ok');
});

test('Check everything unlocks only when every mandatory shown item is added', () => {
  const { shown } = splitRequirements(passport, {});
  const docs = shown.map((r, i) => ({ id: `d${i}`, requirementId: r.id, versions: [version('pending_review')], currentVersionId: 'v1' }));
  assert.equal(allMandatoryAdded(basePack({ documents: docs.slice(1) }), shown), false);
  assert.equal(allMandatoryAdded(basePack({ documents: docs }), shown), true);
});
