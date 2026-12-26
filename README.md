# Kontho · কণ্ঠ

Every Voice. Every Language. · প্রতিটি কণ্ঠ, প্রতিটি ভাষা।

## Current implementation

This repository currently contains a **credential-dependent vertical slice**, not a production-ready mobile product. The public browser client currently provides real live captions through supported browsers. The earlier direct gateway client remains in `apps/web/gateway-client.js` for development, but it is not enabled on the hosted site because no secure gateway has been deployed. That client captures microphone audio, downsamples to 16 kHz PCM, and streams it to the Node WebSocket gateway. The gateway sends audio to Deepgram streaming recognition, forwards partial/final transcripts, translates final phrases with Google Cloud Translation, and selects an available Azure voice for the chosen target language and synthesizes audio. Subtitles arrive before audio synthesis finishes. No hardcoded translation is used.

## Run locally

1. Install Node 22+ and run `npm install` in this directory.
2. Copy `.env.example` to `.env` and fill in Deepgram, Google Cloud Translation, Azure Speech credentials and a long random gateway token.
3. Run `set -a; source .env; set +a; npm start` from this directory.
4. Serve `apps/web` from localhost with any static HTTP server (for example `python3 -m http.server 3000 --directory apps/web`).
5. Open `http://localhost:3000` and press **Start live captions** in a browser with SpeechRecognition support. Browser microphone access requires localhost or HTTPS. The gateway development client needs a separate integration after secure hosting is configured.

The local gateway token is for development. Public deployment requires server-issued short-lived credentials, TLS, user/device authorization, quotas and origin validation. Do not publish this gateway as configured.

## Implemented protocol

Client JSON: `session.start` (`sourceLanguage: auto|en|ms|bn`, `targetLanguage: bn|en|ms`), `session.stop`, `session.pause`, `session.resume`, `session.target`, `ping`. Binary frames are little-endian mono 16-bit PCM at 16 kHz. Server JSON: `session.ready`, `transcript.partial`, `transcript.final`, `translation.final`, `tts.started`, `tts.audio` (base64 MP3), `tts.completed`, `error`, `pong`. A 64 KiB WebSocket payload limit and a smaller 32 KiB audio-frame limit apply.

## Verification

Run `npm test`. Provider integration and actual latency require credentials and consented speech recordings. No claim of a completed end-to-end test is made without those prerequisites.

## Current limitations

- Browser capture is a functional test client; React Native and dedicated Android/iOS PCM modules are not yet implemented. The Android wrapper uses WebView microphone capture.
- Speech synthesis uses one Azure REST request per phrase, not streamed synthesis; it may miss the 1–2 second audio target.
- Browser playback is queued, but microphone echo during speaker playback is mitigated only by browser echo cancellation. Headphones are recommended.
- The development token is static. There is no Laravel backend, admin dashboard, database, billing, offline model, or session recovery yet.
- Auto language detection uses Deepgram multilingual recognition and Google translation's detected source language on final phrases. Provider language availability and voice quality require device testing. Azure voices are now chosen from its live voice list; an unsupported target returns an explicit error.
- Partial transcript updates are not yet translated. Segment revisions and exact subtitle timing need further work.

See [architecture](docs/architecture.md) and [roadmap](docs/roadmap.md).

## Android debug APK

The Android project is a Capacitor wrapper around the current live captions client. It is not the planned React Native implementation. GitHub Actions builds a **debug APK** on pushes to `main`; download the `kontho-debug-apk` artifact from the workflow run. It is for testing, not Play Store release. The APK requires a reachable secure Kontho gateway and provider credentials; `localhost` on a phone does not point to a development computer.
