import { selectVoice } from './voices.js';
import { text } from './protocol.js';
const timeout = 12000;
async function checked(response, name) {
  if (!response.ok) throw new Error(`${name} failed (${response.status})`);
  return response;
}
export async function translate(sourceText, target, source) {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!key) throw new Error('Translation provider is not configured');
  const body = { q: text(sourceText), target, format: 'text' };
  if (source && source !== 'multi') body.source = source;
  const response = await checked(await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout)
  }), 'Translation');
  const payload = await response.json();
  const translated = payload.data?.translations?.[0]?.translatedText;
  if (!translated) throw new Error('Translation provider returned no text');
  return { text: decodeEntities(translated), language: payload.data.translations[0].detectedSourceLanguage || source };
}
function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, (_, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return {amp:'&', lt:'<', gt:'>', quot:'\"', apos:"'"}[entity.toLowerCase()];
  });
}
let voiceCache;
let voiceCacheUntil = 0;
export async function availableVoices() {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('Voice provider is not configured');
  if (voiceCache && Date.now() < voiceCacheUntil) return voiceCache;
  const response = await checked(await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
    headers: { 'Ocp-Apim-Subscription-Key': key }, signal: AbortSignal.timeout(timeout)
  }), 'Voice list');
  const voices = await response.json();
  if (!Array.isArray(voices)) throw new Error('Voice provider returned an invalid list');
  voiceCache = voices; voiceCacheUntil = Date.now() + 3600000;
  return voices;
}
export async function synthesize(sourceText, target, preferredVoice) {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('Voice provider is not configured');
  const voice = selectVoice(await availableVoices(), target, preferredVoice);
  const escaped = text(sourceText).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  const ssml = `<speak version="1.0" xml:lang="${voice.Locale}"><voice name="${voice.ShortName}">${escaped}</voice></speak>`;
  const response = await checked(await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3' },
    body: ssml, signal: AbortSignal.timeout(timeout)
  }), 'Voice synthesis');
  return Buffer.from(await response.arrayBuffer());
}
