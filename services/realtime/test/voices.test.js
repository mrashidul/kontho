import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { selectVoice } from '../src/voices.js';
import { sourceLocales } from '../src/google.js';
const voices = [
  { languageCodes: ['bn-BD'], name: 'bn-BD-Standard-A' },
  { languageCodes: ['bn-BD'], name: 'bn-BD-Neural2-A' },
  { languageCodes: ['ms-MY'], name: 'ms-MY-Wavenet-A' }
];
test('selects a voice for the requested target language', () => {
  assert.equal(selectVoice(voices, 'bn').name, 'bn-BD-Neural2-A');
  assert.equal(selectVoice(voices, 'ms').name, 'ms-MY-Wavenet-A');
});
test('rejects unsupported and mismatched voices', () => {
  assert.throws(() => selectVoice(voices, 'de'), /No available voice/);
  assert.throws(() => selectVoice(voices, 'bn', 'ms-MY-Wavenet-A'), /unavailable/);
});
test('uses a bounded speech-language candidate list', () => {
  assert.deepEqual(sourceLocales('auto', 'en-US,ms-MY,bn-BD'), ['en-US','ms-MY','bn-BD']);
  assert.deepEqual(sourceLocales('bn'), ['bn-BD']);
  assert.throws(() => sourceLocales('auto', 'en,ms,bn,hi'), /1–3/);
});
