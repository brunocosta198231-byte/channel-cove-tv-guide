package pt.nexaplay.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import org.json.JSONObject;
import org.json.JSONException;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.widget.Toast;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.Tracks;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.TrackSelectionDialogBuilder;
import java.util.Locale;

/** Native player for movies/episodes with a TiviMate-style bar: title, pill buttons
 *  (Pausar / Áudio / Legendas / Fechar) and a timeline with 2-minute jump buttons. */
public class PlaybackActivity extends Activity {
    private static final int GOLD = 0xFFE8C15A, PILL = 0xE6262A3A, DARK = 0xFF14141C;
    private static final long JUMP = 120_000, HIDE_MS = 4000;
    private PlayerView playerView;
    private ExoPlayer player;
    private long position;
    private long lastProgressWrite;
    private boolean playWhenReady = true;
    private LinearLayout bar;
    private Button playBtn, subsBtn;
    private TextView cur, total;
    private SeekBar seek;
    private boolean dragging;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable hide = () -> { if (bar != null) bar.setVisibility(View.GONE); };
    private final Runnable tick = new Runnable() { public void run() { refresh(); ui.postDelayed(this, 500); } };

    private int dp(float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    private GradientDrawable round(int color, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(dp(30)); g.setColor(color);
        if (stroke != 0) g.setStroke(dp(3), stroke);
        return g;
    }

    private Button pill(String text, boolean primary) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextSize(16); b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary ? DARK : Color.WHITE);
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_focused}, round(primary ? GOLD : 0xFF3A3F55, Color.WHITE));
        s.addState(new int[]{}, round(primary ? GOLD : PILL, 0));
        b.setBackground(s); b.setStateListAnimator(null);
        b.setPadding(dp(22), 0, dp(22), 0); b.setMinWidth(0); b.setMinimumWidth(0);
        b.setFocusable(true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(48));
        lp.setMarginEnd(dp(14)); b.setLayoutParams(lp);
        return b;
    }

    private Button jump(String text, long delta) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextSize(13); b.setTypeface(Typeface.DEFAULT_BOLD); b.setTextColor(Color.WHITE);
        StateListDrawable s = new StateListDrawable();
        GradientDrawable on = new GradientDrawable(); on.setShape(GradientDrawable.OVAL); on.setColor(0x55FFFFFF); on.setStroke(dp(3), GOLD);
        GradientDrawable off = new GradientDrawable(); off.setShape(GradientDrawable.OVAL); off.setColor(0x00000000); off.setStroke(dp(2), 0x99FFFFFF);
        s.addState(new int[]{android.R.attr.state_focused}, on); s.addState(new int[]{}, off);
        b.setBackground(s); b.setStateListAnimator(null); b.setPadding(0, 0, 0, 0); b.setMinWidth(0); b.setMinimumWidth(0);
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(52), dp(52)));
        b.setOnClickListener(v -> seekBy(delta));
        // Holding OK on the button scrubs continuously, one second per key repeat.
        b.setOnKeyListener((v, code, e) -> {
            if ((code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER) && e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() > 0) {
                seekBy(delta > 0 ? 1000 : -1000); return true;
            }
            return false;
        });
        return b;
    }

    private TextView label(float size) {
        TextView t = new TextView(this); t.setTextColor(Color.WHITE); t.setTextSize(size); return t;
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        playerView = new PlayerView(this);
        playerView.setUseController(false);
        root.addView(playerView, new FrameLayout.LayoutParams(-1, -1));
        // Phone touch: single tap toggles the bar, double tap on left/right half seeks 15 s.
        GestureDetector gd = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent e) { return true; }
            @Override public boolean onSingleTapConfirmed(MotionEvent e) {
                if (bar.getVisibility() == View.VISIBLE) { ui.removeCallbacks(hide); bar.setVisibility(View.GONE); } else wake();
                return true;
            }
            @Override public boolean onDoubleTap(MotionEvent e) {
                boolean fwd = e.getX() > playerView.getWidth() / 2f;
                seekBy(fwd ? 15000 : -15000);
                Toast.makeText(PlaybackActivity.this, fwd ? "+15 s" : "−15 s", Toast.LENGTH_SHORT).show();
                return true;
            }
        });
        playerView.setOnTouchListener((v, e) -> gd.onTouchEvent(e));

        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setPadding(dp(40), dp(80), dp(40), dp(28));
        GradientDrawable shade = new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xF0000000, 0xA0000000, 0x00000000});
        bar.setBackground(shade);

        TextView title = label(24); title.setTypeface(Typeface.DEFAULT_BOLD); title.setSingleLine(true);
        title.setText(getIntent().getStringExtra("title"));
        bar.addView(title);

        LinearLayout buttons = new LinearLayout(this);
        buttons.setPadding(0, dp(14), 0, dp(14));
        playBtn = pill("Pausar", true);
        playBtn.setOnClickListener(v -> { if (player != null) { player.setPlayWhenReady(!player.getPlayWhenReady()); refresh(); } wake(); });
        Button audio = pill("Áudio", false);
        audio.setOnClickListener(v -> tracks(C.TRACK_TYPE_AUDIO, "Áudio"));
        subsBtn = pill("Legendas", false);
        subsBtn.setOnClickListener(v -> tracks(C.TRACK_TYPE_TEXT, "Legendas"));
        Button close = pill("Fechar", false);
        close.setOnClickListener(v -> finish());
        buttons.addView(playBtn); buttons.addView(audio); buttons.addView(subsBtn); buttons.addView(close);
        bar.addView(buttons);

        LinearLayout line = new LinearLayout(this);
        line.setGravity(Gravity.CENTER_VERTICAL);
        cur = label(16); total = label(16);
        seek = new SeekBar(this);
        seek.setFocusable(true);
        seek.setKeyProgressIncrement(10);
        seek.getProgressDrawable().setTint(GOLD);
        seek.getThumb().setTint(GOLD);
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean user) { if (user && player != null) { player.seekTo(p * 1000L); cur.setText(fmt(p * 1000L)); if (!dragging) wake(); } }
            public void onStartTrackingTouch(SeekBar s) { dragging = true; ui.removeCallbacks(hide); }
            public void onStopTrackingTouch(SeekBar s) { dragging = false; wake(); }
        });
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(0, dp(40), 1f);
        sp.setMargins(dp(12), 0, dp(12), 0);
        Button back = jump("−2m", -JUMP), fwd = jump("+2m", JUMP);
        LinearLayout.LayoutParams gap = new LinearLayout.LayoutParams(-2, -2); gap.setMargins(dp(16), 0, dp(4), 0);
        line.addView(back);
        line.addView(cur, gap);
        line.addView(seek, sp);
        line.addView(total);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(dp(52), dp(52)); fp.setMarginStart(dp(16));
        line.addView(fwd, fp);
        bar.addView(line);

        bar.setClickable(true);
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(root);
        position = Math.max(0, getIntent().getLongExtra("startPosition", 0));
        if (state != null) {
            position = state.getLong("position");
            playWhenReady = state.getBoolean("playWhenReady", true);
        }
    }

    private static String fmt(long ms) {
        long s = Math.max(0, ms / 1000), h = s / 3600, m = (s % 3600) / 60, x = s % 60;
        return h > 0 ? String.format(Locale.ROOT, "%d:%02d:%02d", h, m, x) : String.format(Locale.ROOT, "%d:%02d", m, x);
    }

    private void refresh() {
        if (player == null) return;
        playBtn.setText(player.getPlayWhenReady() ? "Pausar" : "Reproduzir");
        long d = player.getDuration();
        if (d != C.TIME_UNSET && d > 0) { seek.setMax((int) (d / 1000)); total.setText(fmt(d)); }
        if (!dragging) seek.setProgress((int) (player.getCurrentPosition() / 1000));
        cur.setText(fmt(player.getCurrentPosition()));
        if (System.currentTimeMillis() - lastProgressWrite >= 5000) savePlayback();
    }

    private void seekBy(long delta) {
        if (player == null) return;
        long d = player.getDuration();
        long to = Math.max(0, player.getCurrentPosition() + delta);
        if (d != C.TIME_UNSET && d > 0) to = Math.min(to, d);
        player.seekTo(to); refresh(); wake();
    }

    private void wake() {
        boolean wasHidden = bar.getVisibility() != View.VISIBLE;
        bar.setVisibility(View.VISIBLE);
        if (wasHidden) playBtn.requestFocus();
        ui.removeCallbacks(hide);
        ui.postDelayed(hide, HIDE_MS);
    }

    private void tracks(int type, String title) {
        if (player == null) return;
        ui.removeCallbacks(hide);
        android.app.Dialog d = new TrackSelectionDialogBuilder(this, title, player, type).setShowDisableOption(type == C.TRACK_TYPE_TEXT).build();
        d.setOnDismissListener(x -> { updateSubsLabel(player.getCurrentTracks()); wake(); });
        d.show();
    }

    private void updateSubsLabel(Tracks tracks) {
        for (Tracks.Group g : tracks.getGroups()) {
            if (g.getType() != C.TRACK_TYPE_TEXT) continue;
            for (int i = 0; i < g.length; i++) if (g.isTrackSelected(i)) {
                Format f = g.getTrackFormat(i);
                subsBtn.setText("Legendas · " + (f.label != null ? f.label : f.language != null ? f.language : "Ligadas"));
                return;
            }
        }
        subsBtn.setText("Legendas");
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_DPAD_LEFT || k == KeyEvent.KEYCODE_DPAD_RIGHT) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) seekBy(k == KeyEvent.KEYCODE_DPAD_LEFT ? -15000 : 15000);
            return true;
        }
        if (e.getAction() == KeyEvent.ACTION_DOWN) {
            if (k == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) { seekBy(e.getRepeatCount() > 0 ? 1000 : JUMP); return true; }
            if (k == KeyEvent.KEYCODE_MEDIA_REWIND) { seekBy(e.getRepeatCount() > 0 ? -1000 : -JUMP); return true; }
            if (k == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE && player != null) { player.setPlayWhenReady(!player.getPlayWhenReady()); refresh(); wake(); return true; }
            if (k != KeyEvent.KEYCODE_BACK) {
                // First key press only reveals the bar, like TiviMate.
                if (bar.getVisibility() != View.VISIBLE) { wake(); return true; }
                wake();
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    protected void onStart() {
        super.onStart();
        MediaItem.Builder item = new MediaItem.Builder().setUri(getIntent().getData());
        boolean live = getIntent().getBooleanExtra("live", false);
        if (live) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        // Movies arrive as a redirect from the app to the provider's (often http://) host: allow https->http redirects.
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
            .setUserAgent("VLC/3.0.20 LibVLC/3.0.20")
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15000).setReadTimeoutMs(20000);
        player = new ExoPlayer.Builder(this)
            .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http)))
            .build();
        // Subtitles on by default (Portuguese first, else any) and Portuguese audio when available.
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
            .setPreferredTextLanguages("pt", "por", "pt-PT", "pt-BR")
            .setSelectUndeterminedTextLanguage(true)
            .setPreferredAudioLanguages("pt", "por")
            .build());
        playerView.setPlayer(player);
        player.setMediaItem(item.build());
        if (!live) player.seekTo(position);
        player.setPlayWhenReady(playWhenReady);
        player.addListener(new Player.Listener() {
            @Override public void onTracksChanged(Tracks tracks) { updateSubsLabel(tracks); }
            @Override public void onPlayWhenReadyChanged(boolean p, int r) { refresh(); }
            @Override
            public void onPlayerError(PlaybackException error) {
                new AlertDialog.Builder(PlaybackActivity.this)
                    .setMessage("Não foi possível reproduzir este conteúdo (" + error.getErrorCodeName() + ").")
                    .setPositiveButton("Voltar", (dialog, button) -> finish())
                    .setOnCancelListener(dialog -> finish())
                    .show();
            }
        });
        player.prepare();
        ui.post(tick);
        wake();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        savePlayback();
        state.putLong("position", position);
        state.putBoolean("playWhenReady", playWhenReady);
        super.onSaveInstanceState(state);
    }

    private void savePlayback() {
        if (player == null) return;
        position = player.getCurrentPosition();
        playWhenReady = player.getPlayWhenReady();
        long duration = player.getDuration();
        if (duration == C.TIME_UNSET || duration < 0) duration = 0;
        try {
            JSONObject progress = new JSONObject();
            progress.put("key", getIntent().getStringExtra("progressKey"));
            progress.put("position", player.getPlaybackState() == Player.STATE_ENDED ? 0 : position / 1000.0);
            progress.put("duration", duration / 1000.0);
            getSharedPreferences("playback", MODE_PRIVATE).edit().putString("progress", progress.toString()).apply();
            lastProgressWrite = System.currentTimeMillis();
        } catch (JSONException ignored) { }
    }

    @Override
    public void finish() {
        savePlayback();
        super.finish();
    }

    @Override
    protected void onStop() {
        ui.removeCallbacks(tick); ui.removeCallbacks(hide);
        savePlayback();
        playerView.setPlayer(null);
        if (player != null) player.release();
        player = null;
        super.onStop();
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
