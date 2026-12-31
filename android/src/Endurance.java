package app.allforone.host;
import android.app.*;
import android.content.*;
import android.os.*;
import android.media.*;
import android.util.Log;
import org.json.*;
import java.io.*;
import java.util.concurrent.atomic.AtomicBoolean;
import fi.iki.elonen.NanoHTTPD;

/** A user-started diagnostic. Nothing on the PC feeds the player or times the trial. */
final class Endurance {
    static final AtomicBoolean active=new AtomicBoolean();
    static volatile boolean cancelled;
    static volatile int verified,missed;
    static volatile String status="Idle";
    static File report(Context c){return new File(c.getExternalFilesDir(null),"endurance120.csv");}
    static int[] power(Context c){
        Intent i=c.registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if(i==null)return new int[]{-1,-1,-1};
        return new int[]{i.getIntExtra("plugged",-1),i.getIntExtra("level",-1),i.getIntExtra("temperature",-1)};
    }
    static void log(PrintWriter out,String phase,long played,int pos,int loops,int stalls,Context app){
        int[] b=power(app);
        status=phase+" · "+(played/1000)+" s · "+loops+" loops";
        out.println(System.currentTimeMillis()+","+SystemClock.elapsedRealtime()+","+phase+","+played+","+pos+","+loops+","+stalls+","+b[0]+","+b[1]+","+b[2]+","+Debug.getPss()+","+Hub.cache.stats()[0]+","+verified+","+missed);
        out.flush();Log.i("AfoTrial",status);
    }
    static void run(Context app,Hub server,boolean unplug)throws Exception{
        if(!active.compareAndSet(false,true))return;
        cancelled=false;verified=missed=0;
        PowerManager.WakeLock lock=app.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"AFO:Endurance");
        MediaPlayer player=new MediaPlayer();
        try(PrintWriter out=new PrintWriter(new FileOutputStream(report(app)))){
            lock.acquire(42*60*1000L);
            out.println("utcMs,elapsedMs,phase,playedMs,positionMs,loops,stalls,plugged,batteryPct,tempTenthsC,pssKiB,cacheBytes,networkOK,networkMissed");
            log(out,"RESOLVING",0,0,0,0,app);
            Nexus n=server.nexus();
            JSONObject data=Providers.search(n,"Music","Infanta","extended");
            JSONArray rows=data.getJSONArray("rows");
            if(rows.length()==0)rows=Providers.search(n,"Music","March","extended").getJSONArray("rows");
            if(rows.length()==0)throw new IOException("No live Jukebox match");
            String key=rows.getJSONObject(0).getString("key");
            Live.Pick pick=n.lookup(key);
            Log.i("AfoTrial","Source "+pick.source);
            app.getSharedPreferences("trial",0).edit().putString("source",pick.source).apply();
            String path="/nexus/"+key;
            NanoHTTPD.Response res=n.serve(server,path,null,false);
            byte[] audio;
            try(InputStream in=res.getData();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                if(res.getStatus().getRequestStatus()!=200||!res.getMimeType().startsWith("audio/"))throw new IOException("Recording unavailable");
                byte[] b=new byte[16384];int len;
                while((len=in.read(b))!=-1){
                    if(buf.size()+len>8*1024*1024)throw new IOException("Sample exceeds trial budget");
                    buf.write(b,0,len);
                }
                audio=buf.toByteArray();
            }
            player.setVolume(0,0);
            player.setDataSource(new MediaDataSource(){
                public long getSize(){return audio.length;}
                public int readAt(long at,byte[] out,int off,int length){
                    if(at<0||at>=audio.length)return -1;
                    int count=Math.min(length,audio.length-(int)at);
                    System.arraycopy(audio,(int)at,out,off,count);return count;
                }
                public void close(){}
            });
            player.setLooping(true);player.prepare();
            int duration=player.getDuration();
            if(duration<15000)throw new IOException("Track too short");
            log(out,"READY",0,0,0,0,app);
            long deadline=SystemClock.elapsedRealtime()+480000;
            while(unplug&&power(app)[0]!=0&&!cancelled){
                if(SystemClock.elapsedRealtime()>deadline)throw new IOException("Waiting for disconnect timed out");
                Thread.sleep(500);
            }
            if(cancelled)return;
            player.start();
            long nextNetwork=SystemClock.elapsedRealtime()+45000;
            AtomicBoolean probing=new AtomicBoolean();
            long started=SystemClock.elapsedRealtime(),last=started,played=0,nextReport=0;
            int pos=0,loops=0,stalls=0;
            log(out,"START",0,0,0,0,app);
            while((played<1800000||SystemClock.elapsedRealtime()-started<1800000)&&!cancelled){
                Thread.sleep(2000);
                long now=SystemClock.elapsedRealtime();
                int current=player.getCurrentPosition(),step=current-pos;
                if(step<-(duration/2)){loops++;step+=duration;}
                if(step<200||!player.isPlaying())stalls++;
                played+=Math.max(0,Math.min(now-last+60,step));
                pos=current;last=now;
                if(now>=nextNetwork&&probing.compareAndSet(false,true)){
                    nextNetwork=now+60000;
                    final int off=(int)((played*audio.length/duration)%Math.max(1,audio.length-65536));
                    new Thread(()->{
                        try(Nexus.Origin wire=n.open(key,1,"bytes="+off+"-"+(off+65535))){
                            byte[] remote=Rolling.exact(wire,65536);
                            if(!java.util.Arrays.equals(remote,java.util.Arrays.copyOfRange(audio,off,off+65536)))throw new IOException("Network mismatch");
                            verified++;
                        }catch(Exception e){missed++;}finally{probing.set(false);}
                    },"AFO-network-check").start();
                }
                if(now>=nextReport){log(out,"PLAY",played,pos,loops,stalls,app);nextReport=now+14000;}
                if(now-started>1950000||power(app)[1]<12)break;
            }
            log(out,played>=1800000?"PASS":cancelled?"STOPPED":"INCOMPLETE",played,pos,loops,stalls,app);
        }catch(Exception e){
            status="Failed · "+e.getClass().getSimpleName();
            Log.e("AfoTrial",status,e);
            try(PrintWriter out=new PrintWriter(new FileOutputStream(report(app),true))){log(out,"ERROR",0,0,0,0,app);}
            throw e;
        }finally{
            player.release();if(lock.isHeld())lock.release();active.set(false);
        }
    }
}
