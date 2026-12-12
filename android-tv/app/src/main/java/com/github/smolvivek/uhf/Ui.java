package com.github.smolvivek.uhf;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.TextView;

/** The same tokens as app/globals.css: black field, hairline rules, one signal red. */
final class Ui {

    static final int BLACK = 0xFF0A0A09;
    static final int PANEL = 0xFF161614;
    static final int LINE = 0xFF2A2A27;
    static final int WHITE = 0xFFF4F4F0;
    static final int MUTED = 0xFF84847F;
    static final int SIGNAL = 0xFFFF3B1F;

    private Ui() {}

    static int dp(Context c, float value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value,
                c.getResources().getDisplayMetrics()));
    }

    static TextView text(Context c, String value, float sp, int color, boolean mono) {
        TextView view = new TextView(c);
        view.setText(value);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        view.setTextColor(color);
        view.setGravity(Gravity.CENTER_VERTICAL);
        view.setTypeface(mono
                ? android.graphics.Typeface.MONOSPACE
                : android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.NORMAL));
        if (mono) {
            view.setLetterSpacing(0.08f);
            view.setAllCaps(true);
        }
        return view;
    }

    static TextView chip(Context c, String label) {
        TextView view = text(c, label, 12f, MUTED, true);
        view.setPadding(dp(c, 12), dp(c, 9), dp(c, 12), dp(c, 9));
        view.setFocusable(true);
        view.setFocusableInTouchMode(true);
        view.setClickable(true);
        view.setBackground(chipBackground(c));
        view.setTextColor(chipColors());
        return view;
    }

    /** A filled shape with rounded corners. */
    static GradientDrawable rounded(Context c, int color, float radiusDp) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(c, radiusDp));
        return shape;
    }

    /** Faint rule under the header, as in the web layout. */
    static GradientDrawable hairline(Context c, int color) {
        GradientDrawable line = new GradientDrawable();
        line.setColor(color);
        line.setSize(1, 1);
        return line;
    }

    private static StateListDrawable chipBackground(Context c) {
        StateListDrawable states = new StateListDrawable();
        states.addState(new int[]{android.R.attr.state_focused}, rounded(c, WHITE, 999));
        states.addState(new int[]{android.R.attr.state_selected}, rounded(c, PANEL, 999));
        states.addState(new int[]{}, new GradientDrawable());
        return states;
    }

    private static ColorStateList chipColors() {
        return new ColorStateList(
                new int[][]{
                        new int[]{android.R.attr.state_focused},
                        new int[]{android.R.attr.state_selected},
                        new int[]{},
                },
                new int[]{BLACK, WHITE, MUTED});
    }

    static StateListDrawable rowBackground(Context c) {
        StateListDrawable states = new StateListDrawable();
        states.addState(new int[]{android.R.attr.state_selected}, rounded(c, WHITE, 8));
        states.addState(new int[]{android.R.attr.state_focused}, rounded(c, 0x14F4F4F0, 8));
        states.addState(new int[]{}, new GradientDrawable());
        return states;
    }

    static ColorStateList rowColors(int normal) {
        return new ColorStateList(
                new int[][]{new int[]{android.R.attr.state_selected}, new int[]{}},
                new int[]{BLACK, normal});
    }
}
