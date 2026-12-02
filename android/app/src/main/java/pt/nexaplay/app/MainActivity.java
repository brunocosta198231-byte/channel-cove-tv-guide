package pt.nexaplay.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://channel-cove-tv-guide.lovable.app";
    private WebView webView;
    private boolean playerOpen;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && !isAppOrigin(request.getUrl());
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "NexaNativePlayer",
                Collections.singleton(ORIGIN), (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && isAppOrigin(origin)) openPlayer(message.getData());
                });
        }
        setContentView(webView);
        immersive();
        if (state == null || webView.restoreState(state) == null) webView.loadUrl(ORIGIN);
    }

    private static boolean isAppOrigin(Uri url) {
        return "https".equals(url.getScheme())
            && "channel-cove-tv-guide.lovable.app".equals(url.getHost())
            && (url.getPort() == -1 || url.getPort() == 443);
    }

    private void openPlayer(String message) {
        if (playerOpen || message == null) return;
        try {
            JSONObject arguments = new JSONObject(message);
            Uri stream = Uri.parse(arguments.getString("url"));
            if (!isAppOrigin(stream) || !"/api/stream".equals(stream.getPath())
                    || stream.getQueryParameter("t") == null) return;
            Intent playback = new Intent(this, PlaybackActivity.class)
                .setData(stream)
                .putExtra("live", arguments.getBoolean("live"))
                .putExtra("title", arguments.optString("title", ""))
                .putExtra("progressKey", arguments.optString("progressKey", ""))
                .putExtra("startPosition", Math.max(0, (long) (arguments.optDouble("startPosition", 0) * 1000)));
            playerOpen = true;
            startActivityForResult(playback, 1);
        } catch (JSONException ignored) {
            // Discard incomplete messages from the web player.
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == 1) playerOpen = false;
    }

    @Override
    protected void onResume() {
        super.onResume();
        String progress = getSharedPreferences("playback", MODE_PRIVATE).getString("progress", null);
        if (progress != null && webView != null && isAppOrigin(Uri.parse(webView.getUrl() == null ? "" : webView.getUrl()))) {
            webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('nexa-progress',{detail:JSON.parse(" + JSONObject.quote(progress) + ")}));", null);
            getSharedPreferences("playback", MODE_PRIVATE).edit().remove("progress").apply();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        webView.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }

    private void immersive() {
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }
}
