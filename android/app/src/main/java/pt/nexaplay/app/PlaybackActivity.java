package pt.nexaplay.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.Toast;
import androidx.media3.common.C;
import androidx.media3.common.Tracks;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;

public class PlaybackActivity extends Activity {
    private PlayerView playerView;
    private ExoPlayer player;
    private long position;
    private boolean playWhenReady = true;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        playerView = new PlayerView(this);
        setContentView(playerView);
        if (state != null) {
            position = state.getLong("position");
            playWhenReady = state.getBoolean("playWhenReady", true);
        }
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
        playerView.setShowSubtitleButton(true);
        playerView.setPlayer(player);
        playerView.requestFocus();
        player.setMediaItem(item.build());
        if (!live) player.seekTo(position);
        player.setPlayWhenReady(playWhenReady);
        player.addListener(new Player.Listener() {
            private boolean announced;
            @Override
            public void onTracksChanged(Tracks tracks) {
                // Show which subtitle track was chosen (Portuguese preferred by the track selector).
                if (announced) return;
                for (Tracks.Group g : tracks.getGroups()) {
                    if (g.getType() != C.TRACK_TYPE_TEXT) continue;
                    for (int i = 0; i < g.length; i++) if (g.isTrackSelected(i)) {
                        androidx.media3.common.Format f = g.getTrackFormat(i);
                        String name = f.label != null ? f.label : f.language != null ? f.language : "Legendas";
                        Toast.makeText(PlaybackActivity.this, "Legendas: " + name, Toast.LENGTH_LONG).show();
                        announced = true; return;
                    }
                }
            }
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
    }

    @Override
    protected void onStop() {
        savePlayback();
        playerView.setPlayer(null);
        player.release();
        player = null;
        super.onStop();
    }
}
