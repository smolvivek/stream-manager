package com.github.smolvivek.uhf;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.app.AlertDialog;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AbsListView;
import android.widget.BaseAdapter;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.TextView;

import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;

/**
 * The dial: pick a section from the rail at the top, then walk its channels with the D-pad.
 * Select one and it plays full screen, where channel up/down keeps moving through the section.
 */
public class MainActivity extends Activity {

    private Library.Session session;
    private final List<TextView> chips = new ArrayList<>();
    private ListView list;
    private Adapter adapter;
    private TextView status;
    private TextView heading;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        session = Library.Session.get();

        String server = ServerStore.get(this);
        if (server == null) {
            startActivity(new Intent(this, SetupActivity.class));
            finish();
            return;
        }
        session.server = server;

        setContentView(buildUi());
        loadSections();
    }

    private View buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.BLACK);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setPadding(Ui.dp(this, 24), Ui.dp(this, 16), Ui.dp(this, 24), 0);

        LinearLayout brandRow = new LinearLayout(this);
        brandRow.setOrientation(LinearLayout.HORIZONTAL);
        brandRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView brand = Ui.text(this, "UHF", 22f, Ui.WHITE, false);
        brand.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        TextView sub = Ui.text(this, "TV", 14f, Ui.MUTED, false);
        brandRow.addView(brand);
        brandRow.addView(sub);
        TextView spacer = new TextView(this);
        brandRow.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));
        heading = Ui.text(this, "", 12f, Ui.SIGNAL, true);
        brandRow.addView(heading);
        header.addView(brandRow);

        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.setClipToPadding(false);
        LinearLayout rail = new LinearLayout(this);
        rail.setOrientation(LinearLayout.HORIZONTAL);
        rail.setPadding(0, Ui.dp(this, 12), 0, Ui.dp(this, 10));
        scroll.addView(rail, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        header.addView(scroll);

        tagScroll = new HorizontalScrollView(this);
        tagScroll.setHorizontalScrollBarEnabled(false);
        tagScroll.setClipToPadding(false);
        tagScroll.setVisibility(View.GONE);
        tagRail = new LinearLayout(this);
        tagRail.setOrientation(LinearLayout.HORIZONTAL);
        tagRail.setPadding(0, 0, 0, Ui.dp(this, 10));
        tagScroll.addView(tagRail, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        header.addView(tagScroll);

        View rule = new View(this);
        rule.setBackgroundColor(Ui.LINE);
        header.addView(rule, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        root.addView(header);

        list = new ListView(this);
        list.setId(View.generateViewId());
        list.setBackgroundColor(Ui.BLACK);
        list.setDivider(null);
        list.setDividerHeight(0);
        list.setPadding(Ui.dp(this, 14), Ui.dp(this, 6), Ui.dp(this, 14), Ui.dp(this, 28));
        list.setClipToPadding(false);
        list.setSelector(new android.graphics.drawable.ColorDrawable(0));
        adapter = new Adapter();
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent, view, position, id) -> play(position));
        list.setOnScrollListener(new AbsListView.OnScrollListener() {
            @Override
            public void onScrollStateChanged(AbsListView view, int state) {}

            @Override
            public void onScroll(AbsListView view, int first, int visible, int total) {
                if (total > 0 && first + visible >= total - 8) loadMore();
            }
        });

        FrameLayout body = new FrameLayout(this);
        body.addView(list, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        status = Ui.text(this, "CONNECTING…", 12f, Ui.MUTED, true);
        status.setPadding(Ui.dp(this, 28), Ui.dp(this, 24), 0, 0);
        body.addView(status);
        root.addView(body, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        this.rail = rail;
        return root;
    }

    private LinearLayout rail;
    private HorizontalScrollView tagScroll;
    private LinearLayout tagRail;
    private final List<TextView> tagChips = new ArrayList<>();

    private void loadSections() {
        Api.get(session.server + "/api/library", Library::sections, (sections, error) -> {
            if (error != null) {
                status.setText("NO SIGNAL · " + error.toUpperCase());
                status.setTextColor(Ui.SIGNAL);
                return;
            }
            session.sections = sections;
            session.setSection(0);
            buildChips();
            chips.get(0).requestFocus();
        });
    }

    private void buildChips() {
        rail.removeAllViews();
        chips.clear();

        TextView search = Ui.chip(this, "SEARCH");
        search.setId(View.generateViewId());
        search.setNextFocusDownId(list.getId());
        search.setOnClickListener(v -> openSearch());
        LinearLayout.LayoutParams searchParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        searchParams.rightMargin = Ui.dp(this, 22);
        rail.addView(search, searchParams);
        for (int i = 0; i < session.sections.size(); i++) {
            Library.Section section = session.sections.get(i);
            TextView chip = Ui.chip(this, section.label + "  " + section.count);
            chip.setId(View.generateViewId());
            final int index = i;
            chip.setOnFocusChangeListener((v, hasFocus) -> {
                if (hasFocus) select(index);
            });
            chip.setOnClickListener(v -> {
                select(index);
                if (!session.items.isEmpty()) {
                    list.requestFocus();
                    list.setSelection(0);
                }
            });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            params.rightMargin = Ui.dp(this, 8);
            rail.addView(chip, params);
            chips.add(chip);
        }
    }

    private void select(int index) {
        if (index < 0 || index >= session.sections.size()) return;
        boolean changed = index != session.sectionIndex || session.items.isEmpty();
        for (int i = 0; i < chips.size(); i++) chips.get(i).setSelected(i == index);
        Library.Section section = session.sections.get(index);
        heading.setText(section.group == null ? "LIBRARY" : section.group.toUpperCase());
        buildTagChips(section);
        if (!changed) return;
        session.setSection(index);
        adapter.notifyDataSetChanged();
        list.setSelection(0);
        status.setVisibility(View.VISIBLE);
        status.setText("TUNING…");
        status.setTextColor(Ui.MUTED);
        loadMore();
    }

    /** One box for everything: the library first, then YouTube for what it does not hold. */
    private void openSearch() {
        final EditText field = new EditText(this);
        field.setHint("Films, channels, anything…");
        field.setSingleLine(true);
        field.setTextColor(Ui.WHITE);
        field.setHintTextColor(Ui.MUTED);
        field.setTextSize(18f);
        field.setBackground(Ui.rounded(this, Ui.PANEL, 6));
        field.setPadding(Ui.dp(this, 16), Ui.dp(this, 12), Ui.dp(this, 16), Ui.dp(this, 12));
        int margin = Ui.dp(this, 24);
        android.widget.FrameLayout wrap = new android.widget.FrameLayout(this);
        wrap.setPadding(margin, Ui.dp(this, 8), margin, 0);
        wrap.addView(field, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        final AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("SEARCH")
                .setView(wrap)
                .setPositiveButton("Search", (d, w) -> runSearch(field.getText().toString()))
                .setNegativeButton("Cancel", null)
                .create();
        dialog.getWindow().setSoftInputMode(
                android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        field.setOnEditorActionListener((v, action, event) -> {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
            return true;
        });
        dialog.show();
        field.requestFocus();
    }

    /** Runs the query and puts the answers in the list, newest first, YouTube at the end. */
    private void runSearch(String raw) {
        final String query = raw == null ? "" : raw.trim();
        if (query.length() < 2) {
            showStatus("TYPE AT LEAST TWO LETTERS", Ui.MUTED);
            return;
        }
        heading.setText("RESULTS");
        tagScroll.setVisibility(View.GONE);
        for (TextView chip : chips) chip.setSelected(false);
        showStatus("SEARCHING…", Ui.MUTED);

        String url;
        try {
            url = session.server + "/api/search?q=" + URLEncoder.encode(query, "UTF-8");
        } catch (Exception e) {
            showStatus("COULD NOT BUILD THAT QUERY", Ui.SIGNAL);
            return;
        }
        Api.get(url, Library::page, (page, error) -> {
            if (error != null) {
                showStatus("NO SIGNAL · " + error.toUpperCase(), Ui.SIGNAL);
                return;
            }
            session.loadResults(page);
            adapter.notifyDataSetChanged();
            list.setSelection(0);
            if (page.items.isEmpty()) {
                showStatus("NOTHING FOUND FOR \"" + query.toUpperCase() + "\"", Ui.MUTED);
                return;
            }
            list.requestFocus();
            // The count goes in the header: over the list it sat on top of the first thumbnail.
            heading.setText(page.query.toUpperCase() + "  ·  " + page.total
                    + (page.external > 0 ? "  ·  " + page.external + " FROM YOUTUBE" : ""));
            status.setVisibility(View.GONE);
        });
    }

    private void showStatus(String text, int color) {
        status.setVisibility(View.VISIBLE);
        status.setTextColor(color);
        status.setText(text);
    }

    /** The tags inside a section, as a second rail: Films > all, Bollywood, Tollywood, Hollywood. */
    private void buildTagChips(final Library.Section section) {
        tagRail.removeAllViews();
        tagChips.clear();
        if (section.tags.isEmpty()) {
            tagScroll.setVisibility(View.GONE);
            return;
        }
        tagScroll.setVisibility(View.VISIBLE);
        addTagChip(null, "All");
        for (Library.Tag tag : section.tags) addTagChip(tag.id, tag.label);

        // Explicit targets: relying on geometry here sent Down straight past the tags into the list.
        int sectionChip = chips.isEmpty() ? View.NO_ID
                : chips.get(Math.min(session.sectionIndex, chips.size() - 1)).getId();
        for (TextView chip : tagChips) {
            chip.setNextFocusUpId(sectionChip);
            chip.setNextFocusDownId(list.getId());
        }
        for (int i = 0; i < chips.size(); i++) chips.get(i).setNextFocusDownId(tagChips.get(0).getId());
        list.setNextFocusUpId(selectedTagChip(sectionChip));
    }

    /** The chip for the tag in use, so Up from the list returns there. */
    private int selectedTagChip(int fallback) {
        for (int i = 0; i < tagChips.size(); i++) if (tagChips.get(i).isSelected()) return tagChips.get(i).getId();
        return fallback;
    }

    private void addTagChip(final String id, String label) {
        final boolean active = id == null ? session.tag == null : id.equals(session.tag);
        TextView chip = Ui.chip(this, label);
        chip.setId(View.generateViewId());
        chip.setSelected(active);
        chip.setOnClickListener(v -> {
            session.setTag(id);
            for (int i = 0; i < tagChips.size(); i++) tagChips.get(i).setSelected(tagChips.get(i) == chip);
            adapter.notifyDataSetChanged();
            list.setSelection(0);
            status.setVisibility(View.VISIBLE);
            status.setText("TUNING…");
            status.setTextColor(Ui.MUTED);
            loadMore();
            list.requestFocus();
            list.setSelection(0);
        });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.rightMargin = Ui.dp(this, 8);
        tagRail.addView(chip, params);
        tagChips.add(chip);
    }

    private void loadMore() {
        if (session.loading) return;
        session.ensure(session.items.size(), (ignored, error) -> {
            status.setTextColor(Ui.MUTED);
            if (error != null) {
                status.setTextColor(Ui.SIGNAL);
                status.setText("NO SIGNAL · " + error.toUpperCase());
            } else if (session.items.isEmpty()) {
                status.setText("NOTHING IN THIS SECTION YET");
            } else {
                status.setVisibility(View.GONE);
            }
            adapter.notifyDataSetChanged();
        });
    }

    private void play(int position) {
        if (position < 0 || position >= session.items.size()) return;
        session.index = position;
        startActivity(new Intent(this, PlayerActivity.class));
    }

    private void stepSection(int delta) {
        int next = Math.max(0, Math.min(session.sectionIndex + delta, session.sections.size() - 1));
        if (next == session.sectionIndex) return;
        select(next);
        if (next < chips.size()) chips.get(next).requestFocus();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            switch (event.getKeyCode()) {
                case KeyEvent.KEYCODE_CHANNEL_UP:
                case KeyEvent.KEYCODE_PAGE_UP:
                    stepSection(-1);
                    return true;
                case KeyEvent.KEYCODE_CHANNEL_DOWN:
                case KeyEvent.KEYCODE_PAGE_DOWN:
                    stepSection(1);
                    return true;
                case KeyEvent.KEYCODE_SEARCH:
                    openSearch();
                    return true;
                case KeyEvent.KEYCODE_MENU:
                case KeyEvent.KEYCODE_SETTINGS:
                    startActivity(new Intent(this, SetupActivity.class));
                    return true;
                default:
                    break;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    protected void onResume() {
        super.onResume();
        String saved = ServerStore.get(this);
        if (saved == null) return;
        if (session.server != null && !saved.equals(session.server)) {
            session.clear();
            session.server = saved;
            loadSections();
        } else if (session.sections.isEmpty()) {
            loadSections();
        }
    }

    // ---------------------------------------------------------------- rows

    private class Adapter extends BaseAdapter {
        @Override
        public int getCount() {
            return session.items.size();
        }

        @Override
        public Object getItem(int position) {
            return session.items.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            Row row = convertView instanceof Row ? (Row) convertView : new Row(MainActivity.this);
            row.bind(session.items.get(position), position);
            return row;
        }
    }

    private class Row extends LinearLayout {

        private final ImageView thumb;
        private final TextView title;
        private final TextView meta;
        private final TextView badge;

        Row(Context context) {
            super(context);
            setOrientation(HORIZONTAL);
            setGravity(Gravity.CENTER_VERTICAL);
            setBackground(Ui.rowBackground(context));
            setPadding(Ui.dp(context, 12), Ui.dp(context, 9), Ui.dp(context, 14), Ui.dp(context, 9));

            thumb = new ImageView(context);
            thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
            thumb.setBackground(Ui.rounded(context, Ui.PANEL, 8));
            thumb.setClipToOutline(true);
            addView(thumb, new LinearLayout.LayoutParams(Ui.dp(context, 152), Ui.dp(context, 86)));

            LinearLayout words = new LinearLayout(context);
            words.setOrientation(VERTICAL);
            title = Ui.text(context, "", 17f, Ui.WHITE, false);
            title.setSingleLine(true);
            title.setEllipsize(TextUtils.TruncateAt.END);
            meta = Ui.text(context, "", 10f, Ui.MUTED, true);
            meta.setSingleLine(true);
            words.addView(title);
            words.addView(meta);
            LinearLayout.LayoutParams wordsParams = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            wordsParams.leftMargin = Ui.dp(context, 16);
            wordsParams.rightMargin = Ui.dp(context, 16);
            addView(words, wordsParams);

            badge = Ui.text(context, "", 10f, Ui.MUTED, true);
            badge.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
            addView(badge, new LinearLayout.LayoutParams(
                    Ui.dp(context, 64), ViewGroup.LayoutParams.WRAP_CONTENT));
        }

        void bind(Library.Item item, int position) {
            title.setText(item.title);
            title.setTextColor(Ui.rowColors(Ui.WHITE));
            meta.setText(line(item));
            meta.setTextColor(Ui.rowColors(Ui.MUTED));
            badge.setText(badge(item));
            badge.setTextColor(Ui.rowColors(item.isLive ? Ui.SIGNAL : Ui.MUTED));
            String url = !item.youtubeId.isEmpty()
                    ? "https://i.ytimg.com/vi/" + item.youtubeId + "/mqdefault.jpg"
                    : item.logo;
            if (url == null || url.isEmpty()) thumb.setImageDrawable(null);
            else ImageLoader.into(thumb, url);
        }

        private String line(Library.Item item) {
            String channel = item.channel == null || item.channel.isEmpty() ? item.type : item.channel;
            String age = ago(item.publishedAt);
            return age.isEmpty() ? channel.toUpperCase() : channel.toUpperCase() + "  ·  " + age;
        }

        /** "3D AGO", from the release date the server sends. */
        private String ago(String iso) {
            if (iso == null || iso.length() < 10) return "";
            try {
                long then = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
                        .parse(iso.substring(0, 10)).getTime();
                long minutes = Math.max(0, (System.currentTimeMillis() - then) / 60_000);
                if (minutes < 60) return minutes + "M AGO";
                long hours = minutes / 60;
                if (hours < 24) return hours + "H AGO";
                long days = hours / 24;
                if (days < 7) return days + "D AGO";
                if (days < 30) return (days / 7) + "W AGO";
                if (days < 365) return (days / 30) + "MO AGO";
                return (days / 365) + "Y AGO";
            } catch (Exception e) {
                return "";
            }
        }

        private String badge(Library.Item item) {
            if (item.isLive) return "LIVE";
            if (item.durationSeconds <= 0) return "";
            int seconds = item.durationSeconds;
            int hours = seconds / 3600;
            int minutes = (seconds % 3600) / 60;
            if (hours > 0) return hours + "H " + String.format("%02d", minutes) + "M";
            return minutes + "M";
        }
    }
}
