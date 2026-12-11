package ng.com.sovira.phonelink;

import android.Manifest;
import android.app.Activity;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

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

    private volatile boolean discoveryRunning = false;
    private DatagramSocket discoverySocket;
    private volatile boolean connectedToPc = false;
    private String connectedPcUrl = "";
    private String connectedPin = "";
    private int pcPort = 47890;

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

        fileServer = new PhoneFileServer(new PhoneFileServer.Listener() {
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
                            statusBadge.setText("● Connected • PC browsing phone (" + count + " requests)");
                        }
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
        root.setPadding(dp(16), dp(28), dp(16), dp(28));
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
        sub.setText("Browse ALL your phone folders directly from Sovira PC Doctor on Windows — 100% offline Wi-Fi, no USB cable needed.");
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
        logText.setText("Tip: Keep this screen open while browsing your phone folders from Windows.");
        logText.setTextColor(Color.parseColor("#94A3B8"));
        logText.setTextSize(12);
        logText.setPadding(0, dp(12), 0, 0);
        pairCard.addView(logText);

        root.addView(pairCard);
        setContentView(scroll);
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
            permStatusText.setText("Tap below to allow Sovira Phone Link to show your phone's folders on your Windows PC.");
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
                                if (!silent) {
                                    statusBadge.setText("● Connected — All phone folders live on Windows PC!");
                                    statusBadge.setTextColor(Color.parseColor("#34D399"));
                                    statusBadge.setBackground(cardBg(Color.parseColor("#064E3B"), Color.parseColor("#10B981"), 999));
                                    logText.setText("Look at your Windows PC now! Every folder on your phone (Downloads, Camera, Documents, Pictures, WhatsApp) is open in Sovira PC Doctor.");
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
