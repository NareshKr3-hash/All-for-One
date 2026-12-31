package app.allforone.host;
import android.util.Xml;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;
import org.xmlpull.v1.XmlPullParser;
/** Host-managed HTTPS sources, RSS/Atom enclosures and single-file transfer queue. */
final class Sources {
    final Engine engine;
    final ScheduledExecutorService thread=Executors.newSingleThreadScheduledExecutor();
    final Set<String> cancelled=ConcurrentHashMap.newKeySet();
    volatile HttpURLConnection connection;
    volatile String active="";
    volatile boolean enabled;
    Sources(Engine e){
        engine=e;
        thread.scheduleWithFixedDelay(()->{if(enabled)refreshAll();},30,30,TimeUnit.MINUTES);
    }
    void start(){enabled=true;thread.execute(()->{
        try{for(JSONObject job:engine.all("jobs"))if("Downloading".equals(job.optString("state")))state(job,"Queued");}
        catch(Exception ignored){}
        drain();refreshAll();
        try{for(JSONObject s:engine.all("sources"))if(!s.optBoolean("feed")&&s.optString("status").equals("Checking…"))refresh(s.getString("id"));}
        catch(Exception ignored){}
    });}
    final java.util.concurrent.atomic.AtomicBoolean pending=new java.util.concurrent.atomic.AtomicBoolean();
    void wake(){
        if(enabled&&pending.compareAndSet(false,true))
            thread.schedule(()->{pending.set(false);if(enabled)drain();},150,TimeUnit.MILLISECONDS);
    }
    void stop(){enabled=false;HttpURLConnection c=connection;if(c!=null)new Thread(c::disconnect).start();}
    static URL validate(String url)throws Exception{
        URL u=new URL(url);
        if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||u.getHost().isEmpty()||url.length()>2500)
            throw new IllegalArgumentException("Use an HTTPS address without credentials.");
        if(Guard.blocked(u.getHost()))throw new IOException("AdGuard blocked this domain.");
        return u;
    }
    HttpURLConnection open(String url)throws Exception{return request(url,null,null,this);}
    static HttpURLConnection request(String url,String range,String validator,Sources job)throws Exception{
        URL u=validate(url);
        for(int i=0;i<5;i++){
            for(InetAddress ip:InetAddress.getAllByName(u.getHost())){
                if(ip.isAnyLocalAddress()||ip.isLinkLocalAddress()||ip.isLoopbackAddress()||ip.isSiteLocalAddress()||ip.isMulticastAddress())
                    throw new IOException("Use a public HTTPS source.");
            }
            HttpURLConnection c=(HttpURLConnection)u.openConnection();if(job!=null)job.connection=c;
            if(range!=null){
                c.setRequestProperty("Range",range);
                c.setRequestProperty("Accept-Encoding","identity");
                if(validator!=null)c.setRequestProperty("If-Range",validator);
            }
            c.setInstanceFollowRedirects(false);c.setRequestProperty("User-Agent","AllForOneAndroid/4.3.9");
            c.setConnectTimeout(12000);c.setReadTimeout(20000);
            int code;
            try{code=c.getResponseCode();}catch(IOException e){c.disconnect();throw e;}
            if(code==(range==null?200:206)||(job!=null&&range!=null&&code==200))return c;
            if(code<300||code>399||c.getHeaderField("Location")==null){c.disconnect();throw new IOException("HTTP "+code);}
            URL next=new URL(u,c.getHeaderField("Location"));c.disconnect();u=validate(next.toString());
        }
        throw new IOException("Too many redirects");
    }
    String fileName(String label,String url)throws Exception{
        String path=url.startsWith("demo:")?url:new URL(url).getPath();
        String ext=path.substring(path.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
        if(!ext.matches("mp4|webm|mp3|m4a|wav|ogg|flac|mkv|vtt|srt"))
            throw new IllegalArgumentException("Use a direct link ending in a supported media extension.");
        String clean=label.replaceAll("[^\\p{L}\\p{N} ._()\\[\\]-]"," ").trim();
        if(clean.isEmpty())clean="Media";
        if(clean.length()>140)clean=clean.substring(0,140);
        return clean.toLowerCase(Locale.ROOT).endsWith("."+ext)?clean:clean+"."+ext;
    }
    synchronized void enqueue(String title,String url)throws Exception{
        String id=Engine.id(url);
        JSONObject old=engine.get("jobs",id);
        if(old!=null)return;
        JSONObject job=new JSONObject().put("id",id).put("file",fileName(title,url)).put("url",url).put("state","Queued");
        engine.put("jobs",id,job);wake();
    }
    JSONObject action(JSONObject d)throws Exception{
        String op=d.getString("op"),key=d.optString("id");
        if(op.equals("demo")){
            enqueue("The Last Train (2026)","demo:dual.mp4");
            enqueue("The Last Train (2026).en","demo:train.vtt");
            enqueue("City Lights S01E01","demo:story.mp4");
            enqueue("City Lights S01E03","demo:clip.mp4");
            enqueue("[AFO] Night Line - 04","demo:anime.mp4");
            enqueue("The Last Train","demo:episode.mp3");
        }else if(op.equals("add")){
            String url=d.getString("url").trim(),name=d.getString("name").trim();
            validate(url);
            if(name.isEmpty()||name.length()>120)throw new IllegalArgumentException("Give the source a short name.");
            boolean feed=d.optBoolean("feed");
            String path=new URL(url).getPath().toLowerCase(Locale.ROOT);
            boolean manifest=!feed&&(path.endsWith(".m3u8")||path.endsWith(".mpd"));
            if(!feed&&!manifest)fileName(name,url);
            String id=Engine.id(url);
            JSONObject src=new JSONObject().put("id",id).put("name",name).put("url",url).put("feed",feed)
                .put("auto",feed&&d.optBoolean("auto")).put("label",name).put("latest",feed?"":url)
                .put("manifest",manifest).put("status",feed?"Checking…":"Not checked");
            engine.put("sources",id,src);
            if(feed)thread.execute(()->refresh(id));
        }else if(op.equals("ack")){
            synchronized(this){
                JSONObject saved=engine.get("sources",key);
                if(saved!=null&&saved.optString("latest").equals(d.getString("latest")))
                    engine.put("sources",key,saved.put("fresh",false));
            }
        }else if(op.equals("refresh")){
            JSONObject saved=engine.get("sources",key);
            if(saved!=null&&!saved.optString("status").equals("Checking…")){
                engine.put("sources",key,saved.put("status","Checking…"));
                thread.execute(()->refresh(key));
            }
        }
        else if(op.equals("forget")){synchronized(this){engine.remove("sources",key);}}
        else if(op.equals("queue")){
            JSONObject src=engine.get("sources",key);
            if(src==null||src.optString("latest").isEmpty())throw new IllegalArgumentException("No playable file yet.");
            enqueue(src.getString("label"),src.getString("latest"));
        }else{
            JSONObject job=engine.get("jobs",key);
            if(job==null)throw new IllegalArgumentException("Unknown transfer.");
            String status=job.getString("state");
            if(op.equals("cancel")&&(status.equals("Queued")||status.equals("Downloading"))){
                cancelled.add(key);state(job,"Cancelled");
            }else if(op.equals("retry")&&!active.equals(key)&&!status.equals("Ready")){
                cancelled.remove(key);state(job,"Queued");wake();
            }else if(op.equals("remove")&&!active.equals(key)&&!status.equals("Downloading")){
                File target=new File(engine.vault,key+"_"+job.getString("file"));
                if(target.exists()&&!target.delete())throw new IOException("Remove failed");
                engine.remove("jobs",key);cancelled.remove(key);engine.scan();
            }else throw new IllegalArgumentException("Transfer still active. Try again shortly.");
        }
        return new JSONObject();
    }
    void refreshAll(){
        try{for(JSONObject s:engine.all("sources"))if(enabled&&s.optBoolean("feed"))refresh(s.getString("id"));}
        catch(Exception ignored){}
    }
    void refresh(String id){
        try{
            JSONObject src=engine.get("sources",id);
            if(src==null||!enabled)return;
            if(!src.optBoolean("feed")){
                HttpURLConnection probe=null;
                try{
                    probe=request(src.getString("url"),"bytes=0-0",null,this);
                    String type=String.valueOf(probe.getContentType()).toLowerCase(Locale.ROOT);
                    boolean known=type.startsWith("audio/")||type.startsWith("video/")||type.contains("mpegurl")||type.contains("dash+xml");
                    boolean ranges=probe.getResponseCode()==206;
                    if(ranges)Progressive.verify(probe,0,0);
                    try(InputStream in=TransferMeter.provider(probe.getInputStream())){if(in.read()<0)throw new EOFException();}
                    src.put("status",!known?"Reachable · check media type":src.optBoolean("manifest")?"Playlist reachable":ranges?"Available · byte ranges":"Available · direct only");
                }catch(Exception failure){src.put("status","Unavailable · check URL or network");}
                finally{if(probe!=null)probe.disconnect();connection=null;}
                synchronized(this){
                    if(engine.get("sources",id)!=null)engine.put("sources",id,src.put("checkedAt",System.currentTimeMillis()));
                }
                return;
            }
            try{
                HttpURLConnection c=open(src.getString("url"));
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                try(InputStream in=TransferMeter.provider(c.getInputStream())){
                    byte[] buf=new byte[8192];int n;
                    while((n=in.read(buf))!=-1){
                        if(bytes.size()+n>3000000)throw new IOException("Feed too large");
                        bytes.write(buf,0,n);
                    }
                }finally{c.disconnect();connection=null;}
                String[] item=parse(bytes.toByteArray());
                String previous=src.optString("latest");
                src.put("fresh",!item[1].equals(previous)||src.optBoolean("fresh")).put("latest",item[1]).put("label",item[0]).put("status","Checked "+android.text.format.DateFormat.format("HH:mm",System.currentTimeMillis()));
                if(engine.get("sources",id)==null)return;
                if(!item[1].equals(previous)&&src.optBoolean("auto"))enqueue(item[0],item[1]);
            }catch(Exception e){src.put("status","Feed unavailable or no compatible enclosure");}
            synchronized(this){
                JSONObject existing=engine.get("sources",id);
                if(existing!=null){
                    if(existing.optString("latest").equals(src.optString("latest")))src.put("fresh",existing.optBoolean("fresh"));
                    engine.put("sources",id,src.put("checkedAt",System.currentTimeMillis()));
                }
            }
        }catch(Exception ignored){}
    }
    String[] parse(byte[] xml)throws Exception{
        XmlPullParser p=Xml.newPullParser();p.setInput(new ByteArrayInputStream(xml),null);
        boolean entry=false;String title="",url="";
        for(int ev=p.getEventType();ev!=XmlPullParser.END_DOCUMENT;ev=p.next()){
            String tag=p.getName();
            if(ev==XmlPullParser.START_TAG){
                if("item".equals(tag)||"entry".equals(tag)){entry=true;title="";url="";}
                else if(entry&&"title".equals(tag))title=p.nextText();
                else if(entry&&"enclosure".equals(tag))url=p.getAttributeValue(null,"url");
                else if(entry&&"link".equals(tag)&&"enclosure".equals(p.getAttributeValue(null,"rel")))url=p.getAttributeValue(null,"href");
            }else if(ev==XmlPullParser.END_TAG&&("item".equals(tag)||"entry".equals(tag))){
                entry=false;
                try{validate(url);fileName(title,url);return new String[]{title,url};}catch(Exception unsupported){}
            }
        }
        throw new IOException("No enclosure");
    }
    void state(JSONObject j,String state)throws Exception{
        j.put("state",state);engine.put("jobs",j.getString("id"),j);
    }
    void drain(){
        try{
            for(JSONObject j:engine.all("jobs")){
                if(!enabled)break;
                if(!j.optString("state").equals("Queued"))continue;
                String id=j.getString("id");active=id;
                JSONObject current=engine.get("jobs",id);
                if(cancelled.contains(id)||current==null||!"Queued".equals(current.optString("state"))){active="";continue;}
                File temp=new File(engine.vault,id+".part");
                try{
                    state(j,"Downloading");
                    String url=j.getString("url");
                    InputStream stream;
                    long size=-1;
                    if(url.startsWith("demo:")){
                        String file=url.substring(5);
                        if(file.equals("clip.mp4")||file.equals("anime.mp4"))file="story.mp4";
                        if(file.equals("dual.mp4")){
                            int fixture=engine.app.getResources().getIdentifier("dual","raw",engine.app.getPackageName());
                            if(fixture==0)throw new IOException("Playback test media is not installed");
                            stream=engine.app.getResources().openRawResource(fixture);
                        }else stream=engine.app.getAssets().open(file);
                        size=stream.available();
                    }else{
                        HttpURLConnection c=open(url);size=c.getContentLengthLong();
                        if(c.getContentType()!=null&&c.getContentType().startsWith("text/html"))throw new IOException("HTML page, not media");
                        stream=TransferMeter.provider(c.getInputStream());
                    }
                    long count=0,last=0;
                    try(InputStream in=stream;FileOutputStream out=new FileOutputStream(temp)){
                        if(size>engine.vault.getUsableSpace()-250000000L)throw new IOException("Not enough space");
                        j.put("total",size);
                        byte[] buf=new byte[65536];int n;
                        while((n=in.read(buf))!=-1){
                            if(cancelled.contains(id)||!enabled)throw new InterruptedIOException();
                            out.write(buf,0,n);count+=n;
                            if(System.currentTimeMillis()-last>900){
                                if(engine.vault.getUsableSpace()<250000000L)throw new IOException("Low storage");
                                last=System.currentTimeMillis();state(j.put("bytes",count),"Downloading");
                            }
                        }
                    }
                    if(count==0||(size>=0&&count!=size))throw new IOException("Incomplete file");
                    if(cancelled.contains(id))throw new InterruptedIOException();
                    if(!temp.renameTo(new File(engine.vault,id+"_"+j.getString("file"))))throw new IOException("Save failed");
                    state(j.put("bytes",count),"Ready");engine.afterImport();
                }catch(Exception e){
                    temp.delete();
                    state(j,cancelled.contains(id)?"Cancelled":!enabled?"Queued":"Failed · "+e.getClass().getSimpleName());
                }finally{if(connection!=null)connection.disconnect();connection=null;active="";}
            }
        }catch(Exception ignored){}
    }
}
