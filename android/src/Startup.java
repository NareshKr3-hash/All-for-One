package app.allforone.host;

import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;
import static fi.iki.elonen.NanoHTTPD.*;

final class Startup {
    private static final ExecutorService workers=Executors.newFixedThreadPool(4);
    private static final Semaphore slots=new Semaphore(2);

    // Only take hostnames advertised as usable for this exact public item.
    static void mirrors(Live.Pick pick,JSONObject data){
        JSONArray files=data.optJSONArray("files");
        if(files!=null&&pick.archiveId.matches("[A-Za-z0-9_.-]+")){
            String name=pick.archiveId+"_archive.torrent";
            for(int i=0;i<files.length();i++){
                JSONObject f=files.optJSONObject(i);
                if(f!=null&&name.equals(f.optString("name"))&&!f.optBoolean("private"))
                    pick.torrent="https://archive.org/download/"+pick.archiveId+"/"+name;
            }
        }
        JSONArray servers=data.optJSONArray("workable_servers");
        String dir=data.optString("dir","");
        if(servers==null||!dir.matches("/[0-9]+/items/[A-Za-z0-9_.-]+")||!dir.endsWith("/"+pick.archiveId))return;
        for(int i=0;i<servers.length()&&pick.bases.size()<2;i++){
            String h=servers.optString(i);
            if(h.matches("[a-z]{2}[0-9]{3,10}\\.[a-z]{2}\\.archive\\.org"))
                pick.bases.add("https://"+h+dir+"/");
        }
    }
    static Nexus.Origin open(Nexus n,Live.Pick p,String src,int page,String range)throws Exception{
        String prefix="https://archive.org/download/"+p.archiveId+"/";
        if(p.pages>0)return n.fetch(p,src,page,range);
        List<String> urls=new ArrayList<>();
        // Keep the original trusted-host checks even when the CDN redirects outside the allowlist.
        if(p.provider.equals(Collections130.SHOWS)&&src.startsWith("https://cdn.media.ccc.de/")){
            urls.add(src.replace("https://cdn.media.ccc.de/","https://ffmuc.media.ccc.de/"));
            urls.add(src);
        }else if(src.startsWith(prefix)){
            for(String base:p.bases)urls.add(base+src.substring(prefix.length()));
        }
        // A single mirror often equals the redirect target. Avoid racing it against itself.
        if(urls.isEmpty())return n.fetch(p,src,page,range);
        if(Thermal.level()>0){
            // Use one connection at a time while hot. Keep alternate origins on failure.
            for(String url:urls){
                try{return n.fetch(p,url,page,range,true);}
                catch(IOException unavailable){if(url.equals(src))throw unavailable;}
            }
            return n.fetch(p,src,page,range);
        }
        if(!slots.tryAcquire())return n.fetch(p,src,page,range);
        BlockingQueue<Nexus.Origin> ready=new LinkedBlockingQueue<>();
        AtomicBoolean closed=new AtomicBoolean();
        CountDownLatch ended=new CountDownLatch(urls.size());
        try{
            for(int i=0;i<urls.size();i++){
                final String u=urls.get(i);
                final int delay=i*220;
                workers.submit(()->{
                    Nexus.Origin result=null;
                    try{
                        if(delay>0)Thread.sleep(delay);
                        if(closed.get())return;
                        result=n.fetch(p,u,page,range,true);
                        result.prime();
                        synchronized(ready){
                            if(!closed.get()){ready.offer(result);result=null;}
                        }
                    }catch(Exception ignored){}
                    finally{ended.countDown();close(result);}
                });
            }
            long end=android.os.SystemClock.elapsedRealtime()+8500;
            while(android.os.SystemClock.elapsedRealtime()<end){
                Nexus.Origin result=ready.poll(150,TimeUnit.MILLISECONDS);
                if(result!=null)return result;
                if(ended.getCount()==0&&ready.isEmpty())break;
            }
        }finally{
            synchronized(ready){closed.set(true);}
            Nexus.Origin unused;
            while((unused=ready.poll())!=null)close(unused);
            slots.release();
        }
        return n.fetch(p,src,page,range);
    }
    static void close(InputStream stream){if(stream!=null)try{stream.close();}catch(IOException ignored){}}

    // Send contiguous cached bytes immediately. Resume only the identical representation.
    static Response replay(Nexus n,Live.Pick p,String src,int page,Nexus.Stamp stamp)throws Exception{
        if(stamp.etag==null||!stamp.etag.startsWith("\"")||stamp.size<=Rolling.BLOCK||p.pages!=0)return null;
        Rolling.Prefix cached=Hub.cache.prefix(stamp.token,stamp.size);
        if(cached==null)return null;
        final long first=cached.length;
        // Connect while the browser is consuming the cached opening bytes.
        final java.util.concurrent.atomic.AtomicBoolean abandoned=new java.util.concurrent.atomic.AtomicBoolean();
        final CompletableFuture<Nexus.Origin> resume=new CompletableFuture<>();
        if(Thermal.level()<2&&slots.tryAcquire()){
            workers.execute(()->{
                Nexus.Origin tail=null;
                try{
                    if(!abandoned.get())tail=n.fetch(p,src,page,"bytes="+first+"-");
                    if(!resume.complete(tail))Startup.close(tail);
                }catch(Exception e){resume.complete(null);}
                finally{slots.release();}
            });
        }else resume.complete(null);
        InputStream body=new FilterInputStream(cached){
            boolean prefix=true;
            public void close()throws IOException{
                abandoned.set(true);
                if(prefix)resume.thenAccept(Startup::close);
                super.close();
            }
            public int read()throws IOException{
                byte[] b=new byte[1];return read(b,0,1)<0?-1:b[0]&255;
            }
            public int read(byte[] b,int off,int len)throws IOException{
                int read=super.read(b,off,len);
                if(read!=-1||!prefix)return read;
                prefix=false;in.close();
                try{
                    Nexus.Origin tail;
                    try{tail=resume.get(4,TimeUnit.SECONDS);}
                    catch(Exception unavailable){resume.thenAccept(Startup::close);tail=null;}
                    if(tail==null)tail=open(n,p,src,page,"bytes="+first+"-");
                    if(!stamp.etag.equals(tail.connection.getHeaderField("ETag"))||
                       !stamp.type.equals(tail.mime)||!("bytes "+first+"-"+(stamp.size-1)+"/"+stamp.size).equals(tail.range)){
                        tail.close();throw new IOException("Edition changed");
                    }
                    in=Hub.cache.capture(tail,stamp.token,first,stamp.size);
                }catch(Exception e){throw new IOException("Could not resume cached stream",e);}
                return super.read(b,off,len);
            }
        };
        Response r=newFixedLengthResponse(Response.Status.PARTIAL_CONTENT,stamp.type,body,stamp.size);
        r.addHeader("Content-Range","bytes 0-"+(stamp.size-1)+"/"+stamp.size);
        r.addHeader("X-AFO-Cache","prefix");r.addHeader("X-AFO-Prefix",String.valueOf(first));
        r.addHeader("Accept-Ranges","bytes");return r;
    }
}
