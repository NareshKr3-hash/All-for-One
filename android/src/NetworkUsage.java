package app.allforone.host;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import java.util.concurrent.*;
import java.util.Map;
import org.json.*;

final class NetworkUsage {
    private static final long DAY=86400000L;
    private static ScheduledExecutorService timer;
    private static long baseline,rx,tx;
    static synchronized void start(){
        if(timer!=null)return;
        TransferMeter.reset();
        timer=Executors.newSingleThreadScheduledExecutor();
        timer.scheduleWithFixedDelay(()->{try{snapshot(false);}catch(Exception ignored){}},10,10,TimeUnit.SECONDS);
    }
    static synchronized void stop(){
        if(timer!=null){timer.shutdown();timer=null;}
        try{snapshot(false);}catch(Exception ignored){}
    }
    static long[] counts(boolean commit){return TransferMeter.sample(System.nanoTime()/100000000L,commit);}
    static JSONObject current(boolean commit)throws JSONException{
        synchronized(TransferMeter.class){
            long tick=System.nanoTime()/100000000L;
            return current(TransferMeter.sample(tick,commit),TransferMeter.players(tick));
        }
    }
    private static JSONObject current(long[] a,Map<TransferMeter.Lane,long[]> players)throws JSONException{
        JSONArray lanes=new JSONArray();
        for(java.util.Map.Entry<TransferMeter.Lane,long[]> e:players.entrySet()){
            long[] b=e.getValue();
            JSONArray seconds=new JSONArray();
            for(int i=2;i<32;i++)seconds.put(b[i]);
            lanes.put(new JSONObject().put("profile",e.getKey().profile).put("device",e.getKey().device)
                .put("tx",b[0]).put("lan",b[1]*8/2e6).put("series",seconds));
        }
        return new JSONObject().put("players",lanes).put("since",a[0]).put("rx",a[1]).put("tx",a[2])
            .put("down",a[3]*8/2e6).put("lan",a[4]*8/2e6);
    }
    static JSONObject snapshot(boolean report)throws JSONException{
        synchronized(Spool.class){
            SQLiteDatabase db=Spool.db;
            boolean enabled=db!=null&&Spool.prefs.getInt("disk400",0)>0;
            long now=System.currentTimeMillis(),minute=now/60000*60000;
            long[] a;
            JSONObject live;
            JSONArray history=new JSONArray();
            Map<TransferMeter.Lane,long[]> players;
            synchronized(TransferMeter.class){
                long tick=System.nanoTime()/100000000L;
                a=TransferMeter.sample(tick,true);
                players=TransferMeter.players(tick);
                live=report?current(a,players):null;
            }
            if(baseline!=a[0]){baseline=a[0];rx=tx=0;UsageLedger.reset();}
            long[][] days=new long[7][3];
            if(enabled)try{
                Map<String,Long> updates;
                db.beginTransaction();
                try{
                    UsageLedger.prune(db,now);
                    updates=UsageLedger.save(db,minute,players);
                    if(rx!=a[1]||tx!=a[2]){
                        db.execSQL("INSERT OR IGNORE INTO usage435 VALUES(?,0,0,0)",new Object[]{minute});
                        db.execSQL("UPDATE usage435 SET rx=rx+?,tx=tx+?,peak=MAX(peak,?) WHERE t=?",
                            new Object[]{a[1]-rx,a[2]-tx,a[5],minute});
                    }
                    db.setTransactionSuccessful();
                }finally{db.endTransaction();}
                UsageLedger.commit(updates);
                rx=a[1];tx=a[2];
                if(report)history=UsageLedger.report(db,now);
                if(report)try(Cursor c=db.rawQuery("SELECT CAST((?-t)/86400000 AS INTEGER),SUM(rx),SUM(tx),MAX(peak) FROM usage435 GROUP BY 1",new String[]{String.valueOf(now)})){
                    while(c.moveToNext()){
                        int day=6-c.getInt(0);
                        if(day>=0&&day<7)for(int j=0;j<3;j++)days[day][j]=c.getLong(j+1);
                    }
                }
            }catch(Exception err){UsageLedger.rollback();enabled=false;}
            if(!report)return null;
            JSONArray aggregate=new JSONArray();
            for(long[] day:days)aggregate.put(new JSONObject().put("rx",day[0]).put("tx",day[1]).put("peak",day[2]*8/1e7));
            return new JSONObject().put("sample",live).put("history",history).put("enabled",enabled).put("days",aggregate);
        }
    }
}
