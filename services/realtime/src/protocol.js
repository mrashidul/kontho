export function parseMessage(raw) {
  let data;
  try { data = JSON.parse(raw.toString()); } catch { throw new Error('Invalid JSON'); }
  if (!data || typeof data.type !== 'string') throw new Error('Missing event type');
  return data;
}
export function language(value) {
  if (typeof value !== 'string' || !/^[a-z]{2,3}(-[A-Z]{2})?$/.test(value)) throw new Error('Invalid language');
  return value;
}
export function text(value, max = 5000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid text');
  return value.trim();
}
