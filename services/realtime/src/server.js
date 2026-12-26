import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { language, parseMessage } from './protocol.js';
import { startRecognition, translate, synthesize } from './google.js';

const port = Number(process.env.PORT || 8080);
const server = createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, {'content-type':'application/json'}).end(JSON.stringify({status:'ok'})); return; }
  res.writeHead(404).end();
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 65536 });
const send = (socket, event) => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event)); };
const safeError = (socket, code, message) => send(socket, {type:'error', code, message});
function authenticate(req) {
  const configured = process.env.KONTHO_GATEWAY_TOKEN;
  const token = req.headers['sec-websocket-protocol']?.split(',').map(s => s.trim()).find(s => s.startsWith('kontho-token.'))?.slice('kontho-token.'.length);
  if (!configured || !token) return false;
  const a = Buffer.from(configured); const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/stream' || !authenticate(req)) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
});
wss.on('connection', socket => {
  const sessionId = randomUUID();
  let provider, active = false, paused = false, target = 'bn', source = 'auto';
  let generation = 0, segment = 0, revision = 0, pending = Promise.resolve(), lastAudio = Date.now(), rotation;
  const closeProvider = () => { clearTimeout(rotation); const old = provider; provider = undefined; old?.close(); };
  const onTranscript = result => {
    if (!active || paused) return;
    const id = `${sessionId}:${segment}`;
    const base = {sessionId, segmentId:id, revision:++revision, text:result.text, language:result.language, timestamp:Date.now()};
    send(socket, {type: result.isFinal ? 'transcript.final' : 'transcript.partial', ...base});
    if (!result.isFinal) return;
    segment++; revision = 0;
    const currentGeneration = generation;
    pending = pending.then(async () => {
      if (currentGeneration !== generation) return;
      try {
        const translated = await translate(result.text, target, result.language);
        if (currentGeneration !== generation) return;
        send(socket, {type:'translation.final', sessionId, segmentId:id, text:translated.text, language:target, sourceLanguage:translated.language});
        send(socket, {type:'tts.started', sessionId, segmentId:id});
        const audio = await synthesize(translated.text, target);
        if (currentGeneration !== generation) return;
        send(socket, {type:'tts.audio', sessionId, segmentId:id, mimeType:'audio/mpeg', data:audio.toString('base64')});
        send(socket, {type:'tts.completed', sessionId, segmentId:id});
      } catch (error) { safeError(socket, 'PROVIDER', error.message); }
    });
  };
  const openProvider = () => {
    try {
      let instance;
      instance = startRecognition(source, onTranscript, error => {
        if (provider !== instance) return;
        active = false; closeProvider(); safeError(socket, 'STT_CONNECTION', error.message);
      }, () => {
        if (provider !== instance || !active || paused) return;
        provider = undefined; send(socket, {type:'session.reconnecting', sessionId});
        setTimeout(() => { if (active && !paused) openProvider(); }, 250);
      });
      provider = instance;
      send(socket, {type:'session.ready', sessionId});
      rotation = setTimeout(() => {
        if (!active || paused) return;
        send(socket, {type:'session.reconnecting', sessionId});
        closeProvider(); openProvider();
      }, 270000);
    } catch (error) { active = false; safeError(socket, 'CONFIG', error.message); }
  };
  socket.on('message', (raw, binary) => {
    if (binary) {
      if (!active || paused || !provider) return;
      if (raw.length > 32000) { safeError(socket, 'AUDIO_SIZE', 'Audio frame too large'); return; }
      try { provider.write(raw); lastAudio = Date.now(); }
      catch (error) { safeError(socket, 'AUDIO', error.message); }
      return;
    }
    let event; try { event = parseMessage(raw); } catch (error) { safeError(socket, 'PROTOCOL', error.message); return; }
    try {
      if (event.type === 'session.start') {
        if (active) throw new Error('Session already active');
        target = language(event.targetLanguage || 'bn');
        source = event.sourceLanguage === 'auto' || !event.sourceLanguage ? 'auto' : language(event.sourceLanguage);
        active = true; paused = false; generation++; openProvider();
      } else if (event.type === 'session.stop') {
        active = false; generation++; closeProvider(); send(socket, {type:'session.stopped', sessionId});
      } else if (event.type === 'session.pause') {
        paused = true; generation++; closeProvider(); send(socket, {type:'session.paused', sessionId});
      } else if (event.type === 'session.resume' && active && paused) {
        paused = false; generation++; openProvider();
      } else if (event.type === 'session.target') {
        target = language(event.targetLanguage); generation++; send(socket, {type:'session.target', targetLanguage:target});
      } else if (event.type === 'ping') send(socket, {type:'pong'});
      else throw new Error('Unsupported event');
    } catch (error) { safeError(socket, 'PROTOCOL', error.message); }
  });
  const heartbeat = setInterval(() => { if (Date.now() - lastAudio > 30000 && active) send(socket,{type:'session.idle', sessionId}); }, 30000);
  socket.on('close', () => { clearInterval(heartbeat); active = false; generation++; closeProvider(); });
});
server.listen(port, () => console.log(`Kontho Realtime on ${port}`));
