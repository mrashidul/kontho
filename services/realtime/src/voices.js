export function selectVoice(voices, targetLanguage, preferredVoice) {
  const code = targetLanguage.toLowerCase();
  const eligible = voices.filter(voice => (voice.languageCodes || []).some(locale => {
    const value = locale.toLowerCase();
    return value === code || value.startsWith(`${code}-`);
  }));
  if (preferredVoice) {
    const match = eligible.find(voice => voice.name === preferredVoice);
    if (!match) throw new Error(`Selected voice is unavailable for ${targetLanguage}`);
    return match;
  }
  const neural = eligible.find(voice => /neural|chirp/i.test(voice.name || ''));
  const selected = neural || eligible[0];
  if (!selected?.name) throw new Error(`No available voice for ${targetLanguage}`);
  return selected;
}
