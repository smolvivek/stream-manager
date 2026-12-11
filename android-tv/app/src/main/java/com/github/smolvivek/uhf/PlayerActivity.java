package com.github.smolvivek.uhf;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.TextureView;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.hls.HlsMediaSource;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;

import java.util.HashMap;
import java.util.Map;

/**
 * Full screen, like a television: the section keeps playing while channel up/down moves through
 * it, and the on-screen display fades in on every change.
 */
public class PlayerActivity extends Activity {

    private static final long OSD_MILLIS = 4000;

    private Library.Session session;
    private FrameLayout stage;
    private LinearLayout osd;
    private TextView osdTitle;
    private TextView osdMeta;
    private TextView message;

    private ExoPlayer player;
    private TextureView videoView;
    private WebView web;
    private String playing;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable fade = () -> osd.animate().alpha(0f).setDuration(300).start();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        session = Library.Session.get();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(build());
        play();
    }

    private View build() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        stage = new FrameLayout(this);
        root.addView(stage, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        message = Ui.text(this, "", 14f, Ui.MUTED, true);
        message.setGravity(Gravity.CENTER);
        message.setVisibility(View.GONE);
        root.addView(message, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        osd = new LinearLayout(this);
        osd.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable scrim = new GradientDrawable(
                GradientDrawable.Orientation.BOTTOM_TOP,
                new int[]{0xE6000000, 0x00000000});
        osd.setBackground(scrim);
        osd.setPadding(Ui.dp(this, 40), Ui.dp(this, 56), Ui.dp(this, 40), Ui.dp(this, 32));

        osdTitle = Ui.text(this, "", 26f, Ui.WHITE, false);
        osdTitle.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        osdTitle.setSingleLine(true);
        osdTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);
        osdMeta = Ui.text(this, "", 11f, Ui.SIGNAL, true);
        osd.addView(osdTitle);
        osd.addView(osdMeta);

        FrameLayout.LayoutParams osdParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        osdParams.gravity = Gravity.BOTTOM;
        root.addView(osd, osdParams);
        return root;
    }

    // ------------------------------------------------------------- playing

    private void play() {
        Library.Item item = session.current();
        if (item == null) {
            showMessage("NO CHANNEL");
            return;
        }
        if (item.id.equals(playing)) return;
        playing = item.id;
        hideMessage();
        stop();

        if (item.isEmbed()) startEmbed(item);
        else startStream(item);

        updateOsd(item);
        showOsd();
    }

    private void startStream(Library.Item item) {
        Map<String, String> headers = new HashMap<>();
        if (item.referer != null && !item.referer.isEmpty()) headers.put("Referer", item.referer);
        if (item.userAgent != null && !item.userAgent.isEmpty()) headers.put("User-Agent", item.userAgent);

        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true);
        if (headers.containsKey("User-Agent")) http.setUserAgent(headers.get("User-Agent"));
        if (!headers.isEmpty()) http.setDefaultRequestProperties(headers);

        String url = item.playableUrl(session.server);
        MediaSource source = "hls".equals(item.type)
                ? new HlsMediaSource.Factory(http).createMediaSource(MediaItem.fromUri(url))
                : new ProgressiveMediaSource.Factory(http).createMediaSource(MediaItem.fromUri(url));

        player = new ExoPlayer.Builder(this).build();
        // A TextureView, not the player's SurfaceView: on this TV the SurfaceView's layer is
        // never composited (logcat: "computeScreenBounds - NO PARENT") and the picture stays
        // black. A TextureView draws inside the view hierarchy, which works everywhere.
        videoView = new TextureView(this);
        stage.addView(videoView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        player.setVideoTextureView(videoView);

        player.addListener(new Player.Listener() {
            @Override
            public void onPlayerError(PlaybackException error) {
                showMessage("NO SIGNAL · " + shortReason(error));
            }
        });
        player.setMediaSource(source);
        player.prepare();
        player.setPlayWhenReady(true);
    }

    private void startEmbed(Library.Item item) {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.addJavascriptInterface(new Bridge(), "uhfNative");
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return false;
            }
        });
        web.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                android.util.Log.d("UhfTvWeb", message.message() + " @" + message.lineNumber());
                return true;
            }
        });

        if ("youtube".equals(item.type)) {
            // YouTube refuses a player loaded as the top document (error 153), and DOM access to a
            // cross-origin frame is impossible. So: an iframe driven by the official IFrame API,
            // on a page whose origin is the server, which is also how the web app does it.
            web.loadDataWithBaseURL(session.server + "/", youtubePage(item), "text/html", "utf-8", null);
        } else {
            web.loadUrl(item.playableUrl(session.server));
        }

        stage.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
    }

    /** A player with no chrome of its own: the OSD does that job, and the remote drives it. */
    private String youtubePage(Library.Item item) {
        String origin = session.server;
        return "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}"
                + "#p{width:100%;height:100%}</style></head><body><div id='p'></div>"
                + "<script src='https://www.youtube.com/iframe_api'></script>"
                + "<script>var player;window.onerror=function(m,s,l){console.log('JSERROR '+m+' '+s+':'+l);};"
                + "function onYouTubeIframeAPIReady(){console.log('API READY');player=new YT.Player('p',{videoId:'" + item.youtubeId + "',"
                + "playerVars:{autoplay:1,controls:0,rel:0,modestbranding:1,playsinline:1,"
                + "iv_load_policy:3,disablekb:1,origin:'" + origin + "'},"
                + "events:{onReady:function(e){e.target.playVideo();e.target.setVolume(100);},"
                + "onStateChange:function(e){if(e.data===1&&window.uhfNative)uhfNative.playing();},"
                + "onError:function(e){if(window.uhfNative)uhfNative.youtubeError(e.data);}}});}"
                + "window.uhf={"
                + "toggle:function(){if(!player)return;"
                + "player.getPlayerState()===1?player.pauseVideo():player.playVideo();},"
                + "seek:function(d){if(!player)return;"
                + "player.seekTo(Math.max(0,player.getCurrentTime()+d),true);}};"
                + "</script></body></html>";
    }

    /**
     * YouTube's own verdict on a video: 100 is gone, 101 and 150 mean the owner does not allow it
     * to be embedded. Either way there is nothing to watch here, so the dial moves on.
     */
    private final class Bridge {
        @JavascriptInterface
        public void youtubeError(final int code) {
            runOnUiThread(() -> {
                if (code != 100 && code != 101 && code != 150) {
                    showMessage("NO SIGNAL · YOUTUBE " + code);
                    return;
                }
                if (++skipped > 5) {
                    skipped = 0;
                    showMessage("NOTHING PLAYABLE IN THIS SECTION");
                    return;
                }
                showMessage("UNAVAILABLE · SKIPPING");
                step(1);
            });
        }

        @JavascriptInterface
        public void playing() {
            runOnUiThread(() -> skipped = 0);
        }
    }

    /** Consecutive videos YouTube refused; a cap keeps a wall of them from spinning forever. */
    private int skipped;

    private void stop() {
        if (player != null) {
            player.release();
            player = null;
        }
        if (videoView != null) {
            stage.removeView(videoView);
            videoView = null;
        }
        if (web != null) {
            stage.removeView(web);
            web.destroy();
            web = null;
        }
    }

    /** Moves through the section; loads the next page when the dial runs past what we have. */
    private void step(int delta) {
        if (session.items.isEmpty()) return;
        int next = session.index + delta;
        if (next < 0) {
            next = 0;
        } else if (session.total > 0 && next >= session.total) {
            next = session.total - 1;
        }
        if (next == session.index) {
            showOsd();
            return;
        }
        session.index = next;
        if (next >= session.items.size()) {
            session.ensure(next, (ignored, error) -> {
                if (error != null) showMessage("NO SIGNAL · " + error);
                else play();
            });
            showOsd();
            return;
        }
        play();
    }

    private void togglePlay() {
        if (player != null) {
            player.setPlayWhenReady(!player.getPlayWhenReady());
            showOsd();
        } else if (web != null) {
            web.evaluateJavascript("window.uhf&&window.uhf.toggle()", null);
            showOsd();
        }
    }

    private void seek(int seconds) {
        Library.Item item = session.current();
        if (item == null || item.isLive) return;
        if (player != null) {
            player.seekTo(Math.max(0, player.getCurrentPosition() + seconds * 1000L));
            showOsd();
        } else if (web != null && "youtube".equals(item.type)) {
            web.evaluateJavascript("window.uhf&&window.uhf.seek(" + seconds + ")", null);
            showOsd();
        }
    }

    // ----------------------------------------------------------------- osd

    private void updateOsd(Library.Item item) {
        osdTitle.setText(item.title);
        StringBuilder meta = new StringBuilder();
        Library.Section section = session.section();
        if (section != null) meta.append(section.label.toUpperCase()).append("  ·  ");
        int total = session.total > 0 ? session.total : session.items.size();
        meta.append("CH ").append(String.format("%03d", session.index + 1)).append("/").append(total);
        if (item.isLive) meta.append("  ·  LIVE");
        else if (item.durationSeconds > 0) meta.append("  ·  ").append(clock(item.durationSeconds));
        osdMeta.setText(meta.toString());
    }

    private void showOsd() {
        osd.animate().cancel();
        osd.setAlpha(1f);
        osd.setVisibility(View.VISIBLE);
        handler.removeCallbacks(fade);
        handler.postDelayed(fade, OSD_MILLIS);
    }

    private void showMessage(String text) {
        message.setText(text.toUpperCase());
        message.setTextColor(Ui.MUTED);
        message.setVisibility(View.VISIBLE);
        osd.setAlpha(0f);
    }

    private void hideMessage() {
        message.setVisibility(View.GONE);
    }

    private boolean isYouTube() {
        Library.Item item = session.current();
        return item != null && "youtube".equals(item.type);
    }

    private static String clock(int seconds) {
        int hours = seconds / 3600;
        int minutes = (seconds % 3600) / 60;
        int rest = seconds % 60;
        if (hours > 0) return String.format("%d:%02d:%02d", hours, minutes, rest);
        return String.format("%d:%02d", minutes, rest);
    }

    private static String shortReason(PlaybackException error) {
        String name = error.getErrorCodeName();
        return name == null ? "PLAYBACK FAILED" : name.replace('_', ' ');
    }

    // ---------------------------------------------------------------- keys

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
            switch (event.getKeyCode()) {
                case KeyEvent.KEYCODE_CHANNEL_UP:
                case KeyEvent.KEYCODE_MEDIA_PREVIOUS:
                    step(-1);
                    return true;
                case KeyEvent.KEYCODE_CHANNEL_DOWN:
                case KeyEvent.KEYCODE_MEDIA_NEXT:
                    step(1);
                    return true;
                case KeyEvent.KEYCODE_DPAD_UP:
                case KeyEvent.KEYCODE_PAGE_UP:
                    step(-1);
                    return true;
                case KeyEvent.KEYCODE_DPAD_DOWN:
                case KeyEvent.KEYCODE_PAGE_DOWN:
                    step(1);
                    return true;
                case KeyEvent.KEYCODE_DPAD_LEFT:
                    if (web == null || isYouTube()) {
                        seek(-10);
                        return true;
                    }
                    break;
                case KeyEvent.KEYCODE_DPAD_RIGHT:
                    if (web == null || isYouTube()) {
                        seek(10);
                        return true;
                    }
                    break;
                case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
                case KeyEvent.KEYCODE_SPACE:
                    togglePlay();
                    return true;
                case KeyEvent.KEYCODE_DPAD_CENTER:
                case KeyEvent.KEYCODE_ENTER:
                    if (osd.getAlpha() > 0f) handler.removeCallbacks(fade);
                    osd.animate().cancel();
                    osd.setAlpha(osd.getAlpha() > 0f ? 0f : 1f);
                    if (osd.getAlpha() > 0f) handler.postDelayed(fade, OSD_MILLIS);
                    return true;
                case KeyEvent.KEYCODE_MENU:
                case KeyEvent.KEYCODE_SETTINGS:
                    startActivity(new android.content.Intent(this, SetupActivity.class));
                    return true;
                default:
                    break;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) player.setPlayWhenReady(false);
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        if (player != null && !isFinishing()) player.setPlayWhenReady(true);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        stop();
        super.onDestroy();
    }
}
