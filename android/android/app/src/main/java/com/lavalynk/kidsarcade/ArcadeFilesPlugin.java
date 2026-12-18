package com.lavalynk.kidsarcade;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Saving files from the arcade (the Parent corner's "Save a backup").
 *
 * A web view has no downloads of its own, so the page gets window.ArcadeNativeFiles:
 *
 *   ArcadeNativeFiles.saveText(name, mime, text)     -> true if the save started
 *   ArcadeNativeFiles.saveBase64(name, mime, base64)  -> the same, for bytes
 *
 * When it's done the page's window.__arcadeFileSaved(name, ok, where) is called.
 * Android 10 and newer: the file goes into Downloads (no permission needed).
 * Android 7 to 9: the phone's share / save sheet opens, so a grown-up picks where it goes.
 *
 * A plain <a download href="blob:..."> click works too: the download listener below reads the
 * blob in the page and hands it to saveBase64, with the name from the link's download attribute.
 *
 * Bringing a backup back needs nothing here: Capacitor's web view already opens Android's file
 * picker for <input type="file">.
 */
@CapacitorPlugin(name = "ArcadeFiles")
public class ArcadeFilesPlugin extends Plugin {

    @Override
    public void load() {
        WebView wv = bridge.getWebView();
        wv.addJavascriptInterface(new Js(), "ArcadeNativeFiles");
        wv.setDownloadListener((url, userAgent, contentDisposition, mime, length) -> {
            if (url == null) return;
            if (url.startsWith("blob:") || url.startsWith("data:") || url.startsWith("https://localhost/")) {
                // read it in the page (only the page can read its own blob: links), then save it here
                String js = "(function(u,m,g){var a=null;try{a=[].slice.call(document.querySelectorAll('a[download]'))"
                    + ".filter(function(x){return x.href===u})[0]}catch(e){}"
                    + "var n=(a&&a.getAttribute('download'))||g;"
                    + "fetch(u).then(function(r){return r.blob()}).then(function(b){var f=new FileReader();"
                    + "f.onload=function(){var s=String(f.result);ArcadeNativeFiles.saveBase64(n,b.type||m,s.slice(s.indexOf(',')+1))};"
                    + "f.readAsDataURL(b)}).catch(function(){window.__arcadeFileSaved&&window.__arcadeFileSaved(n,false,'')})})("
                    + JSONObject.quote(url) + "," + JSONObject.quote(mime == null ? "" : mime) + ","
                    + JSONObject.quote(fallbackName(url, contentDisposition, mime)) + ")";
                wv.evaluateJavascript(js, null);
            } else {
                // a file on the web: the phone's browser downloads it
                try {
                    getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception e) { /* nothing can open it */ }
            }
        });
    }

    private static String fallbackName(String url, String contentDisposition, String mime) {
        if (mime != null && mime.contains("json")) return "kids-arcade-backup.json";
        if (url.startsWith("blob:") || url.startsWith("data:")) return "kids-arcade-file";
        return URLUtil.guessFileName(url, contentDisposition, mime);
    }

    /** Keeps a file name safe: no folders, no odd characters, never empty. */
    private static String cleanName(String name, String mime) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\u0000-\\u001f]", "_").trim();
        if (n.isEmpty() || n.startsWith(".")) n = (mime != null && mime.contains("json")) ? "kids-arcade-backup.json" : "kids-arcade-file";
        if (n.length() > 100) n = n.substring(n.length() - 100);
        return n;
    }

    private void done(String name, boolean ok, String where) {
        bridge.executeOnMainThread(() -> {
            String js = "window.__arcadeFileSaved && window.__arcadeFileSaved(" + JSONObject.quote(name) + ","
                + ok + "," + JSONObject.quote(where) + ")";
            bridge.getWebView().evaluateJavascript(js, null);
            if (ok && "Downloads".equals(where)) {
                Toast.makeText(getContext(), "Saved in Downloads: " + name, Toast.LENGTH_LONG).show();
            } else if (!ok) {
                Toast.makeText(getContext(), "Couldn't save " + name, Toast.LENGTH_LONG).show();
            }
        });
    }

    private boolean save(String rawName, String rawMime, byte[] bytes) {
        final String mime = (rawMime == null || rawMime.trim().isEmpty()) ? "application/octet-stream" : rawMime.trim();
        final String name = cleanName(rawName, mime);
        new Thread(() -> {
            Context ctx = getContext();
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver cr = ctx.getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new IllegalStateException("no Downloads");
                    try (OutputStream out = cr.openOutputStream(uri)) {
                        if (out == null) throw new IllegalStateException("can't write");
                        out.write(bytes);
                    }
                    v.clear();
                    v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    cr.update(uri, v, null, null);
                    done(name, true, "Downloads");
                } else {
                    // Android 7 to 9: writing to Downloads needs a storage permission; the share / save
                    // sheet needs none, and lets a grown-up keep it in Drive, Files, mail...
                    File dir = new File(ctx.getCacheDir(), "saved");
                    if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("no folder");
                    File f = new File(dir, name);
                    try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes); }
                    Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", f);
                    Intent send = new Intent(Intent.ACTION_SEND)
                        .setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .putExtra(Intent.EXTRA_TITLE, name)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    bridge.executeOnMainThread(() -> getActivity().startActivity(Intent.createChooser(send, name)));
                    done(name, true, "share");
                }
            } catch (Exception e) {
                done(name, false, "");
            }
        }).start();
        return true;
    }

    private class Js {
        @JavascriptInterface
        public boolean saveText(String name, String mime, String text) {
            return save(name, mime, (text == null ? "" : text).getBytes(StandardCharsets.UTF_8));
        }

        @JavascriptInterface
        public boolean saveBase64(String name, String mime, String base64) {
            byte[] bytes;
            try {
                bytes = Base64.decode(base64 == null ? "" : base64, Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                done(cleanName(name, mime), false, "");
                return false;
            }
            return save(name, mime, bytes);
        }
    }
}
