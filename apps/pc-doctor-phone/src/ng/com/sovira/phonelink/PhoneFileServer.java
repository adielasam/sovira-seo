package ng.com.sovira.phonelink;

import android.content.Context;
import android.media.MediaScannerConnection;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class PhoneFileServer {

    public interface Listener {
        void onLog(String message);
        void onActivityCount(int count);
        void onFileReceivedFromPc(String fileName, String savedPath, long sizeBytes);
    }

    private final Context appContext;
    private ServerSocket serverSocket;
    private ExecutorService pool;
    private volatile boolean running = false;
    private volatile String activePin = "";
    private int port = 47895;
    private final AtomicInteger requestCount = new AtomicInteger(0);
    private final Listener listener;

    public PhoneFileServer(Context context, Listener listener) {
        this.appContext = context.getApplicationContext();
        this.listener = listener;
    }

    public int start(String pin) throws IOException {
        stop();
        this.activePin = pin == null ? "" : pin.trim();
        this.pool = Executors.newCachedThreadPool();

        IOException lastErr = null;
        for (int candidate = 47895; candidate <= 47898; candidate++) {
            try {
                serverSocket = new ServerSocket(candidate);
                port = candidate;
                lastErr = null;
                break;
            } catch (IOException e) {
                lastErr = e;
            }
        }
        if (serverSocket == null) {
            if (lastErr != null) throw lastErr;
            serverSocket = new ServerSocket(0);
            port = serverSocket.getLocalPort();
        }

        running = true;
        Thread acceptThread = new Thread(new Runnable() {
            @Override
            public void run() {
                while (running && serverSocket != null && !serverSocket.isClosed()) {
                    try {
                        final Socket client = serverSocket.accept();
                        pool.execute(new Runnable() {
                            @Override
                            public void run() {
                                handleClient(client);
                            }
                        });
                    } catch (IOException ignored) {
                        if (!running) break;
                    }
                }
            }
        }, "SoviraPhoneServerAccept");
        acceptThread.setDaemon(true);
        acceptThread.start();
        return port;
    }

    public void stop() {
        running = false;
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {
            }
            serverSocket = null;
        }
        if (pool != null) {
            pool.shutdownNow();
            pool = null;
        }
    }

    public boolean isRunning() {
        return running;
    }

    public int getPort() {
        return port;
    }

    public static File getStorageRoot() {
        return Environment.getExternalStorageDirectory();
    }

    public static String getDeviceLabel() {
        String m = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
        String model = Build.MODEL == null ? "Android" : Build.MODEL.trim();
        if (!m.isEmpty() && !model.toLowerCase(Locale.US).startsWith(m.toLowerCase(Locale.US))) {
            String cap = m.substring(0, 1).toUpperCase(Locale.US) + m.substring(1);
            return cap + " " + model;
        }
        return model;
    }

    public static String getLocalWifiIp() {
        String fallback = "127.0.0.1";
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface iface = ifaces.nextElement();
                if (!iface.isUp() || iface.isLoopback()) continue;
                String name = iface.getName().toLowerCase(Locale.US);
                if (name.contains("tun") || name.contains("rmnet") || name.contains("dummy")) continue;
                Enumeration<InetAddress> addrs = iface.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        String ip = addr.getHostAddress();
                        if (ip != null && (name.startsWith("wlan") || name.startsWith("ap") || ip.startsWith("192.168."))) {
                            return ip;
                        }
                        if (ip != null) fallback = ip;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    public static JSONObject buildDeviceInfo() {
        JSONObject info = new JSONObject();
        try {
            File root = getStorageRoot();
            StatFs stat = new StatFs(root.getAbsolutePath());
            long totalBytes = stat.getTotalBytes();
            long freeBytes = stat.getAvailableBytes();
            double totalGb = Math.round((totalBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;
            double freeGb = Math.round((freeBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;

            info.put("ok", true);
            info.put("deviceName", getDeviceLabel());
            info.put("androidVersion", Build.VERSION.RELEASE);
            info.put("totalGb", totalGb);
            info.put("freeGb", freeGb);
            info.put("rootPath", root.getAbsolutePath());

            JSONObject shortcuts = new JSONObject();
            shortcuts.put("All Storage", "");
            shortcuts.put("Downloads", firstExistingRelative(root, "Download", "Downloads"));
            shortcuts.put("Camera", firstExistingRelative(root, "DCIM/Camera", "DCIM"));
            shortcuts.put("Pictures", firstExistingRelative(root, "Pictures", "DCIM"));
            shortcuts.put("Documents", firstExistingRelative(root, "Documents"));
            shortcuts.put("WhatsApp", firstExistingRelative(
                    root,
                    "Android/media/com.whatsapp/WhatsApp/Media",
                    "WhatsApp/Media",
                    "Android/media/com.whatsapp.w4b/WhatsApp Business/Media"
            ));
            shortcuts.put("Videos", firstExistingRelative(root, "Movies", "DCIM/Camera"));
            shortcuts.put("Music", firstExistingRelative(root, "Music", "Audio"));
            info.put("shortcuts", shortcuts);
        } catch (Exception ignored) {
        }
        return info;
    }

    private static String firstExistingRelative(File root, String... candidates) {
        for (String c : candidates) {
            File f = new File(root, c);
            if (f.exists() && f.isDirectory()) return c;
        }
        return candidates.length > 0 ? candidates[0] : "";
    }

    private File resolveSafePath(String relPath) throws IOException {
        File root = getStorageRoot().getCanonicalFile();
        String clean = relPath == null ? "" : relPath.trim();
        while (clean.startsWith("/")) clean = clean.substring(1);
        File target = clean.isEmpty() ? root : new File(root, clean).getCanonicalFile();
        String rootPath = root.getPath();
        String targetPath = target.getPath();
        if (!targetPath.equals(rootPath) && !targetPath.startsWith(rootPath + File.separator)) {
            throw new SecurityException("Path outside phone storage");
        }
        return target;
    }

    private String toRelativePath(File root, File target) {
        String rp = root.getPath();
        String tp = target.getPath();
        if (tp.equals(rp)) return "";
        if (tp.startsWith(rp + File.separator)) {
            return tp.substring(rp.length() + 1).replace(File.separatorChar, '/');
        }
        return target.getName();
    }

    private void handleClient(Socket socket) {
        try {
            socket.setSoTimeout(180000);
            BufferedInputStream in = new BufferedInputStream(socket.getInputStream(), 16384);
            OutputStream out = new BufferedOutputStream(socket.getOutputStream(), 65536);

            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) return;

            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0].toUpperCase(Locale.US);
            String rawTarget = parts[1];

            Map<String, String> headers = new HashMap<>();
            String hLine;
            while ((hLine = readLine(in)) != null && !hLine.isEmpty()) {
                int idx = hLine.indexOf(':');
                if (idx > 0) {
                    headers.put(hLine.substring(0, idx).trim().toLowerCase(Locale.US),
                            hLine.substring(idx + 1).trim());
                }
            }

            String pathOnly = rawTarget;
            Map<String, String> query = new HashMap<>();
            int qIdx = rawTarget.indexOf('?');
            if (qIdx >= 0) {
                pathOnly = rawTarget.substring(0, qIdx);
                parseQuery(rawTarget.substring(qIdx + 1), query);
            }

            String pin = query.get("pin");
            if (pin == null || !pin.equals(activePin)) {
                sendJson(out, 403, "{\"error\":\"Invalid pairing PIN\"}");
                return;
            }

            int count = requestCount.incrementAndGet();
            if (listener != null) listener.onActivityCount(count);

            if ("GET".equals(method) && "/api/ping".equals(pathOnly)) {
                sendJson(out, 200, "{\"ok\":true}");
                return;
            }

            if ("GET".equals(method) && "/api/info".equals(pathOnly)) {
                sendJson(out, 200, buildDeviceInfo().toString());
                return;
            }

            if ("GET".equals(method) && "/api/list".equals(pathOnly)) {
                String rel = query.get("path");
                handleList(out, rel == null ? "" : rel);
                return;
            }

            if ("GET".equals(method) && "/api/search".equals(pathOnly)) {
                String q = query.get("q");
                String rel = query.get("path");
                handleSearch(out, rel == null ? "" : rel, q == null ? "" : q);
                return;
            }

            if ("GET".equals(method) && "/api/download".equals(pathOnly)) {
                String rel = query.get("path");
                handleDownload(out, rel == null ? "" : rel);
                return;
            }

            if ("POST".equals(method) && "/api/upload".equals(pathOnly)) {
                String dir = query.get("dir");
                String name = query.get("name");
                long contentLength = 0;
                try {
                    String cl = headers.get("content-length");
                    if (cl != null) contentLength = Long.parseLong(cl);
                } catch (NumberFormatException ignored) {
                }
                handleUpload(in, out, dir == null ? "Download" : dir, name == null ? "file.bin" : name, contentLength);
                return;
            }

            sendJson(out, 404, "{\"error\":\"Not found\"}");
        } catch (Exception e) {
            if (listener != null) listener.onLog("Request error: " + e.getMessage());
        } finally {
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }
    }

    private void handleList(OutputStream out, String relPath) throws Exception {
        File root = getStorageRoot().getCanonicalFile();
        File dir = resolveSafePath(relPath);
        JSONObject resp = new JSONObject();
        resp.put("ok", true);
        resp.put("path", toRelativePath(root, dir));
        resp.put("exists", dir.exists() && dir.isDirectory());

        JSONArray items = new JSONArray();
        if (dir.exists() && dir.isDirectory()) {
            File[] children = dir.listFiles();
            if (children != null) {
                Arrays.sort(children, new Comparator<File>() {
                    @Override
                    public int compare(File a, File b) {
                        if (a.isDirectory() != b.isDirectory()) {
                            return a.isDirectory() ? -1 : 1;
                        }
                        if (a.isDirectory()) {
                            return a.getName().compareToIgnoreCase(b.getName());
                        }
                        return Long.compare(b.lastModified(), a.lastModified());
                    }
                });

                int limit = Math.min(children.length, 400);
                for (int i = 0; i < limit; i++) {
                    File f = children[i];
                    String name = f.getName();
                    if (name.startsWith(".")) continue;
                    JSONObject item = new JSONObject();
                    item.put("name", name);
                    item.put("isDir", f.isDirectory());
                    item.put("relativePath", toRelativePath(root, f));
                    item.put("modifiedAt", f.lastModified());
                    if (f.isDirectory()) {
                        String[] sub = f.list();
                        item.put("childCount", sub == null ? 0 : sub.length);
                        item.put("sizeBytes", 0);
                        item.put("sizeMb", 0);
                    } else {
                        long sz = f.length();
                        item.put("sizeBytes", sz);
                        item.put("sizeMb", Math.round((sz / (1024.0 * 1024.0)) * 100.0) / 100.0);
                    }
                    items.put(item);
                }
            }
        }
        resp.put("items", items);
        sendJson(out, 200, resp.toString());
    }

    private void handleSearch(OutputStream out, String relPath, String queryText) throws Exception {
        File root = getStorageRoot().getCanonicalFile();
        File startDir = resolveSafePath(relPath);
        String needle = queryText.trim().toLowerCase(Locale.US);
        List<File> matches = new ArrayList<>();
        if (!needle.isEmpty() && startDir.exists() && startDir.isDirectory()) {
            walkSearch(startDir, needle, matches, 0, 120);
        }

        Collections.sort(matches, new Comparator<File>() {
            @Override
            public int compare(File a, File b) {
                return Long.compare(b.lastModified(), a.lastModified());
            }
        });

        JSONArray items = new JSONArray();
        for (File f : matches) {
            JSONObject item = new JSONObject();
            item.put("name", f.getName());
            item.put("isDir", f.isDirectory());
            item.put("relativePath", toRelativePath(root, f));
            item.put("modifiedAt", f.lastModified());
            long sz = f.isDirectory() ? 0 : f.length();
            item.put("sizeBytes", sz);
            item.put("sizeMb", Math.round((sz / (1024.0 * 1024.0)) * 100.0) / 100.0);
            items.put(item);
        }

        JSONObject resp = new JSONObject();
        resp.put("ok", true);
        resp.put("query", queryText);
        resp.put("items", items);
        sendJson(out, 200, resp.toString());
    }

    private void walkSearch(File dir, String needle, List<File> out, int depth, int maxResults) {
        if (depth > 5 || out.size() >= maxResults) return;
        File[] list = dir.listFiles();
        if (list == null) return;
        for (File f : list) {
            if (out.size() >= maxResults) return;
            String name = f.getName();
            if (name.startsWith(".")) continue;
            if (name.toLowerCase(Locale.US).contains(needle)) {
                out.add(f);
            }
            if (f.isDirectory()) {
                // Skip Android/data & Android/obb restricted caches during global search
                if (depth == 1 && "Android".equals(dir.getName()) && ("data".equals(name) || "obb".equals(name))) {
                    continue;
                }
                walkSearch(f, needle, out, depth + 1, maxResults);
            }
        }
    }

    private void handleDownload(OutputStream out, String relPath) throws Exception {
        File file = resolveSafePath(relPath);
        if (!file.exists() || !file.isFile()) {
            sendJson(out, 404, "{\"error\":\"File not found on phone\"}");
            return;
        }
        if (listener != null) listener.onLog("Sending to PC: " + file.getName());

        long length = file.length();
        String encoded = URLEncoder.encode(file.getName(), "UTF-8").replace("+", "%20");
        String header = "HTTP/1.1 200 OK\r\n" +
                "Content-Type: application/octet-stream\r\n" +
                "Content-Length: " + length + "\r\n" +
                "Content-Disposition: attachment; filename=\"" + encoded + "\"\r\n" +
                "Cache-Control: no-store\r\n" +
                "Connection: close\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));

        byte[] buf = new byte[65536];
        FileInputStream fis = new FileInputStream(file);
        try {
            int n;
            while ((n = fis.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            out.flush();
        } finally {
            fis.close();
        }
    }

    private void handleUpload(InputStream in, OutputStream out, String dirRel, String rawName, long contentLength) throws Exception {
        File dir = resolveSafePath(dirRel);
        if (!dir.exists()) dir.mkdirs();
        String safeName = new File(rawName).getName();
        if (safeName.isEmpty()) safeName = "file-" + System.currentTimeMillis() + ".bin";
        File target = new File(dir, safeName);

        FileOutputStream fos = new FileOutputStream(target);
        long remaining = contentLength;
        byte[] buf = new byte[65536];
        try {
            while (remaining > 0) {
                int toRead = (int) Math.min(buf.length, remaining);
                int n = in.read(buf, 0, toRead);
                if (n == -1) break;
                fos.write(buf, 0, n);
                remaining -= n;
            }
            fos.flush();
        } finally {
            fos.close();
        }

        try {
            MediaScannerConnection.scanFile(appContext, new String[]{target.getAbsolutePath()}, null, null);
        } catch (Exception ignored) {
        }

        if (listener != null) {
            listener.onLog("✓ Received from PC: " + safeName + " (saved to " + dirRel + ")");
            listener.onFileReceivedFromPc(safeName, target.getAbsolutePath(), target.length());
        }
        JSONObject resp = new JSONObject();
        resp.put("ok", true);
        resp.put("name", safeName);
        resp.put("savedPath", target.getAbsolutePath());
        resp.put("sizeBytes", target.length());
        sendJson(out, 200, resp.toString());
    }

    private void sendJson(OutputStream out, int status, String json) throws IOException {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        String reason = status == 200 ? "OK" : (status == 403 ? "Forbidden" : "Not Found");
        String headers = "HTTP/1.1 " + status + " " + reason + "\r\n" +
                "Content-Type: application/json; charset=utf-8\r\n" +
                "Content-Length: " + body.length + "\r\n" +
                "Cache-Control: no-store, no-cache\r\n" +
                "Connection: close\r\n\r\n";
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    private static String readLine(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder();
        int prev = -1;
        int ch;
        while ((ch = in.read()) != -1) {
            if (ch == '\n') {
                if (prev == '\r' && sb.length() > 0) sb.setLength(sb.length() - 1);
                return sb.toString();
            }
            sb.append((char) ch);
            prev = ch;
            if (sb.length() > 8192) break;
        }
        return sb.length() == 0 ? null : sb.toString();
    }

    private static void parseQuery(String qs, Map<String, String> out) {
        if (qs == null || qs.isEmpty()) return;
        for (String pair : qs.split("&")) {
            int eq = pair.indexOf('=');
            try {
                if (eq > 0) {
                    String k = URLDecoder.decode(pair.substring(0, eq), "UTF-8");
                    String v = URLDecoder.decode(pair.substring(eq + 1), "UTF-8");
                    out.put(k, v);
                }
            } catch (Exception ignored) {
            }
        }
    }
}
