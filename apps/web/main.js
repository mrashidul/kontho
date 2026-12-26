const $ = id => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
let listening = false;
let finalized = '';
function setStatus(value) { $('status').textContent = value; }
function setButtons(active) { $('start').disabled = active; $('stop').disabled = !active; }
function stop() {
  listening = false;
  recognition?.stop();
  recognition = undefined;
  setButtons(false);
  setStatus('Ready for live captions');
}
$('stop').addEventListener('click', stop);
$('start').addEventListener('click', () => {
  $('error').textContent = '';
  if (!Recognition) {
    $('error').textContent = 'This browser does not support live speech recognition. Try a current Chromium browser.';
    return;
  }
  finalized = '';
  $('original').textContent = 'Listening…';
  recognition = new Recognition();
  recognition.lang = $('source').value;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  listening = true;
  setButtons(true);
  setStatus('Listening');
  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const item = event.results[i];
      const transcript = item[0]?.transcript || '';
      if (item.isFinal) finalized += `${transcript.trim()} `;
      else interim += transcript;
    }
    $('original').textContent = `${finalized}${interim}`.trim() || 'Listening…';
  };
  recognition.onerror = event => {
    $('error').textContent = `Speech recognition: ${event.error}`;
    if (['not-allowed', 'service-not-allowed', 'network', 'audio-capture'].includes(event.error)) stop();
  };
  recognition.onend = () => {
    if (!listening) return;
    try { recognition.start(); }
    catch { stop(); $('error').textContent = 'Speech recognition stopped. Please start again.'; }
  };
  try { recognition.start(); }
  catch (error) { stop(); $('error').textContent = error.message; }
});
