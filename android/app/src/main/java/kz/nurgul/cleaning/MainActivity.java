package kz.nurgul.cleaning;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import java.io.*;
import java.util.*;
import java.util.function.Consumer;
import org.json.*;

/** Показывает приложение и связывает его с функциями телефона. */
public class MainActivity extends Activity {
  static final String APK = "https://woodlasercutshop.github.io/NurgulCleaningAlmaty/NurgulCleaningAlmaty.apk";
  private WebView web;
  private FrameLayout root;
  private View full;
  private WebChromeClient.CustomViewCallback fullDone;
  private ValueCallback<Uri[]> files;
  private Uri shot;
  private final Map<Integer, Consumer<Boolean>> asks = new HashMap<>();
  private int code = 100;
  private String open = "";

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    take(getIntent());
    if (App.debug(this)) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this); root = new FrameLayout(this); root.addView(web); setContentView(root);
    web.setBackgroundColor(0xFF0C7F86);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(true); s.setTextZoom(100); s.setSupportMultipleWindows(false);
    web.addJavascriptInterface(new Bridge(), "NurgulNative");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (r.getUrl().toString().startsWith(App.site(MainActivity.this))) return false; if (r.isForMainFrame()) { outside(r.getUrl()); return true; } return false; }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#0c7f86;color:#fff;font:18px sans-serif;text-align:center;padding:38vh 20px 0'>" + App.t(MainActivity.this, "Нет связи с сервером. Проверьте интернет.", "Сервермен байланыс жоқ. Интернетті тексеріңіз.") + "<p><a style='color:#fff' href='" + App.site(MainActivity.this) + "'>" + App.t(MainActivity.this, "Повторить", "Қайталау") + "</a>", "text/html", "utf-8", null);
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback cb) {
        if (!(o + "/").startsWith(App.origin(MainActivity.this) + "/")) { cb.invoke(o, false, false); return; }
        ask(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), g -> cb.invoke(o, checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED, false));
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (files != null) files.onReceiveValue(null); files = cb;
        if (p.isCaptureEnabled()) ask(Collections.singletonList(Manifest.permission.CAMERA), g -> { if (g) camera(); else done(null); }); else choose(p);
        return true;
      }
      @Override public void onShowCustomView(View v, CustomViewCallback cb) { if (full != null) { cb.onCustomViewHidden(); return; } full = v; fullDone = cb; root.addView(v, new FrameLayout.LayoutParams(-1, -1)); web.setVisibility(View.GONE); getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
      @Override public void onHideCustomView() { if (full == null) return; root.removeView(full); full = null; web.setVisibility(View.VISIBLE); getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); fullDone.onCustomViewHidden(); }
    });
    if (b == null || web.restoreState(b) == null) web.loadUrl(App.site(this));
  }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }

  private void take(Intent i) { String o = i.getStringExtra("open"); if (o != null && o.matches("[\\w-]{0,60}")) open = o; i.removeExtra("open"); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); if (!open.isEmpty()) js("window.NurgulGo&&NurgulGo(NurgulNative.launch())"); }
  @Override protected void onResume() { super.onResume(); App.visible = true; NotificationManagerCompat m = NotificationManagerCompat.from(this); for (android.service.notification.StatusBarNotification n : getSystemService(NotificationManager.class).getActiveNotifications()) if (n.getId() == 1) m.cancel(n.getTag(), 1); LinkService.start(this, LinkService.stale()); js("window.NurgulState&&NurgulState()"); }
  @Override protected void onPause() { super.onPause(); App.visible = false; }
  @Override protected void onDestroy() { App.visible = false; web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() {
    if (full != null) { web.getWebChromeClient().onHideCustomView(); return; }
    web.evaluateJavascript("!!(window.NurgulBack&&NurgulBack())", r -> { if ("true".equals(r)) return; if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); });
  }
  /** Экран «Автозапуск» телефонов Xiaomi, Oppo, Vivo, Huawei. */
  private Intent auto() {
    String[][] l = {{"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"}, {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"}, {"com.oplus.safecenter", "com.oplus.safecenter.startupapp.view.StartupAppListActivity"}, {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"}, {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}, {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}};
    for (String[] x : l) { Intent i = new Intent().setComponent(new ComponentName(x[0], x[1])); if (getPackageManager().resolveActivity(i, 0) != null) return i; } return null;
  }
  private void js(String s) { runOnUiThread(() -> web.evaluateJavascript(s, null)); }
  private void outside(Uri u) {
    String s = String.valueOf(u.getScheme());
    if (!Arrays.asList("https", "http", "tel", "mailto", "geo", "otpauth", "sms").contains(s)) return;
    try { startActivity(new Intent(s.equals("tel") ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { toast(App.t(this, "Нет приложения для этой ссылки", "Бұл сілтемеге қосымша жоқ")); }
  }
  private void toast(String s) { runOnUiThread(() -> Toast.makeText(this, s, Toast.LENGTH_LONG).show()); }

  private void ask(List<String> p, Consumer<Boolean> f) {
    List<String> need = new ArrayList<>(); for (String x : p) if (checkSelfPermission(x) != PackageManager.PERMISSION_GRANTED) need.add(x);
    if (need.isEmpty()) { f.accept(true); return; }
    asks.put(++code, f); requestPermissions(need.toArray(new String[0]), code);
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { Consumer<Boolean> f = asks.remove(c); if (f == null) return; boolean ok = r.length > 0; for (int x : r) ok &= x == PackageManager.PERMISSION_GRANTED; f.accept(ok); }

  private void choose(WebChromeClient.FileChooserParams p) {
    List<String> t = new ArrayList<>(); for (String a : p.getAcceptTypes()) for (String x : a.split(",")) if (x.contains("/")) t.add(x.trim());
    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(t.size() == 1 ? t.get(0) : "*/*"); if (t.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, t.toArray(new String[0]));
    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE); shot = null; start(i);
  }
  private void camera() {
    File d = new File(getCacheDir(), "cam"); d.mkdirs(); File[] old = d.listFiles(); if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000) f.delete();
    shot = FileProvider.getUriForFile(this, getPackageName() + ".files", new File(d, System.currentTimeMillis() + ".jpg"));
    start(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION));
  }
  private void start(Intent i) { try { startActivityForResult(i, 1); } catch (Exception e) { done(null); } }
  private void done(Uri[] u) { if (files != null) files.onReceiveValue(u); files = null; }
  @Override protected void onActivityResult(int c, int r, Intent d) {
    if (c != 1) return; if (r != RESULT_OK) { done(null); return; } if (shot != null) { done(new Uri[]{shot}); return; }
    List<Uri> l = new ArrayList<>(); if (d != null && d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) l.add(d.getClipData().getItemAt(i).getUri()); else if (d != null && d.getData() != null) l.add(d.getData());
    done(l.isEmpty() ? null : l.toArray(new Uri[0]));
  }

  /** Функции для страницы. В этом окне открывается только адрес приложения. */
  class Bridge {
    private final Context c = MainActivity.this;
    @JavascriptInterface public void link(String bell, String last, String url, String lang) {
      if (!url.startsWith(App.origin(c) + "/")) return;
      SharedPreferences p = App.prefs(c); long l; try { l = Long.parseLong(last); } catch (NumberFormatException e) { l = System.currentTimeMillis(); }
      p.edit().putString("bell", bell).putLong("last", l).putString("have", "[]").putString("url", url).putString("lang", lang).commit(); LinkService.stop(c); LinkService.start(c, false);
    }
    @JavascriptInterface public void clear() { App.prefs(c).edit().remove("bell").remove("have").remove("last").commit(); LinkService.stop(c); NotificationManagerCompat.from(c).cancelAll(); }
    @JavascriptInterface public void voice(boolean on) { App.prefs(c).edit().putBoolean("voice", on).commit(); }
    @JavascriptInterface public void wake(String vapid) { WakeReceiver.ask(c, vapid, false); }
    @JavascriptInterface public String launch() { String s = open; open = ""; return s; }
    @JavascriptInterface public String status() {
      try { return new JSONObject().put("ver", getPackageManager().getPackageInfo(getPackageName(), 0).versionCode).put("notif", getSystemService(NotificationManager.class).areNotificationsEnabled()).put("battery", getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName())).put("vendor", auto() != null).put("link", !App.bell(c).isEmpty()).put("on", LinkService.on).toString(); } catch (Exception e) { return "{}"; }
    }
    @JavascriptInterface public void ask(String what) {
      runOnUiThread(() -> {
        Uri me = Uri.parse("package:" + getPackageName());
        try {
          if (what.equals("notif")) {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && (!App.prefs(c).getBoolean("asked", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
              App.prefs(c).edit().putBoolean("asked", true).apply(); MainActivity.this.ask(Collections.singletonList(Manifest.permission.POST_NOTIFICATIONS), g -> { LinkService.start(c, false); js("window.NurgulState&&NurgulState()"); });
            } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
          } else if (what.equals("battery")) startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me));
          else if (what.equals("update")) outside(Uri.parse(APK));
          else { Intent a = auto(); startActivity(a != null ? a : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me)); }
        } catch (Exception e) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me)); }
      });
    }
    @JavascriptInterface public void save(String name, String mime, String b64) {
      try {
        byte[] d = Base64.decode(b64, Base64.DEFAULT); String n = name.replaceAll("[\\\\/:*?\"<>|]", "_"); OutputStream o;
        if (Build.VERSION.SDK_INT >= 29) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, n); v.put(MediaStore.MediaColumns.MIME_TYPE, mime); o = getContentResolver().openOutputStream(getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v)); }
        else o = new FileOutputStream(new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), n));
        try (OutputStream x = o) { x.write(d); } toast(App.t(c, "Файл сохранён в «Загрузки»: ", "Файл «Жүктеулерге» сақталды: ") + n);
      } catch (Exception e) { toast(App.t(c, "Файл не сохранён", "Файл сақталмады")); }
    }
  }
}
