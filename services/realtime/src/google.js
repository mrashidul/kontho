import speech from '@google-cloud/speech';
import { v3 as translateV3 } from '@google-cloud/translate';
import textToSpeech from '@google-cloud/text-to-speech';
import { text } from './protocol.js';
import { selectVoice } from './voices.js';

const localeDefaults = { en: 'en-US', bn: 'bn-BD', ms: 'ms-MY', id: 'id-ID', hi: 'hi-IN', ar: 'ar-SA', zh: 'cmn-Hans-CN', ta: 'ta-IN', ur: 'ur-PK' };
export function sourceLocales(source, configured = process.env.GOOGLE_STT_LANGUAGES || 'en-US,ms-MY,bn-BD') {
  if (source !== 'auto') return [localeDefaults[source] || source];
  const candidates = configured.split(',').map(value => value.trim()).filter(Boolean);
  if (!candidates.length || candidates.length > 3) throw new Error('Configure 1–3 candidate speech languages');
  return candidates;
}
function clientOptions() {
  const raw = process.env.GOOGLE_CREDENTIALS_JSON;
  if (!raw) return {};
  return { credentials: JSON.parse(raw) };
}
let speechClient, translationClient, voiceClient;
const speechService = () => speechClient ||= new speech.SpeechClient(clientOptions());
const translationService = () => translationClient ||= new translateV3.TranslationServiceClient(clientOptions());
const voiceService = () => voiceClient ||= new textToSpeech.TextToSpeechClient(clientOptions());

export function startRecognition(source, onResult, onError, onEnd) {
  const locales = sourceLocales(source);
  const stream = speechService().streamingRecognize({
    config: {
      encoding: 'LINEAR16', sampleRateHertz: 16000, audioChannelCount: 1,
      languageCode: locales[0], alternativeLanguageCodes: locales.slice(1),
      enableAutomaticPunctuation: true
    },
    interimResults: true
  });
  stream.on('data', response => {
    for (const result of response.results || []) {
      const transcript = result.alternatives?.[0]?.transcript?.trim();
      if (!transcript) continue;
      onResult({text:transcript, isFinal:!!result.isFinal, language:result.languageCode || locales[0], stability:result.stability});
    }
  });
  stream.on('error', onError);
  stream.on('end', onEnd);
  return { write(buffer) { stream.write({audioContent:buffer}); }, close() { stream.end(); } };
}
export async function translate(sourceText, target, source) {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (!project) throw new Error('Google Cloud project is not configured');
  const request = {
    parent: `projects/${project}/locations/global`, contents: [text(sourceText)],
    mimeType: 'text/plain', targetLanguageCode: target
  };
  if (source && source !== 'auto') request.sourceLanguageCode = source.split('-')[0];
  const [response] = await translationService().translateText(request);
  const item = response.translations?.[0];
  if (!item?.translatedText) throw new Error('Translation provider returned no text');
  return {text:item.translatedText, language:item.detectedLanguageCode || source};
}
let voiceCache;
let voiceCacheUntil = 0;
export async function availableVoices() {
  if (voiceCache && Date.now() < voiceCacheUntil) return voiceCache;
  const [response] = await voiceService().listVoices({});
  voiceCache = response.voices || [];
  voiceCacheUntil = Date.now() + 3600000;
  return voiceCache;
}
export async function synthesize(sourceText, target, preferredVoice) {
  const voice = selectVoice(await availableVoices(), target, preferredVoice);
  const [response] = await voiceService().synthesizeSpeech({
    input: {text:text(sourceText)},
    voice: {languageCode:voice.languageCodes[0], name:voice.name},
    audioConfig: {audioEncoding:'MP3'}
  });
  if (!response.audioContent) throw new Error('Voice provider returned no audio');
  return Buffer.from(response.audioContent);
}
