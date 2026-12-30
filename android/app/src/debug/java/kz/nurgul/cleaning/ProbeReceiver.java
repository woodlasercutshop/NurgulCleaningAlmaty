package kz.nurgul.cleaning;
import android.app.PendingIntent; import android.content.*; import android.util.Log;
public class ProbeReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = String.valueOf(i.getAction());
    if (a.endsWith("REGISTRATION")) { StringBuilder b = new StringBuilder(); if (i.getExtras() != null) for (String k : i.getExtras().keySet()) b.append(k).append('=').append(i.getExtras().get(k)).append(' '); Log.i("probe", "reg " + b); return; }
    if (a.endsWith("RECEIVE")) { Log.i("probe", "got " + i.getExtras()); return; }
    String v = i.getStringExtra("v"), f = i.getStringExtra("f"), p = i.getStringExtra("vapid"), id = i.getStringExtra("iid"); Intent r = new Intent("com.google.iid.TOKEN_REQUEST").setPackage("com.google.android.gms").putExtra("scope", "GCM").putExtra("sender", p).putExtra("subscription", p).putExtra("X-subscription", p).putExtra("subtype", "wp:" + v).putExtra("X-subtype", "wp:" + v).putExtra("kid", "0:" + v).putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent().setPackage(c.getPackageName()), PendingIntent.FLAG_IMMUTABLE));
    if (f.contains("x")) r.putExtra("X-scope", "GCM");
    if (f.contains("a")) r.putExtra("appid", id).putExtra("X-appid", id);
    c.sendBroadcast(r); Log.i("probe", "asked " + v);
  }
}
