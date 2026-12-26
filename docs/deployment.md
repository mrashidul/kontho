# Gateway deployment

The public web client and debug APK currently offer browser-dependent live captions. Full translated subtitles and spoken output need the Node gateway hosted behind `wss://` and a Google Cloud project with Speech-to-Text, Translation and Text-to-Speech enabled.

`Dockerfile.gateway` packages the gateway on port 8080. Set `GOOGLE_CLOUD_PROJECT`, `GOOGLE_STT_LANGUAGES`, and provide Google Application Default Credentials as a securely mounted service-account file or a secret `GOOGLE_CREDENTIALS_JSON`. Set a long random `KONTHO_GATEWAY_TOKEN` for a controlled test. Never put the service account or token into the public site, APK, GitHub repository, or a URL.

Before any public multi-user launch, replace the static token with short-lived credentials issued by a backend, add quotas and origin checks, then connect the public client. A deployed static page alone cannot run the gateway.
