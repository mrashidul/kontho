# Kontho · কণ্ঠ

Every Voice. Every Language. · প্রতিটি কণ্ঠ, প্রতিটি ভাষা।

## Current status

The public [Kontho Live](https://kontho-live.chiccheetah512.chatgpt.site) site offers browser live captions where that browser's speech service works. **The web site does not yet translate.** The Android debug app now has a no-account interpreter implementation using device speech recognition, on-device ML Kit translation, and system speech output; a physical-device test is still required. The Google Cloud gateway is implemented in this repository but needs a Google Cloud project, enabled APIs, credentials, and a hosted server. No credentials are bundled into the web app or APK.

The gateway uses Google Cloud Speech-to-Text streaming recognition, Cloud Translation, and Cloud Text-to-Speech. It sends partial/final source transcripts, translated subtitles, then MP3 audio. The speech-language candidates default to English, Malay and Bengali and can be configured with `GOOGLE_STT_LANGUAGES`. Cloud Speech's language identification is limited to the configured candidates; it is not arbitrary-language detection.

## Run the gateway locally

1. Create a Google Cloud project with billing and enable **Speech-to-Text**, **Cloud Translation**, and **Text-to-Speech**. Grant the gateway service account permission to use those APIs.
2. Install Node 22+, then run `npm ci` in this directory.
3. Copy `.env.example` to `.env`, set your project ID, service-account path and a long random local token. Never commit the `.env` file or service-account JSON.
4. Run `set -a; source .env; set +a; npm start`.
5. `GET /health` should return `{"status":"ok"}`. This is only a process health check, not a provider test.

The old direct gateway test client is retained as `apps/web/gateway-client.js`; it is not enabled on the public site. A public service needs a hosted `wss://` gateway, short-lived credentials, quotas and origin checks before the client can use it. The current shared token is for controlled local development only.

## Android debug APK

GitHub Actions builds an Android debug APK under the `kontho-debug-apk` artifact. It packages a native Android interpreter through a Capacitor plugin. It is not the planned React Native implementation or a release build. See [device setup and limits](docs/android-device.md). Physical-device microphone and audio routing tests are still required.

## Verify

Run `npm test`. Unit tests cover protocol validation, language candidate limits and voice selection. No end-to-end Google Cloud or device tests have been run without configured credentials.

See [architecture](docs/architecture.md), [deployment](docs/deployment.md), and [roadmap](docs/roadmap.md).
