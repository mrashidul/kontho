# No-account Android interpreter

The Android debug app uses the phone's installed SpeechRecognizer service, Google ML Kit on-device translation, and Android TextToSpeech. It does not require a Kontho server, Google Cloud project or API key. The first translation for a language pair downloads model files; later translations can use downloaded models. Speech recognition may still use the phone's recognition provider and network, even when the app requests offline recognition. A compatible system voice must be installed for spoken output.

## Test on a physical phone

1. Install the latest debug APK from the Android APK GitHub Actions artifact.
2. Give Kontho microphone permission.
3. Select the spoken language and desired translation language.
4. Tap **Start interpreting**, speak a short phrase, and wait for a final transcript, translated subtitle, then spoken translation.
5. If model download fails, connect to the internet and retry. If output says a voice is missing, install a system TTS voice for the target language in Android settings.
6. Use earphones to reduce microphone feedback. The app pauses recognition during translated speech.

This is an initial device-dependent build. It has not been tested on a physical Android phone yet. Source language is selected manually; automatic language detection, uninterrupted long lectures, iOS, and downloadable audio files remain outstanding. The public web version remains a browser captions preview.

[ML Kit translation documentation](https://developers.google.com/ml-kit/language/translation/android) · [Supported translation languages](https://developers.google.com/ml-kit/language/translation/translation-language-support) · [Android speech recognition](https://developer.android.com/reference/android/speech/SpeechRecognizer) · [Android text-to-speech](https://developer.android.com/reference/android/speech/tts/TextToSpeech)
