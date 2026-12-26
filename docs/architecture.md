# System architecture and decisions

```mermaid
flowchart LR
 A[Microphone] --> B[PCM 16 kHz client]
 B --> C[WebSocket gateway]
 C --> D[Deepgram streaming STT]
 D -->|partial/final| C
 C -->|final phrases| E[Google Translation]
 E --> C
 C -->|subtitle immediately| B
 C -->|translated text| F[Azure Speech TTS]
 F -->|MP3| C
 C -->|ordered audio| B
```

The gateway owns all provider secrets. It serializes final translation and synthesis by segment and invalidates pending results when the session stops or target language changes. Mobile and web clients should share the protocol. Laravel is planned for guest/device identity, quota, billing and admin functions; it is not in the live audio path.

## Provider comparison

| Need | Selected | Alternative | Decision |
|---|---|---|---|
| Streaming multilingual recognition | Deepgram Nova-3 multilingual | Azure Speech | Deepgram documents one streaming connection for multilingual transcription; measure Bengali and Malay accuracy before locking this choice. |
| Text translation | Google Cloud Translation | Azure Translator | Simple phrase API and broad language support. Phrase context and terminology need evaluation. |
| Neural voice | Azure Speech | Google Cloud TTS | Available voices are queried at runtime for the target language. Current REST implementation is phrase-based; use an SDK/streaming path to lower first-audio delay. |

Provider capabilities must be checked per language and voice. The 50-language goal is a planned registry, not a present capability claim.

## Data design for later Laravel service

`users`, `guest_devices`, `user_preferences`, `languages`, `provider_voices`, `ai_providers`, `translation_sessions`, `usage_records`, `subscription_plans`, `subscriptions`, `payment_transactions`, `system_settings`, `error_logs`, `audit_logs`. Sessions reference a user or guest device; usage records reference sessions and providers. Raw audio is not stored by default. Local history, once added, should be opt-in SQLite with conversations, segments and bookmarks.

```mermaid
erDiagram
 USERS ||--o{ TRANSLATION_SESSIONS : starts
 GUEST_DEVICES ||--o{ TRANSLATION_SESSIONS : starts
 TRANSLATION_SESSIONS ||--o{ USAGE_RECORDS : records
 AI_PROVIDERS ||--o{ USAGE_RECORDS : processes
 USERS ||--o{ SUBSCRIPTIONS : owns
 SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : defines
```

## Design system

Kontho uses indigo `#4F46E5`, navy `#0F172A`, pale background `#F8FAFC`, white surfaces and green active indicators. Inter or system sans is used for controls; system script fallbacks render Bengali and other languages. The live view prioritizes source and target selectors, one listening button, a microphone level meter, original text and large translated subtitles. Text remains readable without animation. The current client demonstrates only this primary journey.

## Security and release constraints

Use TLS/WSS, ephemeral server-issued credentials, quota enforcement, origin and device checks, rate limits, consent text, key rotation, log redaction, and secret management before public exposure. Verify trademark, domain, app-store name and package identifier before release. Recording consent and permitted capture routes depend on jurisdiction and platform policy.

## Provider documentation consulted

- [Deepgram language detection and multilingual streaming](https://developers.deepgram.com/docs/language-detection/)
- [Deepgram language support](https://developers.deepgram.com/docs/language)
- [Google Cloud Translation API](https://docs.cloud.google.com/translate/docs/reference/rest)
- [Azure Speech text to speech REST](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech)
