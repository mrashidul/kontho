# Gateway deployment

The public hosted web client and Android debug APK need a reachable `wss://` Kontho gateway. The included Dockerfile runs the Node gateway on port 8080. Put it behind a TLS reverse proxy; do not expose the development static token setup publicly.

Required server environment: `KONTHO_GATEWAY_TOKEN`, `DEEPGRAM_API_KEY`, `GOOGLE_TRANSLATE_API_KEY`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, and optional `PORT`. Never commit these values. For a first controlled test, deploy the container to a private server, terminate TLS, and enter its `wss://.../stream` URL and token in the client. For multi-user public access, replace the shared token with short-lived server-issued credentials, add quotas and origin checks, and verify recording consent.

The browser client is available at the public Kontho Live site. Its UI deployment does not host the Node gateway. Until a gateway and provider credentials are supplied, translation cannot run.

## APK

GitHub Actions builds `app-debug.apk` using Capacitor 8 and Android Gradle. The downloaded APK is stored under `artifacts/` locally and excluded from Git. It is a test build of the web client; phone microphone and audio routing need physical device validation before a release build.
