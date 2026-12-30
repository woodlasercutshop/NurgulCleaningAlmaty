package kz.nurgul.cleaning;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.*;
import android.net.Uri;
import android.os.*;
import androidx.core.app.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/**
 * Показывает уведомления и говорит их голосом.
 * Голос — это записанная фраза, она стоит звуком канала. Поэтому она звучит и при закрытом приложении.
 */
final class Alerts {
  private static final Set<String> KINDS = new HashSet<>(Arrays.asList("order", "shop", "code", "code2", "reg", "lead", "msg_client", "msg_worker", "msg_admin", "urgent", "job", "yes", "way", "start", "done", "cancel", "moved", "remind", "review", "paid", "photo", "ask", "points", "cash", "news"));
  private static final ExecutorService line = Executors.newSingleThreadExecutor();
  private static final AudioAttributes VOICE = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
  static boolean voice(Context c) { return App.prefs(c).getBoolean("voice", true); }

  private static Uri sound(Context c, String key) { int id = c.getResources().getIdentifier(key, "raw", c.getPackageName()); return id == 0 ? null : Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + key); }
  private static String kind(JSONObject d) { String v = d.optString("v"); return KINDS.contains(v) ? v : "news"; }
  /** Канал фразы. quiet: ещё одно уведомление той же минуты, без звука. */
  private static String channel(Context c, String v, String text, boolean quiet) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); String l = App.lang(c), id = quiet ? "quiet" : voice(c) ? "say1_" + l + "_" + v : "plain";
    if (nm.getNotificationChannel(id) != null) return id;
    NotificationChannel n = new NotificationChannel(id, quiet ? App.t(c, "Без звука", "Дыбыссыз") : id.equals("plain") ? App.t(c, "Уведомления без голоса", "Дауыссыз хабарландыру") : text, quiet ? NotificationManager.IMPORTANCE_LOW : NotificationManager.IMPORTANCE_HIGH);
    n.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    if (!quiet) { n.enableLights(true); n.enableVibration(true); n.setVibrationPattern(new long[]{0, 150, 100, 150}); if (id.startsWith("say1_")) { Uri u = sound(c, l + "_" + v); if (u != null) n.setSound(u, VOICE); } }
    nm.createNotificationChannel(n); return id;
  }

  /** Показывает уведомления по очереди: следующая фраза ждёт конца прошлой. */
  static void show(Context c, JSONArray l) {
    int n = l.length(); Context a = c.getApplicationContext();
    for (int i = 0; i < n; i++) {
      JSONObject d = l.optJSONObject(i); if (d == null) continue; boolean say = i >= n - 3;
      line.execute(() -> {
        PowerManager.WakeLock w = a.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nurgul:say"); w.acquire(6000);
        try { if (App.visible) { if (say) inside(a, kind(d)); else return; } else one(a, d, !say); if (say && voice(a)) Thread.sleep(3600); } catch (Exception e) { android.util.Log.w("nurgul", "show", e); } finally { try { w.release(); } catch (Exception ignored) { } }
      });
    }
  }
  /** Приложение открыто: звучит только фраза, текст показывает само приложение. */
  private static void inside(Context c, String v) {
    if (!voice(c) || c.getSystemService(AudioManager.class).getRingerMode() != AudioManager.RINGER_MODE_NORMAL) return;
    Uri u = sound(c, App.lang(c) + "_" + v); Ringtone r = u == null ? null : RingtoneManager.getRingtone(c, u); if (r == null) return; r.setAudioAttributes(VOICE); r.play();
  }
  private static void one(Context c, JSONObject d, boolean quiet) {
    if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
    String v = kind(d), id = d.optString("id"), text = d.optString("text"), go = d.optString("link", "inbox"); int dot = text.indexOf('.');
    Intent i = new Intent(c, MainActivity.class).setAction("open:" + id).putExtra("open", go.isEmpty() ? "inbox" : go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    NotificationManagerCompat.from(c).notify(id, 1, new NotificationCompat.Builder(c, channel(c, v, dot > 0 ? text.substring(0, dot) : text, quiet)).setSmallIcon(R.drawable.ic_notify).setColor(0xFF0C7F86).setContentTitle(c.getString(R.string.app_name)).setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text))
      .setCategory(v.startsWith("msg") || v.equals("urgent") ? NotificationCompat.CATEGORY_MESSAGE : NotificationCompat.CATEGORY_EVENT).setPriority(quiet ? NotificationCompat.PRIORITY_LOW : NotificationCompat.PRIORITY_MAX).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setAutoCancel(true).setShowWhen(true).setWhen(d.optLong("at", System.currentTimeMillis()))
      .setContentIntent(PendingIntent.getActivity(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
  }
  /** Вход на этом телефоне закрыт: уведомления больше не придут. */
  static void closed(Context c) {
    try { one(c, new JSONObject().put("id", "closed").put("v", "none").put("link", "login").put("text", App.t(c, "Вход закончился. Откройте приложение и войдите.", "Кіру мерзімі бітті. Қосымшаны ашып, кіріңіз.")), true); } catch (JSONException ignored) { }
  }
}
