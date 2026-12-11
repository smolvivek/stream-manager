package com.github.smolvivek.uhf;

import android.content.Context;
import android.content.SharedPreferences;

/** The one setting the app has: where the UHF TV server is. */
final class ServerStore {

    private static final String FILE = "uhf-tv";
    private static final String KEY = "server";

    private ServerStore() {}

    static String get(Context context) {
        String value = prefs(context).getString(KEY, null);
        return value == null || value.isEmpty() ? null : value;
    }

    static void set(Context context, String url) {
        prefs(context).edit().putString(KEY, url).apply();
    }

    static void clear(Context context) {
        prefs(context).edit().remove(KEY).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    /**
     * "192.168.1.10:3456" becomes "http://192.168.1.10:3456". Trailing slashes are dropped,
     * so {@code server + "/api/now"} is always well formed.
     */
    static String normalize(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) return null;
        if (!value.matches("(?i)^https?://.+")) value = "http://" + value;
        while (value.endsWith("/")) value = value.substring(0, value.length() - 1);
        return value;
    }
}
