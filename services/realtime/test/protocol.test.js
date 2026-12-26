import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { language, parseMessage, text } from '../src/protocol.js';
test('validates client events', () => {
 assert.deepEqual(parseMessage('{"type":"ping"}'), {type:'ping'});
 assert.throws(() => parseMessage('bad'));
 assert.throws(() => parseMessage('{}'));
});
test('validates language and bounded text', () => {
 assert.equal(language('bn'), 'bn');
 assert.throws(() => language('../../secret'));
 assert.equal(text(' hello '), 'hello');
 assert.throws(() => text(' '));
});
