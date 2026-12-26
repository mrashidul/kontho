import { Capacitor, registerPlugin } from '@capacitor/core';
const $ = id => document.getElementById(id);
const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
const Interpreter = native ? registerPlugin('Interpreter') : null;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition, listening = false, finalized = '', nativeActive = false;
function setStatus(value) { $('status').textContent = value; }
function setButtons(active) { $('start').disabled = active; $('stop').disabled = !active; }
if (native) {
  $('androidControls').hidden = false;
  $('modeTitle').textContent = 'Android interpreter';
  $('modeDescription').textContent = 'Device speech recognition → downloaded on-device translation model → subtitles and the phone’s installed voice. Select the spoken and desired languages, then start.';
  $('start').textContent = 'Start interpreting';
  $('translation').textContent = 'Ready for translation';
  Interpreter.addListener('interpreterEvent', event => {
    if (event.type === 'status') setStatus(event.text);
    if (event.type === 'transcript.partial' || event.type === 'transcript.final') $('original').textContent = event.text;
    if (event.type === 'translation.final') { $('translation').textContent = event.text; setStatus('Translation ready'); }
    if (event.type === 'audio.started') setStatus('Playing translated voice');
    if (event.type === 'audio.completed') setStatus('Listening');
    if (event.type === 'error') { $('error').textContent = event.text; setStatus('Needs attention'); }
  });
}
function stopBrowser() {
  listening = false; recognition?.stop(); recognition = undefined;
  setButtons(false); setStatus('Ready for live captions');
}
$('stop').addEventListener('click', async () => {
  if (native) {
    nativeActive = false;
    try { await Interpreter.stop(); } catch (error) { $('error').textContent = error.message; }
    setButtons(false); setStatus('Ready to interpret');
  } else stopBrowser();
});
$('start').addEventListener('click', async () => {
  $('error').textContent = '';
  if (native) {
    try {
      await Interpreter.start({sourceLanguage:$('source').value.split('-')[0], targetLanguage:$('target').value});
      nativeActive = true; setButtons(true); setStatus('Listening');
    } catch (error) { $('error').textContent = error.message; setButtons(false); }
    return;
  }
  if (!Recognition) { $('error').textContent = 'This browser does not support live speech recognition. Try a current Chromium browser.'; return; }
  finalized = ''; $('original').textContent = 'Listening…';
  recognition = new Recognition(); recognition.lang = $('source').value;
  recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 1;
  listening = true; setButtons(true); setStatus('Listening');
  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const item = event.results[i]; const transcript = item[0]?.transcript || '';
      if (item.isFinal) finalized += `${transcript.trim()} `; else interim += transcript;
    }
    $('original').textContent = `${finalized}${interim}`.trim() || 'Listening…';
  };
  recognition.onerror = event => {
    $('error').textContent = `Speech recognition: ${event.error}`;
    if (['not-allowed', 'service-not-allowed', 'network', 'audio-capture'].includes(event.error)) stopBrowser();
  };
  recognition.onend = () => {
    if (!listening) return;
    try { recognition.start(); } catch { stopBrowser(); $('error').textContent = 'Speech recognition stopped. Please start again.'; }
  };
  try { recognition.start(); } catch (error) { stopBrowser(); $('error').textContent = error.message; }
});
