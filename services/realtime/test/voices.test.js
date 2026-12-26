import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { selectVoice } from '../src/voices.js';
const voices = [
  { Locale: 'bn-BD', ShortName: 'bn-BD-Standard', VoiceType: 'Standard' },
  { Locale: 'bn-BD', ShortName: 'bn-BD-NabanitaNeural', VoiceType: 'Neural' },
  { Locale: 'ms-MY', ShortName: 'ms-MY-YasminNeural', VoiceType: 'Neural' }
];
test('chooses a neural voice for the target language', () => {
  assert.equal(selectVoice(voices, 'bn').ShortName, 'bn-BD-NabanitaNeural');
  assert.equal(selectVoice(voices, 'ms').ShortName, 'ms-MY-YasminNeural');
});
test('rejects unsupported and mismatched voices', () => {
  assert.throws(() => selectVoice(voices, 'de'), /No available voice/);
  assert.throws(() => selectVoice(voices, 'bn', 'ms-MY-YasminNeural'), /unavailable/);
});
