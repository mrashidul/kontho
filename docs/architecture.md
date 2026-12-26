# Kontho architecture

```mermaid
flowchart LR
 A[Microphone] --> B[16 kHz PCM client]
 B --> C[WebSocket gateway]
 C --> D[Google Cloud streaming Speech-to-Text]
 D -->|partial and final transcript| C
 C -->|final phrase| E[Google Cloud Translation]
 E -->|translated subtitle| C
 C --> F[Google Cloud Text-to-Speech]
 F -->|MP3| C
 C --> B
```

The gateway keeps Google credentials on the server. Translations and audio are ordered by final speech segment. Pending results are invalidated when the target language changes or the session stops. Google streaming recognition has a limited stream lifetime; the gateway rotates it before five minutes, with a possible short recognition gap. This must be measured in real sessions.

## Provider decision

| Stage | Selected service | Reason | Present limit |
|---|---|---|---|
| Recognition | Google Cloud Speech-to-Text | Streaming interim and final results | Language detection uses up to three configured candidates in this implementation. |
| Translation | Google Cloud Translation | Official text translation API | Phrase context and quality need evaluation. |
| Voice | Google Cloud Text-to-Speech | Selects an available voice for target language | Voice availability varies by language. Phrase audio is generated after translation. |

Google Translate's consumer website is not used as a backend. A Google Cloud project and enabled APIs are required. The 50-language target is not a verified capability of the current application.

## Data design for later backend

`users`, `guest_devices`, `user_preferences`, `languages`, `provider_voices`, `ai_providers`, `translation_sessions`, `usage_records`, `subscription_plans`, `subscriptions`, `payment_transactions`, `system_settings`, `error_logs`, `audit_logs`. Raw audio is not stored by default. Local opt-in history should use SQLite.

```mermaid
erDiagram
 USERS ||--o{ TRANSLATION_SESSIONS : starts
 GUEST_DEVICES ||--o{ TRANSLATION_SESSIONS : starts
 TRANSLATION_SESSIONS ||--o{ USAGE_RECORDS : records
 AI_PROVIDERS ||--o{ USAGE_RECORDS : processes
```

## Security before public gateway deployment

Use TLS/WSS, short-lived server-issued credentials, rate limits, quota enforcement, consent notices, key rotation and log redaction. The current static token is only a local development gate. Verify app name, domain and package identifier before public store release.

## Provider documentation

- [Google streaming recognition](https://docs.cloud.google.com/speech-to-text/docs/v1/transcribe-streaming-audio)
- [Google language identification](https://docs.cloud.google.com/speech-to-text/docs/v1/enable-language-recognition-speech-to-text)
- [Google Cloud Translation](https://docs.cloud.google.com/translate/docs/translate-text)
- [Google Cloud Text-to-Speech voices](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types)
