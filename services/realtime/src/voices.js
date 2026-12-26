export function selectVoice(voices, targetLanguage, preferredVoice) {
  const code = targetLanguage.toLowerCase();
  const eligible = voices.filter(voice => {
    const locale = String(voice.Locale || '').toLowerCase();
    return locale === code || locale.startsWith(`${code}-`);
  });
  if (preferredVoice) {
    const match = eligible.find(voice => voice.ShortName === preferredVoice);
    if (!match) throw new Error(`Selected voice is unavailable for ${targetLanguage}`);
    return match;
  }
  const neural = eligible.find(voice => /neural/i.test(String(voice.VoiceType || voice.ShortName || '')));
  const selected = neural || eligible[0];
  if (!selected?.ShortName) throw new Error(`No available voice for ${targetLanguage}`);
  return selected;
}
