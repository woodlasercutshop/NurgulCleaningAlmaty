package kz.nurgul.cleaning;

import android.app.*;
import android.content.*;
import android.content.pm.ApplicationInfo;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** Общие данные и помощники. */
public class App extends Application {
  static final String LINK = "link";
  static final int LINK_ID = 8003;
  static volatile boolean visible = false;

  @Override public void onCreate() {
    super.onCreate();
    NotificationChannel l = new NotificationChannel(LINK, t(this, "Связь с сервером", "Сервермен байланыс"), NotificationManager.IMPORTANCE_MIN);
    l.setShowBadge(false); getSystemService(NotificationManager.class).createNotificationChannel(l);
  }
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("link", MODE_PRIVATE); }
  static boolean debug(Context c) { return (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0; }
  /** Адрес приложения. Учебная сборка может взять другой адрес. */
  static String site(Context c) {
    String s = "https://admin-home-pc.tail1934ef.ts.net:8443/NurgulCleaningAlmaty/";
    return debug(c) ? c.getSharedPreferences("debug", MODE_PRIVATE).getString("site", s) : s;
  }
  static String origin(Context c) { String s = site(c); return s.substring(0, s.indexOf('/', 8)); }
  static String bell(Context c) { return prefs(c).getString("bell", ""); }
  static String lang(Context c) { return "kk".equals(prefs(c).getString("lang", Locale.getDefault().getLanguage())) ? "kk" : "ru"; }
  static String t(Context c, String ru, String kk) { return "kk".equals(lang(c)) ? kk : ru; }

  static HttpURLConnection http(Context c, JSONObject body, int read) throws IOException {
    byte[] b = body.toString().getBytes(StandardCharsets.UTF_8);
    HttpURLConnection h = (HttpURLConnection) new URL(prefs(c).getString("url", origin(c) + "/api/nurgul")).openConnection();
    h.setConnectTimeout(15000); h.setReadTimeout(read); h.setUseCaches(false); h.setInstanceFollowRedirects(false); h.setRequestMethod("POST"); h.setDoOutput(true); h.setFixedLengthStreamingMode(b.length); h.setRequestProperty("Content-Type", "application/json");
    try (OutputStream o = h.getOutputStream()) { o.write(b); } catch (IOException e) { h.disconnect(); throw e; }
    return h;
  }
  static JSONObject read(HttpURLConnection h) throws IOException, JSONException {
    if (h.getResponseCode() != 200) throw new IOException("http " + h.getResponseCode());
    ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
    try (InputStream i = h.getInputStream()) { while ((n = i.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 1 << 20) throw new IOException("size"); } }
    return new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8));
  }
  static JSONObject ask(String a, JSONObject p) throws JSONException { return new JSONObject().put("a", a).put("p", p); }
}
