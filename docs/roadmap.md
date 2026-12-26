# Implementation roadmap

1. **Implemented source:** browser captions preview; Node gateway code for Google streaming recognition, translation and text-to-speech; Android debug wrapper and build workflow.
2. **Required to activate:** Google Cloud project and enabled APIs, securely provisioned credentials, hosted TLS gateway, short-lived client access. Execute a real English/Malay-to-Bengali end-to-end test.
3. **Mobile MVP:** React Native development build with native Android and iOS audio capture, Bluetooth routing, audio playback queue and echo prevention.
4. **Quality:** resilient stream rotation, phrase stabilization, 30-minute tests, P50/P95/P99 latency and translation accuracy measurements.
5. **Backend and release:** Laravel identity and quotas, optional local history, admin dashboard, accessibility, security, battery and store validation.

No actual provider benchmark or physical-device voice test has been recorded yet.
