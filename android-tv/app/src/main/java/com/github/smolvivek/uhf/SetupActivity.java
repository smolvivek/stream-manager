package com.github.smolvivek.uhf;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.MalformedURLException;
import java.net.URL;

/** First run, and the settings screen: one field, the address of the UHF TV server. */
public class SetupActivity extends Activity {

    private EditText field;
    private TextView status;
    private Button connect;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_setup);

        field = findViewById(R.id.server);
        status = findViewById(R.id.status);
        connect = findViewById(R.id.connect);

        String saved = ServerStore.get(this);
        if (saved != null) field.setText(saved);

        connect.setOnClickListener(v -> connectTo(field.getText().toString()));

        field.setOnEditorActionListener((v, actionId, event) -> {
            connectTo(field.getText().toString());
            return true;
        });
    }

    private void connectTo(String raw) {
        String server = ServerStore.normalize(raw);
        if (server == null) {
            showStatus("Enter the address of your UHF TV server.", Color.parseColor("#ffc400"));
            return;
        }
        URL url;
        try {
            url = new URL(server + "/api/now");
        } catch (MalformedURLException e) {
            showStatus("That doesn't look like a web address.", Color.parseColor("#ff3b1f"));
            return;
        }

        hideKeyboard();
        connect.setEnabled(false);
        showStatus("Connecting to " + server + "…", Color.parseColor("#84847f"));

        final String address = server;
        new Thread(() -> {
            String problem = check(url);
            runOnUiThread(() -> {
                connect.setEnabled(true);
                if (problem != null) {
                    showStatus(problem, Color.parseColor("#ff3b1f"));
                    return;
                }
                ServerStore.set(this, address);
                startActivity(new Intent(this, MainActivity.class));
                finish();
            });
        }, "connect").start();
    }

    /** Null when the server answered; otherwise what to tell the viewer. */
    private String check(URL url) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(6000);
            connection.setRequestProperty("Accept", "application/json");
            int code = connection.getResponseCode();
            if (code == 403) {
                return "The server refused this address. Add it to UHF_ALLOWED_HOSTS in the server's .env.local and restart it.";
            }
            if (code == 404) {
                return "That address answered, but there is no UHF TV server there.";
            }
            if (code < 200 || code >= 300) {
                return "The server answered " + code + ".";
            }
            return null;
        } catch (IOException e) {
            return "Can't reach it. Is the server running, and on the same network or Tailscale?";
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void showStatus(String text, int color) {
        status.setText(text);
        status.setTextColor(color);
        status.setVisibility(View.VISIBLE);
    }

    private void hideKeyboard() {
        InputMethodManager keyboard = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (keyboard != null) keyboard.hideSoftInputFromWindow(field.getWindowToken(), 0);
        field.clearFocus();
    }
}
