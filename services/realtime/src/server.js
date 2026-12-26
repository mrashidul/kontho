import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { language, parseMessage } from './protocol.js';
import { translate, synthesize } from './providers.js';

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
  let provider, active = false, paused = false, target = 'bn', source = 'multi', generation = 0, segment = 0, pending = Promise.resolve(), lastAudio = Date.now();
  const closeProvider = () => { if (provider) { provider.close(); provider = undefined; } };
  const openProvider = () => {
    if (!process.env.DEEPGRAM_API_KEY) { safeError(socket, 'CONFIG', 'Speech provider is not configured'); return; }
    const params = new URLSearchParams({model:'nova-3', language:source, encoding:'linear16', sample_rate:'16000', channels:'1', interim_results:'true', punctuate:'true', smart_format:'true'});
    provider = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, {headers:{Authorization:`Token ${process.env.DEEPGRAM_API_KEY}`}});
    provider.on('open', () => send(socket, {type:'session.ready', sessionId}));
    provider.on('error', () => safeError(socket, 'STT_CONNECTION', 'Speech connection failed'));
    provider.on('close', () => { if (active && !paused) safeError(socket, 'STT_CLOSED', 'Speech connection closed; restart listening'); });
    provider.on('message', raw => {
      let result; try { result = JSON.parse(raw.toString()); } catch { return; }
      if (result.type !== 'Results') return;
      const alternative = result.channel?.alternatives?.[0];
      const original = alternative?.transcript?.trim();
      if (!original || !active || paused) return;
      const detected = result.channel?.detected_language || result.channel?.alternatives?.[0]?.words?.[0]?.language || (source === 'multi' ? null : source);
      const id = `${sessionId}:${result.start ?? segment}`;
      const base = {sessionId, segmentId:id, text:original, language:detected, start:result.start, duration:result.duration};
      send(socket, {type: result.is_final ? 'transcript.final' : 'transcript.partial', ...base});
      if (!result.is_final) return;
      segment++; const currentGeneration = generation;
      pending = pending.then(async () => {
        if (currentGeneration !== generation) return;
        try {
          const translation = await translate(original, target, detected || undefined);
          if (currentGeneration !== generation) return;
          send(socket, {type:'translation.final', sessionId, segmentId:id, text:translation.text, language:target, sourceLanguage:translation.language});
          if (process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) {
            send(socket, {type:'tts.started', sessionId, segmentId:id});
            const audio = await synthesize(translation.text, target);
            if (currentGeneration !== generation) return;
            send(socket, {type:'tts.audio', sessionId, segmentId:id, mimeType:'audio/mpeg', data:audio.toString('base64')});
            send(socket, {type:'tts.completed', sessionId, segmentId:id});
          }
        } catch (error) { safeError(socket, 'PROVIDER', error.message); }
      });
    });
  };
  socket.on('message', (raw, binary) => {
    if (binary) {
      if (!active || paused || !provider || provider.readyState !== WebSocket.OPEN) return;
      if (raw.length > 32000) { safeError(socket, 'AUDIO_SIZE', 'Audio frame too large'); return; }
      provider.send(raw); lastAudio = Date.now(); return;
    }
    let event; try { event = parseMessage(raw); } catch (error) { safeError(socket, 'PROTOCOL', error.message); return; }
    try {
      if (event.type === 'session.start') {
        if (active) throw new Error('Session already active');
        target = language(event.targetLanguage || 'bn');
        source = event.sourceLanguage === 'auto' || !event.sourceLanguage ? 'multi' : language(event.sourceLanguage);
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
