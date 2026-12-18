package com.lavalynk.kidsarcade;

import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * The Kids Arcade app: one full-screen web view showing the arcade's own files
 * (bundled in the app, so it works with no internet).
 *
 *  - Full screen: the status bar and the navigation bar are hidden. A swipe from the
 *    edge shows them for a moment; they hide again by themselves.
 *  - Back button: inside a game it does what the game's own house button does (back to
 *    the arcade, or to the game's menu). On the arcade's main screen it puts the app in
 *    the background (saves stay; nothing is lost).
 *  - Leaving the app (home button, a call): the page is told it's hidden, so games
 *    pause and the music and voice stop, exactly as when a browser tab is hidden.
 *  - Spoken instructions use the phone's text-to-speech voice (see ArcadeTtsPlugin).
 *  - Saved files (the Parent corner's backup) go to Downloads (see ArcadeFilesPlugin).
 */
public class MainActivity extends BridgeActivity {

    // Runs inside the page when Back is pressed. Answers "home" on the arcade's main
    // screen, "handled" when it found the page's own back / house button and pressed it.
    private static final String BACK_JS =
        "(function(){try{"
            + "var p=location.pathname.replace(/index\\.html$/,'');"
            + "if(p==='/'||p==='')return 'home';"
            + "var b=document.querySelector('a.ar-back,.ar-back');"
            + "if(b){b.click();return 'handled';}"
            + "return 'none';"
            + "}catch(e){return 'none';}})()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The phone's own voice for spoken instructions (the web view has no speechSynthesis).
        registerPlugin(ArcadeTtsPlugin.class);
        registerPlugin(ArcadeFilesPlugin.class);
        super.onCreate(savedInstanceState);
        // Kept awake while on screen (kids often just watch a demo or a song);
        // Android's normal sleep comes back as soon as the app is closed.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                onArcadeBack();
            }
        });
    }

    private void onArcadeBack() {
        final WebView web = bridge != null ? bridge.getWebView() : null;
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript(BACK_JS, result -> {
            String r = result == null ? "" : result.replace("\"", "");
            if (r.equals("handled")) return;
            if (r.equals("home")) {
                moveTaskToBack(true);
            } else if (web.canGoBack()) {
                web.goBack();
            } else {
                web.loadUrl(bridge.getAppUrl());
            }
        });
    }

    private void hideSystemBars() {
        Window window = getWindow();
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(window, window.getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    public void onResume() {
        super.onResume();
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().onResume();
        hideSystemBars();
    }

    @Override
    public void onPause() {
        // Tells the page it's hidden (document.hidden), so games pause and sound stops.
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().onPause();
        super.onPause();
    }
}
