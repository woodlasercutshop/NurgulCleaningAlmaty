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
  static void ask(Context c, String vapid) {
    try {
      c.sendBroadcast(new Intent("com.google.iid.TOKEN_REQUEST").setPackage("com.google.android.gms").putExtra("scope", "GCM").putExtra("sender", vapid).putExtra("subscription", vapid).putExtra("X-subscription", vapid)
        .putExtra("subtype", "wp:nurgul").putExtra("X-subtype", "wp:nurgul").putExtra("kid", "0:nurgul").putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent().setPackage(c.getPackageName()), PendingIntent.FLAG_IMMUTABLE)));
    } catch (Exception ignored) { }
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
      String[] a = r.split(":", 3); String url = "https://fcm.googleapis.com/fcm/send/" + (a.length == 3 && a[0].equals("0") ? a[2] : r); PendingResult p = goAsync();
      new Thread(() -> { try { tell(c, url); } finally { p.finish(); } }).start(); return;
    }
    if (!"com.google.android.c2dm.intent.RECEIVE".equals(i.getAction())) return;
    android.util.Log.i("nurgul", "wake: signal, link " + LinkService.on);
    PendingResult p = goAsync(); PowerManager.WakeLock w = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nurgul:wake"); w.acquire(15000);
    // Сразу забираем новое одним запросом, потом поднимаем связь.
    new Thread(() -> { try { LinkService.read(c, 0); } catch (Exception ignored) { } finally { LinkService.start(c, true); try { w.release(); } catch (Exception ignored) { } p.finish(); } }).start();
  }
}
