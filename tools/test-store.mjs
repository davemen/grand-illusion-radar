// The retention rule that keeps a broken source from draining the radar (Nov-Dec 2026:
// a missing browser errored every scan for 3 weeks and 577 listings aged out to 3).
import assert from 'node:assert/strict';
import { retainUnseen } from '../lib/store.mjs';

const now = Date.parse('2026-12-16T00:00:00Z');
const old = { source: 'ebay', lastSeen: '2026-11-01T00:00:00Z' };   // 45 days unseen
const recent = { source: 'ebay', lastSeen: '2026-12-10T00:00:00Z' };

assert.equal(retainUnseen(old, { ebay: { status: 'ok', raw: 40 } }, now), false, 'clean scan ages out old');
assert.equal(retainUnseen(recent, { ebay: { status: 'ok', raw: 40 } }, now), true, 'clean scan keeps recent');
assert.equal(retainUnseen(old, { ebay: { status: 'error', raw: 0 } }, now), true, 'errored source keeps all');
assert.equal(retainUnseen(old, { ebay: { status: 'empty', raw: 0 } }, now), true, 'empty source keeps all');
assert.equal(retainUnseen(old, { ebay: { status: 'ok', raw: 0 } }, now), true, 'zero results keeps all');
assert.equal(retainUnseen(old, { daytona: { status: 'ok', raw: 5 } }, now), true, 'unscanned source keeps all');
console.log('store retention: 6 passed');
