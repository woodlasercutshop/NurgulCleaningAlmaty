package kz.nurgul.cleaning;
import android.app.PendingIntent; import android.content.*; import android.util.Log;
public class ProbeReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = String.valueOf(i.getAction());
    if (a.endsWith("REGISTRATION")) { StringBuilder b = new StringBuilder(); if (i.getExtras() != null) for (String k : i.getExtras().keySet()) b.append(k).append('=').append(i.getExtras().get(k)).append(' '); Log.i("probe", "reg " + b); return; }
    if (a.endsWith("RECEIVE")) { Log.i("probe", "got " + i.getExtras()); return; }
    String v = i.getStringExtra("v"), p = i.getStringExtra("vapid"), id = i.getStringExtra("iid"); Intent r = new Intent("com.google.iid.TOKEN_REQUEST").setPackage("com.google.android.gms").putExtra("scope", "GCM").putExtra("sender", p).putExtra("subscription", p).putExtra("X-subscription", p).putExtra("X-scope", "GCM").putExtra("subtype", "wp:" + v).putExtra("X-subtype", "wp:" + v).putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent().setPackage(c.getPackageName()), PendingIntent.FLAG_IMMUTABLE));
    if (!v.contains("k")) r.putExtra("kid", "|ID|" + v + "|"); else r.putExtra("kid", "0:" + v);
    if (v.contains("a")) r.putExtra("appid", id).putExtra("X-appid", id);
    if (v.contains("g")) r.putExtra("gmsv", "231818047").putExtra("osv", "34").putExtra("app_ver", "1").putExtra("app_ver_name", "1.0").putExtra("cliv", "fcm-24.0.0").putExtra("target_ver", "34");
    if (v.contains("d")) r.putExtra("delete", "0");
    c.sendBroadcast(r); Log.i("probe", "asked " + v);
  }
}
