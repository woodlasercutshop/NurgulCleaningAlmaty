package kz.nurgul.cleaning;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.net.*;
import android.os.*;
import androidx.core.app.*;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.util.concurrent.*;
import org.json.*;

/**
 * Держит связь с сервером компании, когда приложение закрыто.
 * Телефон отправляет вопрос, сервер отвечает, когда появилось новое уведомление.
 */
public class LinkService extends Service {
  static volatile boolean on = false;
  private static volatile long heard = -1000000;
  private static volatile LinkService me;
  private static final Object gate = new Object();
  private static final ExecutorService post = Executors.newSingleThreadExecutor();
  private static final int SEC = 110;
  private final Object sleep = new Object();
  private volatile boolean stopped = false, hurry = false;
  private volatile HttpURLConnection con;
  private volatile Thread thread;
  private ConnectivityManager.NetworkCallback net;

  static boolean start(Context c, boolean kick) {
    if (App.bell(c).isEmpty()) return true;
    if (kick && me != null) me.kick();
    try { c.startForegroundService(new Intent(c, LinkService.class)); return true; } catch (Exception e) { return false; }
  }
  static void stop(Context c) { c.stopService(new Intent(c, LinkService.class)); }
  static boolean stale() { return !on || SystemClock.elapsedRealtime() - heard > (SEC + 30) * 1000L; }

  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onCreate() {
    super.onCreate(); me = this;
    net = new ConnectivityManager.NetworkCallback() {
      Network last; @Override public void onAvailable(Network n) { if (last != null && !last.equals(n) || !on) kick(true); last = n; }
      @Override public void onLost(Network n) { HttpURLConnection h = con; if (h != null && n.equals(last)) post.execute(h::disconnect); }
    };
    getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(net);
  }
  @Override public int onStartCommand(Intent i, int f, int s) {
    Notification n = new NotificationCompat.Builder(this, App.LINK).setSmallIcon(R.drawable.ic_notify).setColor(0xFF0C7F86).setContentTitle(App.t(this, "Приложение принимает заказы и сообщения", "Қосымша тапсырыс пен хабарлама қабылдайды")).setOngoing(true).setSilent(true).setShowWhen(false).setPriority(NotificationCompat.PRIORITY_MIN).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_DEFERRED)
      .setContentIntent(PendingIntent.getActivity(this, 6, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)).build();
    try { ServiceCompat.startForeground(this, App.LINK_ID, n, Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0); } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
    if (App.bell(this).isEmpty()) { stopSelf(); return START_NOT_STICKY; }
    StartReceiver.alarm(this);
    if (thread == null || !thread.isAlive()) { thread = new Thread(this::loop, "link"); thread.start(); } else if (stale()) kick();
    return START_STICKY;
  }
  @Override public void onTaskRemoved(Intent i) { StartReceiver.soon(this); }
  @Override public void onDestroy() {
    stopped = true; on = false; if (me == this) me = null; try { getSystemService(ConnectivityManager.class).unregisterNetworkCallback(net); } catch (Exception ignored) { }
    HttpURLConnection h = con; if (h != null) post.execute(h::disconnect); synchronized (sleep) { sleep.notifyAll(); } super.onDestroy();
  }
  private void kick() { kick(stale()); }
  private void kick(boolean cut) { hurry = true; HttpURLConnection h = con; if (h != null && cut) post.execute(h::disconnect); synchronized (sleep) { sleep.notifyAll(); } }

  private void loop() {
    long wait = 1000; PowerManager.WakeLock w = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nurgul:link"); w.setReferenceCounted(false);
    while (!stopped) {
      w.acquire(20000);
      try { long t0 = SystemClock.elapsedRealtime(); if (!read(this, SEC)) { stopSelf(); return; } wait = 1000; if (SystemClock.elapsedRealtime() - t0 < 400) Thread.sleep(800); continue; } catch (Exception e) { android.util.Log.i("nurgul", "link: " + e.getMessage()); }
      on = false; if (stopped) return;
      synchronized (sleep) { if (!hurry) { w.release(); try { sleep.wait(wait); } catch (InterruptedException ignored) { } } if (hurry) wait = 1000; else wait = Math.min(wait * 2, 60000); hurry = false; }
    }
  }

  /** Один вопрос серверу. sec: сколько секунд сервер может ждать новости. false: вход закрыт. */
  static boolean read(Context c, int sec) throws Exception {
    SharedPreferences p = App.prefs(c); String bell = App.bell(c); if (bell.isEmpty()) return false;
    String have; long last; synchronized (gate) { have = p.getString("have", "[]"); last = p.getLong("last", 0); }
    HttpURLConnection h = App.http(c, App.ask("wait", new JSONObject().put("bell", bell).put("last", last).put("have", new JSONArray(have)).put("sec", sec)), (sec + 20) * 1000);
    LinkService s = sec > 0 ? me : null; if (s != null) { s.con = h; on = true; heard = SystemClock.elapsedRealtime(); }
    try {
      JSONObject r = App.read(h); heard = SystemClock.elapsedRealtime(); String e = r.optString("error");
      if (e.equals("auth")) { if (bell.equals(App.bell(c))) { p.edit().remove("bell").commit(); Alerts.closed(c); } return !App.bell(c).isEmpty(); }
      if (!e.isEmpty()) throw new IOException(e);
      if (!bell.equals(App.bell(c))) return !App.bell(c).isEmpty();
      if (r.has("wake") && !r.optBoolean("wake")) WakeReceiver.lost(c);
      JSONArray in = r.optJSONArray("items"), fresh = new JSONArray(); if (in == null) return true;
      synchronized (gate) {
        JSONArray old = new JSONArray(p.getString("have", "[]")), keep = new JSONArray(); java.util.LinkedHashSet<String> ids = new java.util.LinkedHashSet<>(); for (int i = 0; i < old.length(); i++) ids.add(old.getString(i));
        for (int i = 0; i < in.length(); i++) if (ids.add(in.getJSONObject(i).optString("id"))) fresh.put(in.getJSONObject(i));
        int skip = Math.max(0, ids.size() - 40), k = 0; for (String x : ids) if (k++ >= skip) keep.put(x);
        p.edit().putString("have", keep.toString()).putLong("last", Math.max(p.getLong("last", 0), r.optLong("last"))).commit();
      }
      if (fresh.length() > 0) Alerts.show(c, fresh);
      return true;
    } finally { if (s != null) s.con = null; }
  }
}
