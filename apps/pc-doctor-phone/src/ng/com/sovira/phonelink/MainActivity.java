package ng.com.sovira.phonelink;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {

    private static final int REQ_STORAGE = 1001;
    private static final int DISCOVERY_PORT = 47899;

    private PhoneFileServer fileServer;
    private Handler mainHandler;
    private SharedPreferences prefs;

    private TextView permStatusText;
    private Button permBtn;
    private TextView discoveredText;
    private EditText pcHostInput;
    private EditText pinInput;
    private Button pasteBtn;
    private Button connectBtn;
    private TextView statusBadge;
    private TextView logText;

    // Connected PC -> Phone Cards
    private LinearLayout pcReceivedCard;
    private LinearLayout pcReceivedList;
    private LinearLayout pcBrowseCard;
    private LinearLayout pcBrowseList;
    private TextView pcTransferStatus;
    private final List<Button> pcTabButtons = new ArrayList<>();
    private final List<String> receivedFromPcItems = new ArrayList<>();

    private volatile boolean discoveryRunning = false;
    private DatagramSocket discoverySocket;
    private volatile boolean connectedToPc = false;
    private String connectedPcUrl = "";
    private String connectedPin = "";
    private int pcPort = 47890;
    private String activePcFolder = "Downloads";

    private final Runnable heartbeatRunnable = new Runnable() {
        @Override
        public void run() {
            if (!connectedToPc || fileServer == null || !fileServer.isRunning()) return;
            registerWithPcAsync(connectedPcUrl, connectedPin, true);
            mainHandler.postDelayed(this, 8000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mainHandler = new Handler(Looper.getMainLooper());
        prefs = getSharedPreferences("sovira_phone_link", MODE_PRIVATE);

        fileServer = new PhoneFileServer(this, new PhoneFileServer.Listener() {
            @Override
            public void onLog(final String message) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        logText.setText(message);
                    }
                });
            }

            @Override
            public void onActivityCount(final int count) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        if (connectedToPc) {
                            statusBadge.setText("● Connected • Two-way Wi-Fi active (" + count + " ops)");
                        }
                    }
                });
            }

            @Override
            public void onFileReceivedFromPc(final String fileName, final String savedPath, final long sizeBytes) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        double mb = Math.round((sizeBytes / (1024.0 * 1024.0)) * 100.0) / 100.0;
                        String entry = fileName + " (" + mb + " MB) • Saved to Phone Download";
                        receivedFromPcItems.add(0, entry);
                        if (receivedFromPcItems.size() > 25) {
                            receivedFromPcItems.remove(receivedFromPcItems.size() - 1);
                        }
                        renderReceivedFromPcList();
                    }
                });
            }
        });

        buildUi();
        refreshPermissionUi();
        startLanDiscovery();
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshPermissionUi();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        stopLanDiscovery();
        disconnectBridge();
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private GradientDrawable cardBg(int color, int strokeColor, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        if (strokeColor != 0) d.setStroke(dp(1), strokeColor);
        return d;
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#020617"));
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(16), dp(28), dp(16), dp(36));
        scroll.addView(root);

        // Header Card
        LinearLayout headerCard = makeCard();
        TextView title = new TextView(this);
        title.setText("Sovira Phone Link");
        title.setTextColor(Color.WHITE);
        title.setTextSize(22);
        title.setTypeface(null, Typeface.BOLD);
        headerCard.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Two-way offline Wi-Fi File Manager — browse ALL phone folders on PC AND view/save PC files right here on your phone.");
        sub.setTextColor(Color.parseColor("#94A3B8"));
        sub.setTextSize(13);
        sub.setPadding(0, dp(6), 0, 0);
        headerCard.addView(sub);

        statusBadge = new TextView(this);
        statusBadge.setText("● Ready to pair with your Windows PC");
        statusBadge.setTextColor(Color.parseColor("#67E8F9"));
        statusBadge.setTextSize(13);
        statusBadge.setTypeface(null, Typeface.BOLD);
        statusBadge.setPadding(dp(12), dp(8), dp(12), dp(8));
        statusBadge.setBackground(cardBg(Color.parseColor("#0C2A3B"), Color.parseColor("#0E7490"), 999));
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        badgeLp.topMargin = dp(12);
        statusBadge.setLayoutParams(badgeLp);
        headerCard.addView(statusBadge);
        root.addView(headerCard);

        // Step 1: Storage Permission Card
        LinearLayout permCard = makeCard();
        permCard.addView(makeSectionTitle("STEP 1 — PHONE STORAGE PERMISSION"));
        permStatusText = new TextView(this);
        permStatusText.setTextSize(13);
        permStatusText.setPadding(0, dp(6), 0, dp(10));
        permCard.addView(permStatusText);

        permBtn = makePrimaryButton("Allow All Files Access", Color.parseColor("#059669"));
        permBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                requestAllFilesPermission();
            }
        });
        permCard.addView(permBtn);
        root.addView(permCard);

        // Step 2: Connect to Windows PC Card
        LinearLayout pairCard = makeCard();
        pairCard.addView(makeSectionTitle("STEP 2 — CONNECT TO WINDOWS PC"));

        discoveredText = new TextView(this);
        discoveredText.setText("Searching for Sovira PC Doctor on your Wi-Fi...");
        discoveredText.setTextColor(Color.parseColor("#38BDF8"));
        discoveredText.setTextSize(12);
        discoveredText.setPadding(0, dp(6), 0, dp(10));
        pairCard.addView(discoveredText);

        TextView hostLbl = new TextView(this);
        hostLbl.setText("Windows PC IP Address (auto-filled on same Wi-Fi)");
        hostLbl.setTextColor(Color.parseColor("#CBD5E1"));
        hostLbl.setTextSize(12);
        pairCard.addView(hostLbl);

        pcHostInput = makeInput("e.g. 192.168.1.21", InputType.TYPE_CLASS_TEXT);
        pcHostInput.setText(prefs.getString("last_pc_ip", ""));
        pairCard.addView(pcHostInput);

        TextView pinLbl = new TextView(this);
        pinLbl.setText("6-Digit Pairing PIN (shown on your PC screen)");
        pinLbl.setTextColor(Color.parseColor("#CBD5E1"));
        pinLbl.setTextSize(12);
        pinLbl.setPadding(0, dp(10), 0, 0);
        pairCard.addView(pinLbl);

        pinInput = makeInput("000000", InputType.TYPE_CLASS_NUMBER);
        pinInput.setTextSize(22);
        pinInput.setGravity(Gravity.CENTER);
        pairCard.addView(pinInput);

        pasteBtn = makePrimaryButton("Paste Scanned QR Link", Color.parseColor("#1E293B"));
        LinearLayout.LayoutParams pasteLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        pasteLp.topMargin = dp(10);
        pasteBtn.setLayoutParams(pasteLp);
        pasteBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pasteQrFromClipboard();
            }
        });
        pairCard.addView(pasteBtn);

        connectBtn = makePrimaryButton("Connect & Share Phone Files to PC", Color.parseColor("#2563EB"));
        LinearLayout.LayoutParams connLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        connLp.topMargin = dp(10);
        connectBtn.setLayoutParams(connLp);
        connectBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (connectedToPc) {
                    disconnectBridge();
                } else {
                    startAndConnect();
                }
            }
        });
        pairCard.addView(connectBtn);

        logText = new TextView(this);
        logText.setText("Tip: Keep this app open while browsing files between your PC and phone.");
        logText.setTextColor(Color.parseColor("#94A3B8"));
        logText.setTextSize(12);
        logText.setPadding(0, dp(12), 0, 0);
        pairCard.addView(logText);
        root.addView(pairCard);

        // Card 3: FILES RECEIVED FROM PC (visible once connected)
        pcReceivedCard = makeCard();
        pcReceivedCard.setVisibility(View.GONE);
        pcReceivedCard.addView(makeSectionTitle("FILES SENT FROM PC → THIS PHONE"));
        TextView recSub = new TextView(this);
        recSub.setText("When you click 'Share PC Files to Phone' or 'Upload PC File Here' on Windows, files save automatically into your Phone Download folder:");
        recSub.setTextColor(Color.parseColor("#94A3B8"));
        recSub.setTextSize(12);
        recSub.setPadding(0, dp(4), 0, dp(8));
        pcReceivedCard.addView(recSub);
        pcReceivedList = new LinearLayout(this);
        pcReceivedList.setOrientation(LinearLayout.VERTICAL);
        pcReceivedCard.addView(pcReceivedList);
        root.addView(pcReceivedCard);

        // Card 4: BROWSE PC FOLDERS FROM PHONE (visible once connected)
        pcBrowseCard = makeCard();
        pcBrowseCard.setVisibility(View.GONE);
        LinearLayout browseHead = new LinearLayout(this);
        browseHead.setOrientation(LinearLayout.HORIZONTAL);
        browseHead.setGravity(Gravity.CENTER_VERTICAL);
        TextView bTitle = makeSectionTitle("BROWSE PC FOLDERS (SAVE TO PHONE)");
        LinearLayout.LayoutParams btLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        bTitle.setLayoutParams(btLp);
        browseHead.addView(bTitle);

        Button reloadPcBtn = new Button(this);
        reloadPcBtn.setText("Reload");
        reloadPcBtn.setAllCaps(false);
        reloadPcBtn.setTextColor(Color.WHITE);
        reloadPcBtn.setTextSize(12);
        reloadPcBtn.setPadding(dp(12), dp(6), dp(12), dp(6));
        reloadPcBtn.setBackground(cardBg(Color.parseColor("#1E293B"), Color.parseColor("#334155"), 10));
        reloadPcBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                loadPcFolderAsync(activePcFolder);
            }
        });
        browseHead.addView(reloadPcBtn);
        pcBrowseCard.addView(browseHead);

        // PC Folder Tabs Row
        LinearLayout tabsRow = new LinearLayout(this);
        tabsRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams tabsLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tabsLp.topMargin = dp(10);
        tabsRow.setLayoutParams(tabsLp);
        String[] folders = new String[]{"Downloads", "Desktop", "Documents", "Pictures"};
        for (final String folder : folders) {
            Button tb = new Button(this);
            tb.setText(folder);
            tb.setTag(folder);
            tb.setAllCaps(false);
            tb.setTextSize(11);
            tb.setTypeface(null, Typeface.BOLD);
            tb.setPadding(dp(4), dp(8), dp(4), dp(8));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(2), 0, dp(2), 0);
            tb.setLayoutParams(lp);
            tb.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    loadPcFolderAsync(folder);
                }
            });
            pcTabButtons.add(tb);
            tabsRow.addView(tb);
        }
        pcBrowseCard.addView(tabsRow);

        pcTransferStatus = new TextView(this);
        pcTransferStatus.setText("Tap Save on any PC file below to download straight to Phone Downloads.");
        pcTransferStatus.setTextColor(Color.parseColor("#67E8F9"));
        pcTransferStatus.setTextSize(12);
        pcTransferStatus.setPadding(0, dp(8), 0, dp(8));
        pcBrowseCard.addView(pcTransferStatus);

        pcBrowseList = new LinearLayout(this);
        pcBrowseList.setOrientation(LinearLayout.VERTICAL);
        pcBrowseCard.addView(pcBrowseList);
        root.addView(pcBrowseCard);

        renderReceivedFromPcList();
        updatePcTabStyles();
        setContentView(scroll);
    }

    private void updatePcTabStyles() {
        for (Button b : pcTabButtons) {
            boolean active = activePcFolder.equals(b.getTag());
            b.setTextColor(active ? Color.WHITE : Color.parseColor("#94A3B8"));
            b.setBackground(cardBg(
                    Color.parseColor(active ? "#2563EB" : "#020617"),
                    Color.parseColor(active ? "#2563EB" : "#1E293B"),
                    10
            ));
        }
    }

    private void renderReceivedFromPcList() {
        if (pcReceivedList == null) return;
        pcReceivedList.removeAllViews();
        if (receivedFromPcItems.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No files pushed from PC yet. Click 'Share PC Files to Phone' on Windows and they will save here automatically!");
            empty.setTextColor(Color.parseColor("#64748B"));
            empty.setTextSize(12);
            pcReceivedList.addView(empty);
            return;
        }
        for (String item : receivedFromPcItems) {
            TextView row = new TextView(this);
            row.setText("✓ " + item);
            row.setTextColor(Color.parseColor("#34D399"));
            row.setTextSize(13);
            row.setTypeface(null, Typeface.BOLD);
            row.setPadding(dp(12), dp(10), dp(12), dp(10));
            row.setBackground(cardBg(Color.parseColor("#020617"), Color.parseColor("#065F46"), 12));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(6);
            row.setLayoutParams(lp);
            pcReceivedList.addView(row);
        }
    }

    private void loadPcFolderAsync(final String folder) {
        if (!connectedToPc || connectedPcUrl.isEmpty() || connectedPin.isEmpty()) return;
        activePcFolder = folder;
        updatePcTabStyles();
        pcTransferStatus.setText("Loading PC " + folder + " folder...");

        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String urlStr = connectedPcUrl + "/api/pc-browse?pin=" +
                            URLEncoder.encode(connectedPin, "UTF-8") +
                            "&folder=" + URLEncoder.encode(folder, "UTF-8") +
                            "&_t=" + System.currentTimeMillis();
                    HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(10000);
                    int code = conn.getResponseCode();
                    if (code != 200) throw new Exception("HTTP " + code);

                    BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                    br.close();
                    conn.disconnect();

                    JSONObject data = new JSONObject(sb.toString());
                    final JSONArray files = data.optJSONArray("files");

                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            renderPcBrowseList(folder, files);
                        }
                    });
                } catch (final Exception e) {
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            pcTransferStatus.setText("Could not load PC " + folder + ": " + e.getMessage());
                        }
                    });
                }
            }
        });
        t.start();
    }

    private void renderPcBrowseList(final String folder, JSONArray files) {
        pcBrowseList.removeAllViews();
        if (files == null || files.length() == 0) {
            pcTransferStatus.setText("PC " + folder + " folder has no files.");
            return;
        }
        pcTransferStatus.setText("Showing " + files.length() + " files from PC " + folder + " — tap Save to copy to Phone Download.");
        int max = Math.min(files.length(), 40);
        for (int i = 0; i < max; i++) {
            JSONObject f = files.optJSONObject(i);
            if (f == null) continue;
            final String fileName = f.optString("name", "file");
            final double sizeMb = f.optDouble("sizeMb", 0);

            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(12), dp(10), dp(12), dp(10));
            row.setBackground(cardBg(Color.parseColor("#020617"), Color.parseColor("#1E293B"), 12));
            LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            rlp.topMargin = dp(6);
            row.setLayoutParams(rlp);

            LinearLayout meta = new LinearLayout(this);
            meta.setOrientation(LinearLayout.VERTICAL);
            LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            mlp.rightMargin = dp(8);
            meta.setLayoutParams(mlp);

            TextView nameTv = new TextView(this);
            nameTv.setText(fileName);
            nameTv.setTextColor(Color.WHITE);
            nameTv.setTextSize(13);
            nameTv.setTypeface(null, Typeface.BOLD);
            nameTv.setSingleLine(true);
            nameTv.setEllipsize(TextUtils.TruncateAt.END);
            meta.addView(nameTv);

            TextView subTv = new TextView(this);
            subTv.setText(sizeMb + " MB • PC " + folder);
            subTv.setTextColor(Color.parseColor("#64748B"));
            subTv.setTextSize(11);
            meta.addView(subTv);

            final Button saveBtn = new Button(this);
            saveBtn.setText("Save");
            saveBtn.setAllCaps(false);
            saveBtn.setTextColor(Color.parseColor("#052E16"));
            saveBtn.setTextSize(12);
            saveBtn.setTypeface(null, Typeface.BOLD);
            saveBtn.setPadding(dp(14), dp(8), dp(14), dp(8));
            saveBtn.setBackground(cardBg(Color.parseColor("#10B981"), 0, 10));
            saveBtn.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    downloadPcFileToPhoneAsync(folder, fileName, saveBtn);
                }
            });

            row.addView(meta);
            row.addView(saveBtn);
            pcBrowseList.addView(row);
        }
    }

    private void downloadPcFileToPhoneAsync(final String folder, final String fileName, final Button btn) {
        btn.setEnabled(false);
        btn.setText("Saving...");
        pcTransferStatus.setText("Downloading " + fileName + " from PC...");

        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String urlStr = connectedPcUrl + "/api/pc-browse-download?pin=" +
                            URLEncoder.encode(connectedPin, "UTF-8") +
                            "&folder=" + URLEncoder.encode(folder, "UTF-8") +
                            "&name=" + URLEncoder.encode(fileName, "UTF-8") +
                            "&_t=" + System.currentTimeMillis();
                    HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(120000);
                    int code = conn.getResponseCode();
                    if (code != 200) throw new Exception("HTTP " + code);

                    File dlDir = new File(PhoneFileServer.getStorageRoot(), "Download");
                    if (!dlDir.exists()) dlDir.mkdirs();
                    final File target = new File(dlDir, fileName);

                    InputStream is = conn.getInputStream();
                    FileOutputStream fos = new FileOutputStream(target);
                    byte[] buf = new byte[65536];
                    int n;
                    try {
                        while ((n = is.read(buf)) != -1) {
                            fos.write(buf, 0, n);
                        }
                        fos.flush();
                    } finally {
                        fos.close();
                        is.close();
                        conn.disconnect();
                    }

                    try {
                        MediaScannerConnection.scanFile(MainActivity.this, new String[]{target.getAbsolutePath()}, null, null);
                    } catch (Exception ignored) {
                    }

                    final long sz = target.length();
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            btn.setText("Saved ✓");
                            pcTransferStatus.setText("✓ Saved '" + fileName + "' to Phone Download folder!");
                            double mb = Math.round((sz / (1024.0 * 1024.0)) * 100.0) / 100.0;
                            receivedFromPcItems.add(0, fileName + " (" + mb + " MB) • Saved to Phone Download");
                            renderReceivedFromPcList();
                        }
                    });
                } catch (final Exception e) {
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            btn.setEnabled(true);
                            btn.setText("Save");
                            pcTransferStatus.setText("Download failed: " + e.getMessage());
                        }
                    });
                }
            }
        });
        t.start();
    }

    private LinearLayout makeCard() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(cardBg(Color.parseColor("#0F172A"), Color.parseColor("#1E293B"), 18));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(14);
        card.setLayoutParams(lp);
        return card;
    }

    private TextView makeSectionTitle(String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(Color.parseColor("#94A3B8"));
        tv.setTextSize(11);
        tv.setTypeface(null, Typeface.BOLD);
        return tv;
    }

    private EditText makeInput(String hint, int inputType) {
        EditText et = new EditText(this);
        et.setHint(hint);
        et.setHintTextColor(Color.parseColor("#475569"));
        et.setTextColor(Color.parseColor("#F8FAFC"));
        et.setInputType(inputType);
        et.setPadding(dp(14), dp(12), dp(14), dp(12));
        et.setBackground(cardBg(Color.parseColor("#020617"), Color.parseColor("#334155"), 12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(6);
        et.setLayoutParams(lp);
        return et;
    }

    private Button makePrimaryButton(String text, int bgColor) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(15);
        b.setTypeface(null, Typeface.BOLD);
        b.setPadding(dp(14), dp(14), dp(14), dp(14));
        b.setBackground(cardBg(bgColor, 0, 14));
        return b;
    }

    private boolean hasFullStoragePermission() {
        if (Build.VERSION.SDK_INT >= 30) {
            return Environment.isExternalStorageManager();
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    private void refreshPermissionUi() {
        if (hasFullStoragePermission()) {
            permStatusText.setText("✓ Full Phone Storage Access Granted — PC can browse Downloads, Camera, Documents, Pictures, WhatsApp & more.");
            permStatusText.setTextColor(Color.parseColor("#34D399"));
            permBtn.setVisibility(View.GONE);
        } else {
            permStatusText.setText("Tap below to allow Sovira Phone Link to share your phone folders with your Windows PC.");
            permStatusText.setTextColor(Color.parseColor("#FBBF24"));
            permBtn.setVisibility(View.VISIBLE);
        }
    }

    private void requestAllFilesPermission() {
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION);
                intent.setData(Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            } catch (Exception e) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
                startActivity(intent);
            }
        } else {
            requestPermissions(new String[]{
                    Manifest.permission.READ_EXTERNAL_STORAGE,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE
            }, REQ_STORAGE);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        refreshPermissionUi();
    }

    private void pasteQrFromClipboard() {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null || !cm.hasPrimaryClip()) {
                logText.setText("Clipboard is empty. Scan the QR code on PC and tap Copy first.");
                return;
            }
            ClipData clip = cm.getPrimaryClip();
            if (clip == null || clip.getItemCount() == 0) return;
            CharSequence txt = clip.getItemAt(0).coerceToText(this);
            if (txt == null) return;
            String s = txt.toString().trim();
            if (s.startsWith("http://") || s.startsWith("https://")) {
                Uri u = Uri.parse(s);
                if (u.getHost() != null) pcHostInput.setText(u.getHost());
                if (u.getPort() > 0) pcPort = u.getPort();
                String pin = u.getQueryParameter("pin");
                if (pin != null && !pin.isEmpty()) pinInput.setText(pin);
                logText.setText("QR link pasted! Connecting to PC...");
                if (hasFullStoragePermission() && pin != null && pin.length() == 6) {
                    startAndConnect();
                }
            } else {
                logText.setText("Copied text did not look like a Sovira QR link: " + s);
            }
        } catch (Exception e) {
            logText.setText("Could not read clipboard: " + e.getMessage());
        }
    }

    private void startLanDiscovery() {
        discoveryRunning = true;
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    discoverySocket = new DatagramSocket(DISCOVERY_PORT);
                    discoverySocket.setBroadcast(true);
                    byte[] buf = new byte[1024];
                    while (discoveryRunning && !discoverySocket.isClosed()) {
                        DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                        discoverySocket.receive(pkt);
                        String raw = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                        try {
                            JSONObject obj = new JSONObject(raw);
                            if ("sovira-pc-doctor".equals(obj.optString("app"))) {
                                final String host = obj.optString("host", "Windows PC");
                                final String ip = obj.optString("ip", pkt.getAddress().getHostAddress());
                                final int port = obj.optInt("port", 47890);
                                mainHandler.post(new Runnable() {
                                    @Override
                                    public void run() {
                                        pcPort = port;
                                        discoveredText.setText("✓ Found PC on Wi-Fi: " + host + " (" + ip + ")");
                                        discoveredText.setTextColor(Color.parseColor("#34D399"));
                                        if (pcHostInput.getText().toString().trim().isEmpty()) {
                                            pcHostInput.setText(ip);
                                        }
                                    }
                                });
                            }
                        } catch (Exception ignored) {
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        }, "SoviraLanDiscovery");
        t.setDaemon(true);
        t.start();
    }

    private void stopLanDiscovery() {
        discoveryRunning = false;
        if (discoverySocket != null) {
            try {
                discoverySocket.close();
            } catch (Exception ignored) {
            }
            discoverySocket = null;
        }
    }

    private void startAndConnect() {
        if (!hasFullStoragePermission()) {
            logText.setText("Please tap 'Allow All Files Access' in Step 1 first.");
            requestAllFilesPermission();
            return;
        }

        String rawHost = pcHostInput.getText().toString().trim();
        String pin = pinInput.getText().toString().trim();

        if (rawHost.startsWith("http://") || rawHost.startsWith("https://")) {
            Uri u = Uri.parse(rawHost);
            if (u.getHost() != null) rawHost = u.getHost();
            if (u.getPort() > 0) pcPort = u.getPort();
            String qPin = u.getQueryParameter("pin");
            if (pin.isEmpty() && qPin != null) {
                pin = qPin;
                pinInput.setText(pin);
            }
        } else if (rawHost.contains(":")) {
            String[] parts = rawHost.split(":");
            rawHost = parts[0];
            try {
                pcPort = Integer.parseInt(parts[1]);
            } catch (NumberFormatException ignored) {
            }
        }

        if (rawHost.isEmpty()) {
            logText.setText("Enter your Windows PC IP address (e.g. 192.168.1.21) or tap Paste Scanned QR Link.");
            return;
        }
        if (pin.length() != 6) {
            logText.setText("Enter the exact 6-digit PIN shown on Sovira PC Doctor.");
            return;
        }

        prefs.edit().putString("last_pc_ip", rawHost).apply();

        try {
            fileServer.start(pin);
        } catch (Exception e) {
            logText.setText("Could not start local phone file server: " + e.getMessage());
            return;
        }

        connectedPcUrl = "http://" + rawHost + ":" + pcPort;
        connectedPin = pin;
        connectBtn.setEnabled(false);
        connectBtn.setText("Connecting to PC...");
        registerWithPcAsync(connectedPcUrl, pin, false);
    }

    private void registerWithPcAsync(final String pcBaseUrl, final String pin, final boolean silent) {
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    URL url = new URL(pcBaseUrl + "/api/phone-bridge/register");
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(6000);
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json");

                    JSONObject info = PhoneFileServer.buildDeviceInfo();
                    info.put("pin", pin);
                    info.put("phoneIp", PhoneFileServer.getLocalWifiIp());
                    info.put("phonePort", fileServer.getPort());

                    byte[] body = info.toString().getBytes(StandardCharsets.UTF_8);
                    OutputStream os = conn.getOutputStream();
                    os.write(body);
                    os.flush();
                    os.close();

                    final int code = conn.getResponseCode();
                    String errMsg = "";
                    if (code != 200) {
                        try {
                            BufferedReader br = new BufferedReader(new InputStreamReader(conn.getErrorStream(), StandardCharsets.UTF_8));
                            StringBuilder sb = new StringBuilder();
                            String line;
                            while ((line = br.readLine()) != null) sb.append(line);
                            errMsg = sb.toString();
                        } catch (Exception ignored) {
                        }
                    }
                    conn.disconnect();

                    final String finalErr = errMsg;
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            connectBtn.setEnabled(true);
                            if (code == 200) {
                                connectedToPc = true;
                                getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                                connectBtn.setText("Disconnect Phone From PC");
                                connectBtn.setBackground(cardBg(Color.parseColor("#DC2626"), 0, 14));
                                pcReceivedCard.setVisibility(View.VISIBLE);
                                pcBrowseCard.setVisibility(View.VISIBLE);
                                if (!silent) {
                                    statusBadge.setText("● Connected — Two-way Phone ↔ PC File Manager Live!");
                                    statusBadge.setTextColor(Color.parseColor("#34D399"));
                                    statusBadge.setBackground(cardBg(Color.parseColor("#064E3B"), Color.parseColor("#10B981"), 999));
                                    logText.setText("Connected! Your PC can browse all phone folders, AND you can browse PC folders or receive PC files right below.");
                                    loadPcFolderAsync(activePcFolder);
                                    mainHandler.removeCallbacks(heartbeatRunnable);
                                    mainHandler.postDelayed(heartbeatRunnable, 8000);
                                }
                            } else if (!silent) {
                                fileServer.stop();
                                connectBtn.setText("Connect & Share Phone Files to PC");
                                logText.setText("Pairing failed (HTTP " + code + "). Check that the 6-digit PIN matches your PC screen. " + finalErr);
                            }
                        }
                    });
                } catch (final Exception e) {
                    if (!silent) {
                        mainHandler.post(new Runnable() {
                            @Override
                            public void run() {
                                fileServer.stop();
                                connectBtn.setEnabled(true);
                                connectBtn.setText("Connect & Share Phone Files to PC");
                                logText.setText("Could not reach PC at " + pcBaseUrl + ". Ensure both devices are on the same Wi-Fi (or PC Mobile Hotspot) and Allow Firewall is enabled.");
                            }
                        });
                    }
                }
            }
        });
        t.start();
    }

    private void disconnectBridge() {
        connectedToPc = false;
        mainHandler.removeCallbacks(heartbeatRunnable);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (fileServer != null) fileServer.stop();
        if (pcReceivedCard != null) pcReceivedCard.setVisibility(View.GONE);
        if (pcBrowseCard != null) pcBrowseCard.setVisibility(View.GONE);
        if (connectBtn != null) {
            connectBtn.setText("Connect & Share Phone Files to PC");
            connectBtn.setBackground(cardBg(Color.parseColor("#2563EB"), 0, 14));
        }
        if (statusBadge != null) {
            statusBadge.setText("● Disconnected from PC");
            statusBadge.setTextColor(Color.parseColor("#94A3B8"));
            statusBadge.setBackground(cardBg(Color.parseColor("#1E293B"), Color.parseColor("#334155"), 999));
        }
    }
}
