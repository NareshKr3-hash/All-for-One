package app.allforone.host;

import android.content.*;
import android.os.*;
import org.json.*;

/** Sample on demand. Idle hosts have no polling thread or wake lock. */
final class Thermal {
    private static final HeatPolicy policy=new HeatPolicy();
    private static volatile Context app;
    private static volatile long due;
    private static volatile int pressure;
    private static volatile boolean economy;
    private static int battery=-1,status=-1;
    static void init(Context context,SharedPreferences prefs){
        app=context.getApplicationContext();
        economy=prefs.getBoolean("economy420",false);
    }
    static void economy(boolean on){economy=on;}
    static int level(){
        long now=SystemClock.elapsedRealtime();
        if(app!=null&&now>=due)sample(now);
        return Math.max(pressure,economy?1:0);
    }
    private static synchronized void sample(long now){
        if(now<due)return;
        int os=-1,temp=-1;
        if(Build.VERSION.SDK_INT>=29)try{
            os=app.getSystemService(PowerManager.class).getCurrentThermalStatus();
        }catch(RuntimeException unavailable){}
        try{
            Intent i=app.registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if(i!=null)temp=i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE,-1);
        }catch(RuntimeException unavailable){}
        battery=temp>0&&temp<=1000?temp:-1;
        status=os>=0&&os<=6?os:-1;
        pressure=policy.update(status,battery,now);
        due=now+3000;
    }
    static int ahead(){return HeatPolicy.ahead(level());}
    static synchronized JSONObject snapshot()throws JSONException{
        int n=level();
        return new JSONObject().put("level",n).put("economy",economy)
            .put("status",status<0?JSONObject.NULL:status)
            .put("batteryC",battery<0?JSONObject.NULL:battery/10.0)
            .put("readAhead",HeatPolicy.ahead(n)).put("cooling",pressure>0);
    }
}
