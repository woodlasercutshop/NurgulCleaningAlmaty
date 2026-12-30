package kz.nurgul.cleaning;

import android.app.PendingIntent;
import android.content.*;
import android.os.PowerManager;
import org.json.JSONObject;

/**
 * Запасной сигнал. Телефон остановил приложение: сервер просит службу Google разбудить его.
 * В сигнале нет текста. Уведомление приложение забирает с сервера компании.
 */
public class WakeReceiver extends BroadcastReceiver {
  /** Просит у Google адрес сигнала. Готовый адрес берём из памяти телефона. */
  static void ask(Context c, String vapid, boolean again) {
    SharedPreferences s = App.prefs(c); String url = s.getString("wake", ""); long now = System.currentTimeMillis();
    if (!again && vapid.equals(s.getString("vapid", "")) && !url.isEmpty() && now - s.getLong("wakeAt", 0) < 604800000L) { Context a = c.getApplicationContext(); new Thread(() -> tell(a, url)).start(); return; }
    s.edit().putString("vapid", vapid).remove("wake").putLong("askAt", now).commit();
    // Имя подписки такое же, как у браузера, и каждый раз новое.
    String name = "wp:https://woodlasercutshop.github.io/#" + java.util.UUID.randomUUID().toString().toUpperCase(java.util.Locale.ROOT).substring(0, 34) + "-V2";
    try {
      c.sendBroadcast(new Intent("com.google.iid.TOKEN_REQUEST").setPackage("com.google.android.gms").putExtra("scope", "GCM").putExtra("sender", vapid).putExtra("subscription", vapid).putExtra("X-subscription", vapid).putExtra("X-scope", "GCM")
        .putExtra("subtype", name).putExtra("X-subtype", name).putExtra("kid", "0:nurgul").putExtra("appid", iid(c)).putExtra("X-appid", iid(c)).putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent().setPackage(c.getPackageName()), PendingIntent.FLAG_IMMUTABLE)));
    } catch (Exception ignored) { }
  }
  /** Номер этой установки. Без него Google выдаёт адрес, который не работает. */
  private static String iid(Context c) {
    SharedPreferences s = App.prefs(c); String v = s.getString("iid", ""); if (!v.isEmpty()) return v;
    byte[] b = new byte[8]; new java.security.SecureRandom().nextBytes(b); b[0] = (byte) (0x70 | (b[0] & 0x0F)); v = android.util.Base64.encodeToString(b, android.util.Base64.URL_SAFE | android.util.Base64.NO_WRAP | android.util.Base64.NO_PADDING).substring(0, 11); s.edit().putString("iid", v).commit(); return v;
  }
  /** У сервера нет рабочего адреса: просим другой. Сначала раз в минуту, после шести попыток раз в шесть часов. */
  static void lost(Context c) {
    SharedPreferences s = App.prefs(c); String v = s.getString("vapid", ""); int n = s.getInt("asks", 0);
    if (v.isEmpty() || System.currentTimeMillis() - s.getLong("askAt", 0) < (n < 6 ? 60000L : 21600000L)) return;
    s.edit().putInt("asks", n + 1).remove("iid").commit(); ask(c, v, true);
  }
  /** Сообщает серверу адрес сигнала. */
  private static void tell(Context c, String url) {
    for (int i = 0; i < 3; i++) {
      java.net.HttpURLConnection h = null;
      try { h = App.http(c, App.ask("push_wake", new JSONObject().put("bell", App.bell(c)).put("url", url)), 15000); App.read(h); android.util.Log.i("nurgul", "wake: address saved"); return; } catch (Exception e) { try { Thread.sleep(1500); } catch (InterruptedException x) { return; } } finally { if (h != null) h.disconnect(); }
    }
  }
  @Override public void onReceive(Context x, Intent i) {
    Context c = x.getApplicationContext(); if (App.bell(c).isEmpty()) return;
    if ("com.google.android.c2dm.intent.REGISTRATION".equals(i.getAction())) {
      String r = i.getStringExtra("registration_id"); if (r == null) { android.util.Log.i("nurgul", "wake: no token " + i.getStringExtra("error")); return; }
      java.util.regex.Matcher m = java.util.regex.Pattern.compile("^(?:\\|ID\\|[^|]*\\|:?|0:nurgul:)?(.+)$").matcher(r); String url = "https://fcm.googleapis.com/fcm/send/" + (m.find() ? m.group(1) : r); if (App.debug(c)) android.util.Log.i("nurgul", "wake: form " + r.replaceAll("[A-Za-z0-9_-]{10,}", "*") + " " + r.length()); App.prefs(c).edit().putString("wake", url).putLong("wakeAt", System.currentTimeMillis()).commit(); PendingResult p = goAsync();
      new Thread(() -> { try { tell(c, url); } finally { p.finish(); } }).start(); return;
    }
    if (!"com.google.android.c2dm.intent.RECEIVE".equals(i.getAction())) return;
    android.util.Log.i("nurgul", "wake: signal, link " + LinkService.on);
    if (isOrderedBroadcast()) setResultCode(android.app.Activity.RESULT_OK);
    PendingResult p = goAsync(); PowerManager.WakeLock w = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nurgul:wake"); w.acquire(15000);
    // Сразу забираем новое одним запросом, потом поднимаем связь.
    new Thread(() -> { try { LinkService.read(c, 0); } catch (Exception ignored) { } finally { LinkService.start(c, true); try { w.release(); } catch (Exception ignored) { } p.finish(); } }).start();
  }
}
