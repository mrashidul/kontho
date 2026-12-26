package com.kontho.app;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Locale;

@CapacitorPlugin(name = "Interpreter", permissions = {
    @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
})
public class InterpreterPlugin extends Plugin implements RecognitionListener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private Translator translator;
    private TextToSpeech tts;
    private final ArrayDeque<Segment> segments = new ArrayDeque<>();
    private final ArrayDeque<String> audio = new ArrayDeque<>();
    private boolean running, listening, modelReady, translating, ttsReady, speaking;
    private String sourceCode, targetCode;
    private int sequence, generation;

    private static class Segment {
        final String id, text;
        Segment(String id, String text) { this.id = id; this.text = text; }
    }
    private void emit(String type, String value) {
        JSObject data = new JSObject(); data.put("type", type); data.put("text", value);
        notifyListeners("interpreterEvent", data);
    }
    private void emitSegment(String type, String id, String value) {
        JSObject data = new JSObject(); data.put("type", type); data.put("segmentId", id); data.put("text", value);
        notifyListeners("interpreterEvent", data);
    }
    private void error(String message) { emit("error", message); }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermission");
        } else begin(call);
    }
    @PermissionCallback
    private void microphonePermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.reject("Microphone permission is required");
    }
    private void begin(PluginCall call) {
        String source = call.getString("sourceLanguage", "en");
        String target = call.getString("targetLanguage", "bn");
        String mlSource = TranslateLanguage.fromLanguageTag(source);
        String mlTarget = TranslateLanguage.fromLanguageTag(target);
        if (mlSource == null || mlTarget == null) { call.reject("This language is not supported by on-device translation"); return; }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("No speech recognition service is installed on this device"); return; }
        getActivity().runOnUiThread(() -> {
            release();
            generation++;
            int current = generation;
            sourceCode = source; targetCode = target; running = true;
            TranslatorOptions options = new TranslatorOptions.Builder().setSourceLanguage(mlSource).setTargetLanguage(mlTarget).build();
            translator = Translation.getClient(options);
            emit("status", "Downloading translation model if needed");
            translator.downloadModelIfNeeded(new DownloadConditions.Builder().build())
                .addOnSuccessListener(unused -> { if (current != generation) return; modelReady = true; emit("status", "Translation model ready"); processSegments(); })
                .addOnFailureListener(e -> { if (current != generation) return; error("Translation model unavailable: " + e.getMessage()); });
            tts = new TextToSpeech(getContext(), status -> main.post(() -> {
                if (current != generation) return;
                if (status != TextToSpeech.SUCCESS) { error("Speech output is unavailable"); return; }
                Locale locale = Locale.forLanguageTag(targetCode);
                int result = tts.setLanguage(locale);
                if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                    error("Install a system voice for " + targetCode + " to hear translations"); return;
                }
                ttsReady = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { main.post(() -> emit("audio.started", id)); }
                    @Override public void onDone(String id) { main.post(() -> { emit("audio.completed", id); speaking = false; playNext(); }); }
                    @Override public void onError(String id) { main.post(() -> { error("Speech playback failed"); speaking = false; playNext(); }); }
                });
                playNext();
            }));
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(this);
            listen();
            call.resolve();
        });
    }
    private void listen() {
        if (!running || speaking || recognizer == null || listening) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.forLanguageTag(sourceCode).toLanguageTag());
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        try { recognizer.startListening(intent); listening = true; emit("status", "Listening"); }
        catch (Exception e) { error("Speech recognition could not start: " + e.getMessage()); }
    }
    private void restartSoon() { main.postDelayed(this::listen, 350); }
    private void processSegments() {
        if (!running || !modelReady || translating || segments.isEmpty()) return;
        Segment segment = segments.poll(); translating = true;
        int current = generation;
        translator.translate(segment.text)
            .addOnSuccessListener(result -> {
                if (current != generation) return;
                emitSegment("translation.final", segment.id, result);
                audio.add(segment.id + "\n" + result);
                translating = false; playNext(); processSegments();
            })
            .addOnFailureListener(e -> {
                if (current != generation) return;
                translating = false; error("Translation failed: " + e.getMessage()); processSegments();
            });
    }
    private void playNext() {
        if (!running || !ttsReady || speaking) return;
        String item = audio.poll();
        if (item == null) { listen(); return; }
        int split = item.indexOf('\n');
        String id = item.substring(0, split), content = item.substring(split + 1);
        speaking = true;
        if (recognizer != null && listening) { recognizer.stopListening(); listening = false; }
        int result = tts.speak(content, TextToSpeech.QUEUE_FLUSH, null, id);
        if (result == TextToSpeech.ERROR) { speaking = false; error("Speech playback failed"); playNext(); }
    }
    @PluginMethod
    public void stop(PluginCall call) { getActivity().runOnUiThread(() -> { release(); call.resolve(); }); }
    private void release() {
        running = false; listening = false; generation++; modelReady = translating = ttsReady = speaking = false;
        segments.clear(); audio.clear();
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        if (translator != null) { translator.close(); translator = null; }
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
    }
    @Override protected void handleOnDestroy() { release(); }
    @Override public void onReadyForSpeech(Bundle params) {}
    @Override public void onBeginningOfSpeech() { emit("status", "Recognising speech"); }
    @Override public void onRmsChanged(float rmsdB) { emit("audio.level", Float.toString(rmsdB)); }
    @Override public void onBufferReceived(byte[] buffer) {}
    @Override public void onEndOfSpeech() {}
    @Override public void onError(int code) {
        listening = false;
        if (!running || speaking) return;
        if (code != SpeechRecognizer.ERROR_NO_MATCH && code != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) error("Speech recognition error " + code);
        restartSoon();
    }
    @Override public void onResults(Bundle results) {
        listening = false;
        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (running && list != null && !list.isEmpty() && !list.get(0).trim().isEmpty()) {
            String id = Integer.toString(++sequence), original = list.get(0).trim();
            emitSegment("transcript.final", id, original);
            segments.add(new Segment(id, original)); processSegments();
        }
        restartSoon();
    }
    @Override public void onPartialResults(Bundle results) {
        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (running && list != null && !list.isEmpty()) emitSegment("transcript.partial", Integer.toString(sequence + 1), list.get(0));
    }
    @Override public void onEvent(int eventType, Bundle params) {}
}
