package app.allforone.host;
import android.content.Context;
import android.os.SystemClock;
import android.util.Log;
import org.json.*;
import java.io.*;
import java.nio.file.Files;

/** A disposable in-memory media index. Never enumerates the user's selected folders. */
final class Checks {
    static String run(Context context){
        Engine lab=null;
        File scratch=null;
        try{
            scratch=Files.createTempDirectory(context.getCacheDir().toPath(),"playback-check-").toFile();
            lab=new Engine(context,scratch);
            long start=SystemClock.elapsedRealtime();
            lab.start();
            lab.sources.action(new JSONObject().put("op","demo"));
            JSONArray rows;
            do{
                if(SystemClock.elapsedRealtime()-start>15000)throw new IOException("Sample import timed out");
                Thread.sleep(120);
                rows=lab.catalog();
            }while(rows.length()!=5||lab.scanning.get());
            int episodes=0;
            boolean sub=false,album=false,anime=false;
            for(int i=0;i<rows.length();i++){
                JSONObject item=rows.getJSONObject(i);
                switch(item.getString("kind")){
                  case "Movie":sub=item.getJSONArray("subtitles").length()==1;break;
                  case "Series":episodes+=item.getInt("episode");break;
                  case "Music":album="City Stories".equals(item.optString("album"));break;
                  case "Anime":anime=item.getInt("episode")==4;break;
                }
            }
            if(!sub||!album||!anime||episodes!=4)throw new IOException("Metadata check failed");
            long elapsed=SystemClock.elapsedRealtime()-start;
            String url="https://media.example.org/release.mp4";
            String rss="<rss><channel><item><title>Episode 2</title><enclosure url='"+url+"'/></item></channel></rss>";
            String atom="<feed><entry><title>Episode 2</title><link rel='enclosure' href='"+url+"'/></entry></feed>";
            for(String xml:new String[]{rss,atom}){
                String[] item=lab.sources.parse(xml.getBytes("UTF-8"));
                if(!item[0].equals("Episode 2")||!item[1].equals(url))throw new IOException("Feed parse failed");
            }
            JSONObject feed=new JSONObject().put("id","fixture").put("latest",url).put("fresh",true);
            lab.put("sources","fixture",feed);
            JSONObject ack=new JSONObject().put("op","ack").put("id","fixture");
            lab.sources.action(ack.put("latest","old"));
            if(!lab.get("sources","fixture").getBoolean("fresh"))throw new IOException("Stale acknowledgement");
            lab.sources.action(ack.put("latest",url));
            if(lab.get("sources","fixture").getBoolean("fresh"))throw new IOException("Release not acknowledged");
            String manifest="https://media.example.org/test.mpd";
            lab.sources.action(new JSONObject().put("op","add").put("name","Fixture").put("url",manifest));
            if(!lab.get("sources",Engine.id(manifest)).getBoolean("manifest"))throw new IOException("Manifest type");
            Log.i("AfoPlayback","RSS, Atom, release acknowledgement and DASH source checks passed");
            long before=SystemClock.elapsedRealtime();
            lab.scan();
            lab.worker.submit(()->{}).get(5,java.util.concurrent.TimeUnit.SECONDS);
            long scan=SystemClock.elapsedRealtime()-before;
            if(lab.catalog().length()!=5)throw new IOException("Rescan failed");
            Rolling test=new Rolling(1);
            long length=50L*Rolling.MIB;
            Rolling.Reader sample=(at,n)->{
                byte[] part=new byte[n];
                for(int j=0;j<n;j++)part[j]=(byte)((at+j)%251);
                return part;
            };
            for(int i=0;i<20;i++){
                long offset=(i==1?0:i*212345L);
                try(InputStream window=test.new Window("check",length,sample,false)){
                    window.skip(offset);
                    if(window.read()!=offset%251)throw new IOException("Seek mismatch");
                }
            }
            long[] stats=test.stats();
            if(stats[0]>stats[1]||stats[2]!=1||stats[4]!=11)throw new IOException("Cache failure");
            Log.i("AfoPlayback","20 seeks OK, resident="+stats[0]+" hits="+stats[2]+" evictions="+stats[4]);
            String message="6 sample files · indexed in "+elapsed+" ms · rescan "+scan+" ms";
            Log.i("AfoPlayback",message);
            return message;
        }catch(Exception ex){
            Log.w("AfoPlayback","Sample library test failed",ex);
            return "Library check failed · "+ex.getClass().getSimpleName();
        }finally{
            if(lab!=null){
                lab.stop();
                lab.sources.thread.shutdownNow();
                lab.worker.shutdownNow();
                try{
                    lab.sources.thread.awaitTermination(3,java.util.concurrent.TimeUnit.SECONDS);
                    lab.worker.awaitTermination(3,java.util.concurrent.TimeUnit.SECONDS);
                }catch(InterruptedException ignored){Thread.currentThread().interrupt();}
                lab.db.close();
            }
            if(scratch!=null){
                File[] children=scratch.listFiles();
                if(children!=null)for(File file:children)file.delete();
                scratch.delete();
            }
        }
    }
}
