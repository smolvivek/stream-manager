package com.github.smolvivek.uhf;

import android.os.Handler;
import android.os.Looper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Plain HTTP: the app reads JSON from the server and nothing else. */
final class Api {

    interface Parser<T> {
        T parse(String body) throws Exception;
    }

    interface Callback<T> {
        void onResult(T value, String error);
    }

    private static final ExecutorService POOL = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final int TIMEOUT = 8000;

    private Api() {}

    static void request(String url, Map<String, String> headers, Callback<String> callback) {
        POOL.execute(() -> {
            String body = null;
            String error = null;
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(TIMEOUT);
                connection.setReadTimeout(TIMEOUT);
                connection.setRequestProperty("Accept", "application/json");
                if (headers != null) {
                    for (Map.Entry<String, String> e : headers.entrySet()) {
                        connection.setRequestProperty(e.getKey(), e.getValue());
                    }
                }
                int code = connection.getResponseCode();
                if (code < 200 || code >= 300) error = "The server answered " + code + ".";
                else body = read(connection.getInputStream());
            } catch (IOException e) {
                error = e.getMessage() == null ? e.toString() : e.getMessage();
            } finally {
                if (connection != null) connection.disconnect();
            }
            final String result = body;
            final String problem = error;
            MAIN.post(() -> callback.onResult(result, problem));
        });
    }

    static <T> void get(String url, Parser<T> parser, Callback<T> callback) {
        request(url, null, (body, error) -> {
            if (error != null) {
                callback.onResult(null, error);
                return;
            }
            try {
                callback.onResult(parser.parse(body), null);
            } catch (Exception e) {
                callback.onResult(null, "Could not read the library: " + e.getMessage());
            }
        });
    }

    private static String read(InputStream in) throws IOException {
        try (InputStream stream = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = stream.read(buffer)) != -1) out.write(buffer, 0, read);
            return out.toString("UTF-8");
        }
    }
}
