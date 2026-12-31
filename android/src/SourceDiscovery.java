package app.allforone.host;

import android.net.ConnectivityManager;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import org.json.*;

/** Owner-only, append-only source catalog. No code, search text or profile data on the wire. */
final class SourceDiscovery {
    static final String KEY="MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEbaEdE8hs8Fr86ruPSdGPJWpnsKLcry9fK1JAnlhT5ZBGwZK9aVfJgdXhbiXdSgl3b8aTe+IdMkdE/yWTqYCrQQ==";
    static final String PREF="sourceDiscovery440";
    static volatile boolean running;
    static volatile String note="";
    private static JSONArray verified;
    static synchronized JSONArray catalog(Hub h)throws Exception{
        if(verified!=null)return verified;
        byte[] buf=new byte[4096];
        try(DataInputStream in=new DataInputStream(h.context.getAssets().open("sources440.json"))){
            int size=in.available();
            if(size>buf.length)throw new IOException();
            in.readFully(buf,0,size);
            JSONObject e=new JSONObject(new String(buf,0,size,"UTF-8"));
            byte[] bytes=Base64.decode(e.getString("catalog"),0);
            Signature sig=Signature.getInstance("SHA256withECDSA");
            sig.initVerify(KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(KEY,0))));
            sig.update(bytes);
            if(!sig.verify(Base64.decode(e.getString("signature"),0)))throw new IOException();
            JSONArray rows=new JSONArray(new String(bytes,"UTF-8"));
            for(int i=0;i<rows.length();i++){
                String host=rows.getJSONObject(i).getString("host");
                if(!host.equals("media.fsfe.org")&&!host.equals("peertube.debian.social"))throw new IOException();
            }
            return verified=rows;
        }catch(Exception error){note="Catalog verification failed";return new JSONArray();}
    }
    static boolean valid(String url){
        return url.matches("https://(media\\.fsfe\\.org|peertube\\.debian\\.social)/static/(web-videos|videos)/[a-zA-Z0-9_-]+\\.mp4");
    }
    static JSONObject data(Hub h)throws Exception{
        return new JSONObject(h.prefs.getString(PREF,"{\"history\":[],\"records\":{},\"enabled\":false,\"auto\":true,\"day\":7,\"hour\":3}"));
    }
    static void write(Hub h,JSONObject d){h.prefs.edit().putString(PREF,d.toString()).apply();}
    static long next(JSONObject d){
        Calendar c=Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY,d.optInt("hour",3));c.set(Calendar.MINUTE,0);
        c.set(Calendar.SECOND,0);c.set(Calendar.MILLISECOND,0);
        while(c.getTimeInMillis()<=System.currentTimeMillis()||c.get(Calendar.DAY_OF_WEEK)!=1+d.optInt("day",7)%7)c.add(Calendar.DATE,1);
        return c.getTimeInMillis();
    }
    static synchronized void command(Hub h,String cmd,JSONObject args)throws Exception{
        JSONObject d=data(h);
        if(cmd.equals("scan440")){start(h,true);return;}
        if(cmd.equals("schedule440")||cmd.equals("setup")){
            boolean setup=cmd.equals("setup");
            int day=setup?7:args.getInt("day"),hour=setup?3:args.getInt("hour");
            if(day<1||day>7||hour<0||hour>23)throw new IOException();
            d.put("day",day).put("hour",hour).put("auto",setup||args.optBoolean("auto")).put("enabled",setup||args.optBoolean("enabled"));
            d.put("next",setup?0:next(d));note="";write(h,d);
            if(setup)start(h,false);
            return;
        }
        JSONObject rec=d.getJSONObject("records").optJSONObject(args.optString("id"));
        if(rec==null||rec.optBoolean("added"))return;
        if(cmd.equals("approve440")&&rec.optBoolean("ok"))rec.put("added",true).put("ignored",false);
        if(cmd.equals("ignore440")||cmd.equals("restore440"))rec.put("ignored",cmd.equals("ignore440"));
        write(h,d);
    }
    static void tick(Hub h){
        try{
            JSONObject d=data(h);
            if(d.optBoolean("enabled")&&d.optLong("next")<=System.currentTimeMillis())start(h,false);
        }catch(Exception ignored){note="Scan postponed";}
    }
    static synchronized void start(Hub h,boolean manual)throws Exception{
        if(running||!h.prefs.contains("admin400")||!Host.up)return;
        if(!manual){
            ConnectivityManager cm=h.context.getSystemService(ConnectivityManager.class);
            if(cm==null||cm.isActiveNetworkMetered()||Thermal.level()>0||
                Hub.sessions.values().stream().anyMatch(x->x.play>System.currentTimeMillis()-25000)){
                note="Waiting for idle playback, a cool phone and unmetered Wi-Fi";return;
            }
        }
        running=true;note="";
        new Thread(()->{
            try{
                JSONArray entries=catalog(h);
                for(int i=0;i<entries.length();i++){
                    if(!Host.up||!manual&&!data(h).optBoolean("enabled"))return;
                    JSONObject meta=entries.getJSONObject(i);
                    String host=meta.getString("host");
                    long begin=android.os.SystemClock.elapsedRealtime();
                    JSONArray clips=new JSONArray();
                    try{clips=probe(host);}catch(Exception ignored){}
                    synchronized(SourceDiscovery.class){
                        JSONObject d=data(h),records=d.getJSONObject("records");
                        if(!Host.up||!manual&&!d.optBoolean("enabled"))return;
                        JSONObject rec=records.optJSONObject(host);
                        if(rec==null)records.put(host,rec=new JSONObject());
                        long now=System.currentTimeMillis(),ms=android.os.SystemClock.elapsedRealtime()-begin;
                        boolean ok=clips.length()>0;
                        rec.put("ok",ok).put("ms",ms).put("at",now);
                        if(ok){
                            rec.put("clips",clips);
                            if(meta.optBoolean("reviewed")&&d.optBoolean("auto")&&!rec.optBoolean("ignored"))rec.put("added",true);
                        }
                        JSONArray history=d.getJSONArray("history");
                        history.put(new JSONObject().put("host",host).put("at",now).put("ms",ms).put("ok",ok));
                        while(history.length()>200||history.getJSONObject(0).getLong("at")<now-604800000L)history.remove(0);
                        write(h,d);
                    }
                }
                synchronized(SourceDiscovery.class){JSONObject d=data(h);write(h,d.put("next",next(d)));}
            }catch(Exception error){note="Could not finish this scan";}
            finally{running=false;}
        },"AFO Discovery").start();
    }
    static boolean usable(JSONObject row)throws Exception{
        return row.optBoolean("isLocal")&&!row.optBoolean("nsfw",true)&&!row.optBoolean("isLive")&&
            row.getJSONObject("privacy").optInt("id")==1&&row.getJSONObject("category").optInt("id")!=1;
    }
    static JSONArray probe(String host)throws Exception{
        if(Guard.blocked(host))throw new IOException();
        String base="https://"+host+"/api/v1/videos";
        JSONArray entries=Live.request(base+"?count=6&nsfw=false&isLocal=true").getJSONArray("data"),clips=new JSONArray();
        for(int i=0;i<Math.min(6,entries.length())&&clips.length()<3;i++){
            JSONObject item=entries.getJSONObject(i);
            String id=item.optString("uuid");
            if(!usable(item)||!id.matches("[0-9a-f-]{36}"))continue;
            JSONObject detail=Live.request(base+"/"+id);
            if(!usable(detail))continue;
            JSONArray files=detail.getJSONArray("files");
            int distance=Integer.MAX_VALUE;String src=null;
            for(int j=0;j<files.length();j++){
                JSONObject file=files.getJSONObject(j);
                String path=file.optString("fileUrl");
                int diff=Math.abs(file.getJSONObject("resolution").optInt("id")-720);
                if(diff<distance&&path.startsWith("https://"+host+"/")&&valid(path)){distance=diff;src=path;}
            }
            if(src==null)continue;
            HttpURLConnection con=(HttpURLConnection)new URL(src).openConnection();
            try{
                con.setConnectTimeout(6000);con.setReadTimeout(6000);con.setInstanceFollowRedirects(false);
                con.setRequestProperty("Range","bytes=0-15");
                if(con.getResponseCode()!=206||!String.valueOf(con.getContentType()).startsWith("video/mp4"))continue;
                byte[] buf=new byte[16];
                try(DataInputStream in=new DataInputStream(con.getInputStream())){in.readFully(buf);}
                if(!new String(buf,4,4,"US-ASCII").equals("ftyp"))continue;
                String title=detail.getString("name");
                clips.put(new JSONObject().put("url",src).put("title",title.substring(0,Math.min(150,title.length()))));
            }finally{con.disconnect();}
        }
        return clips;
    }
    static synchronized JSONObject snapshot(Hub h)throws Exception{
        JSONObject d=data(h),records=(JSONObject)d.remove("records");
        JSONArray items=new JSONArray(),entries=catalog(h);
        for(int i=0;i<entries.length();i++){
            JSONObject meta=entries.getJSONObject(i),rec=records.optJSONObject(meta.getString("host"));
            if(rec==null)rec=new JSONObject();
            rec.remove("clips");items.put(rec.put("name",meta.getString("name")).put("host",meta.getString("host")).put("reviewed",meta.optBoolean("reviewed")));
        }
        return d.put("items",items).put("running",running).put("note",note);
    }
    static JSONArray browse(Hub h)throws Exception{
        JSONArray clips=new JSONArray(),entries=catalog(h);
        JSONObject records=data(h).getJSONObject("records");
        for(int i=0;i<entries.length();i++){
            JSONObject meta=entries.getJSONObject(i),rec=records.optJSONObject(meta.getString("host"));
            if(rec==null||!rec.optBoolean("added"))continue;
            JSONArray found=rec.getJSONArray("clips");
            for(int j=0;j<found.length();j++){
                JSONObject x=found.getJSONObject(j);String url=x.getString("url");
                if(!valid(url)||!url.startsWith("https://"+meta.getString("host")+"/"))continue;
                Live.Pick p=new Live.Pick(url,x.getString("title"),"Movie",meta.getString("name"),url,0);
                p.urls=new String[]{url};h.nexus().remember(p);
                clips.put(new JSONObject().put("title",p.title).put("provider",p.provider).put("src","/nexus/"+p.key));
            }
        }
        return clips;
    }
}
