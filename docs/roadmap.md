# Implementation roadmap

1. **Current vertical slice:** browser microphone, streaming STT, final-phrase translation, subtitles, voice, gateway protocol and unit checks.
2. **Mobile MVP:** React Native development build, Android AudioRecord and iOS AVAudioEngine modules, audio routing, echo control, secure guest credentials, target switching and background/interruption handling. Validate English/Malay to Bengali on physical devices.
3. **Quality:** stable partial phrase translation, segment revision model, low-latency streaming TTS, reconnect replay rules, long-session memory and P50/P95/P99 timing. Run 30-minute and lecture tests.
4. **Backend:** Laravel 12 API, MySQL migrations, Redis quotas, optional local history, admin dashboard, provider registry, consent and deletion controls.
5. **Release:** accessibility, security, battery and network tests, CI, TLS deployment, store builds and compliance review.

No performance benchmark has been recorded yet. The target is measured from phrase end to subtitle and first audible translated sample; provider credentials, physical devices and representative recordings are needed.

## Intended monorepo

`apps/mobile`, `apps/backend`, `apps/web`, `services/realtime`, `packages/shared-protocol`, `infrastructure`, `docs`. Only `apps/web` and `services/realtime` contain runnable code today.
