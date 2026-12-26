const $ = id => document.getElementById(id);
let socket, stream, context, sourceNode, processor, silent, playing = Promise.resolve(), session = 0, ready = false;
const status = value => $('status').textContent = value;
const error = value => $('error').textContent = value;
const setButtons = listening => { $('start').disabled = listening; $('stop').disabled = !listening; };
function resample(input, from, to = 16000) {
  const ratio = from / to, out = new Int16Array(Math.floor(input.length / ratio));
  for (let i=0; i<out.length; i++) {
    const value = Math.max(-1, Math.min(1, input[Math.floor(i*ratio)]));
    out[i] = value < 0 ? value*32768 : value*32767;
  }
  return out;
}
async function play(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const blob = new Blob([bytes], {type:'audio/mpeg'});
  const url = URL.createObjectURL(blob);
  try { const element = new Audio(url); await element.play(); await new Promise(resolve => { element.onended = resolve; element.onerror = resolve; }); }
  finally { URL.revokeObjectURL(url); }
}
function stop() {
  session++; ready = false;
  try { socket?.send(JSON.stringify({type:'session.stop'})); } catch {}
  socket?.close(); socket = undefined;
  processor?.disconnect(); sourceNode?.disconnect(); silent?.disconnect();
  stream?.getTracks().forEach(track => track.stop()); context?.close();
  stream = context = sourceNode = processor = silent = undefined;
  $('meter').style.width = '0'; setButtons(false); status('Ready to listen');
}
$('stop').onclick = stop;
$('target').onchange = () => { if (socket?.readyState === 1) socket.send(JSON.stringify({type:'session.target',targetLanguage:$('target').value})); };
$('start').onclick = async () => {
  error(''); setButtons(true); status('Requesting microphone'); const current = ++session;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if (current !== session) return;
    const token = $('token').value.trim();
    if (!token) throw new Error('Enter the gateway token');
    socket = new WebSocket($('gateway').value, [`kontho-token.${token}`]);
    socket.onmessage = async message => {
      const event = JSON.parse(message.data);
      if (event.type === 'session.ready') { ready = true; status('Listening'); }
      if (event.type === 'transcript.partial') { $('original').textContent = event.text; status('Recognising speech'); }
      if (event.type === 'transcript.final') { $('original').textContent = event.text; status('Translating'); }
      if (event.type === 'translation.final') { $('translation').textContent = event.text; status('Translated'); }
      if (event.type === 'tts.audio' && $('audio').checked) { playing = playing.then(() => current === session ? play(event.data) : undefined).catch(() => error('Audio playback failed')); }
      if (event.type === 'error') { error(event.message); status('Error'); }
    };
    socket.onerror = () => error('Gateway connection failed');
    socket.onclose = () => { if (current === session) { error('Connection closed'); stop(); } };
    await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('Gateway connection failed')); });
    socket.send(JSON.stringify({type:'session.start',sourceLanguage:$('source').value,targetLanguage:$('target').value}));
    context = new AudioContext();
    sourceNode = context.createMediaStreamSource(stream);
    processor = context.createScriptProcessor(2048, 1, 1);
    silent = context.createGain(); silent.gain.value = 0;
    processor.onaudioprocess = event => {
      if (socket?.readyState !== 1 || !ready) return;
      const input = event.inputBuffer.getChannelData(0);
      let power = 0; for (const sample of input) power += sample*sample;
      $('meter').style.width = `${Math.min(100, Math.sqrt(power/input.length)*350)}%`;
      const pcm = resample(input, context.sampleRate);
      if (socket.bufferedAmount < 128000) socket.send(pcm.buffer);
      else error('Network is falling behind; audio may be interrupted');
    };
    sourceNode.connect(processor); processor.connect(silent); silent.connect(context.destination);
  } catch (cause) { error(cause.message); stop(); }
};
