package com.lavalynk.kidsarcade;

import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Spoken instructions in the app.
 *
 * Android's web view has no speechSynthesis, so the arcade's how-to cards, Bubble School
 * questions and "Hold to hear" would be silent. This gives the page a small stand-in,
 * window.ArcadeNativeTTS, backed by the phone's own text-to-speech voice:
 *
 *   ArcadeNativeTTS.ready()                                   -> true once the voice is set up
 *   ArcadeNativeTTS.speak(id, text, rate, pitch, volume, lang) -> queued after anything playing
 *   ArcadeNativeTTS.stop()                                    -> stops at once, clears the queue
 *   ArcadeNativeTTS.speaking()                                -> true while the phone's voice talks
 *
 * When a line finishes (or fails, or is never spoken because the voice isn't ready), the page's
 * window.__arcadeTTSDone(id) is called. arcade/voice.js sits on top of this.
 *
 * It's a Capacitor plugin only so it is set up before the page first loads (a web view only
 * offers objects added before the page loads) and gets the app's pause and close events.
 */
@CapacitorPlugin(name = "ArcadeTts")
public class ArcadeTtsPlugin extends Plugin {

    private TextToSpeech tts;
    private volatile boolean ready = false;
    private String lastLang = "";
    /** Lines handed to the phone's voice and not finished yet (some voices report isSpeaking() late). */
    private final Set<String> queued = ConcurrentHashMap.newKeySet();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status != TextToSpeech.SUCCESS || tts == null) return;
            tts.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) { done(id); }
                @Override @Deprecated public void onError(String id) { done(id); }
                @Override public void onError(String id, int code) { done(id); }
                @Override public void onStop(String id, boolean interrupted) { done(id); }
            });
            ready = true;
        });
        WebView web = bridge.getWebView();
        web.addJavascriptInterface(new Js(), "ArcadeNativeTTS");
    }

    /** Tells the page a line has ended. The id is quoted as a JS string, never pasted raw. */
    private void done(String id) {
        if (id == null) return;
        queued.remove(id);
        final String js = "window.__arcadeTTSDone && __arcadeTTSDone(" + JSONObject.quote(id) + ")";
        bridge.executeOnMainThread(() -> {
            WebView web = bridge.getWebView();
            if (web != null) web.evaluateJavascript(js, null);
        });
    }

    private final class Js {
        @JavascriptInterface
        public boolean ready() {
            return ready;
        }

        /** True while the phone's voice is talking or has lines waiting. */
        @JavascriptInterface
        public boolean speaking() {
            if (!queued.isEmpty()) return true;
            try { return tts != null && tts.isSpeaking(); } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void speak(String id, String text, float rate, float pitch, float volume, String lang) {
            if (!ready || tts == null || text == null) {
                done(id);
                return;
            }
            String l = lang == null ? "" : lang;
            if (!l.isEmpty() && !l.equals(lastLang)) {
                tts.setLanguage(Locale.forLanguageTag(l));
                lastLang = l;
            }
            tts.setSpeechRate(rate > 0 ? rate : 1f);
            tts.setPitch(pitch > 0 ? pitch : 1f);
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
            if (id != null) queued.add(id);
            int r = tts.speak(text, TextToSpeech.QUEUE_ADD, params, id);
            if (r != TextToSpeech.SUCCESS) done(id);
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) tts.stop();
            queued.clear();
        }
    }

    @Override
    protected void handleOnPause() {
        if (tts != null) tts.stop();
        queued.clear();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        ready = false;
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.handleOnDestroy();
    }
}
