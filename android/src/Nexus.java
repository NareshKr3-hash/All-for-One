package app.allforone.host;
import android.content.Context;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.regex.*;
import java.nio.charset.StandardCharsets;
import fi.iki.elonen.NanoHTTPD;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;
/** The HTTP interface accepts catalogue keys only. The client never supplies a fetch URL. */
final class Nexus {
    private final LinkedHashMap<String,Live.Pick> entries=new LinkedHashMap<>(64,.75f,true);
    private final Map<String,Stamp> stamps=Collections.synchronizedMap(new LinkedHashMap<String,Stamp>(){
        protected boolean removeEldestEntry(Map.Entry<String,Stamp> e){return size()>300;}
    });
    static class Stamp {
        final long size,time=android.os.SystemClock.elapsedRealtime();
        final String type,token,etag;
        Stamp(long n,String t,String id,String e){etag=e;size=n;type=t;token=id;}
    }
    final Context app;
    Nexus(Context app){this.app=app.getApplicationContext();}
    synchronized Live.Pick remember(Live.Pick pick){
        Live.Pick known=entries.get(pick.key);
        if(known!=null&&known.urls!=null&&known.rankedAt>0&&android.os.SystemClock.elapsedRealtime()-known.rankedAt<180000)
            return known;
        entries.put(pick.key,pick);
        while(entries.size()>600)entries.remove(entries.keySet().iterator().next());
        return pick;
    }
    synchronized Live.Pick lookup(String key){return entries.get(key);}
    static final Pattern REQUEST=Pattern.compile("bytes=(\\d{0,18})-(\\d{0,18})");
    static final Pattern CONTENT=Pattern.compile("bytes (\\d+)-(\\d+)/(\\d+)");
    static final class Origin extends FilterInputStream {
        final HttpURLConnection connection;
        final String mime,range;
        final long length;
        Origin(HttpURLConnection c,String type,String contentRange,long bytes)throws IOException{
            super(new PushbackInputStream(TransferMeter.provider(c.getInputStream())));
            connection=c;mime=type;range=contentRange;length=bytes;
        }
        void prime()throws IOException{
            int b=in.read();
            if(b<0)throw new EOFException();
            ((PushbackInputStream)in).unread(b);
        }
        public void close()throws IOException{try{super.close();}finally{connection.disconnect();}}
    }
    static boolean trusted(String host){
        return host.endsWith(".media.ccc.de")||host.equals("media.ccc.de")||host.equals("images-assets.nasa.gov")||host.equals("upload.wikimedia.org")||host.equals("thumb.wikimedia.org")||
            host.equals("archive.org")||host.endsWith(".archive.org");
    }
    Origin open(String key,int page,String range)throws Exception{
        Live.Pick row=lookup(key);
        if(row==null)throw new FileNotFoundException();
        return fetch(row,row.resolve()[row.active],page,range);
    }
    Origin fetch(Live.Pick row,String src,int page,String range)throws Exception{
        return fetch(row,src,page,range,false);
    }
    Origin fetch(Live.Pick row,String src,int page,String range,boolean racing)throws Exception{
        boolean image=row.pages>0;
        if(page<1||page>Math.max(1,row.pages))throw new FileNotFoundException();
        if(row.scans!=null){
            String width=src.endsWith("/330")?"330":"500";
            src=row.scans[page-1].replace("/max/","/"+width+",/");
        }
        URL url=new URL(src.replace("{page}",String.valueOf(page)));
        Matcher request=REQUEST.matcher(range==null?"":range);
        if(range!=null&&(!request.matches()||range.equals("bytes=-")))throw new IOException("range");
        int retries=0;
        for(int attempt=0;attempt<7;attempt++){
            if(!"https".equals(url.getProtocol())||Guard.blocked(url.getHost())||!(trusted(url.getHost())||SourceDiscovery.valid(src)&&url.toString().equals(src))||url.getUserInfo()!=null||
                (url.getPort()!=-1&&url.getPort()!=443))throw new IOException("origin");
            HttpURLConnection c=(HttpURLConnection)url.openConnection();
            boolean handedOff=false;
            try{
                c.setInstanceFollowRedirects(false);c.setUseCaches(false);
                boolean quick=racing||(row.provider.equals(Collections130.SHOWS)&&row.urls!=null&&row.urls.length>1&&src.equals(row.urls[0]));
                c.setConnectTimeout(quick?5500:12000);c.setReadTimeout(quick?8000:20000);
                c.setRequestProperty("User-Agent","AllForOneAndroid/4.4.0 (personal media reader)");
                c.setRequestProperty("Accept-Encoding","identity");
                if(range!=null)c.setRequestProperty("Range",range);
                int code=c.getResponseCode();
                if(code==429||code==503){
                    int wait=c.getHeaderFieldInt("Retry-After",3);
                    if(wait>8||retries++>=2)throw new IOException("busy");
                    c.disconnect();
                    Thread.sleep(1000L*Math.max(wait,2*retries));
                    continue;
                }
                if(code>=300&&code<400&&c.getHeaderField("Location")!=null){
                    if(SourceDiscovery.valid(src))throw new IOException("redirect");
                    url=new URL(url,c.getHeaderField("Location"));continue;
                }
                if(code==416)throw new IOException("range");
                if(code!=200&&code!=206)throw new IOException("HTTP "+code);
                String type=String.valueOf(c.getContentType()).split(";")[0].trim().toLowerCase(Locale.ROOT);
                if(type.equals("application/ogg")&&row.kind.equals("Music"))type="audio/ogg";
                if(image?!type.equals("image/jpeg"):row.kind.equals("Music")?
                    !type.startsWith("audio/"):!type.startsWith("video/"))throw new IOException("format");
                long bytes=c.getContentLengthLong();
                String cr=null;
                if(code==206){
                    cr=c.getHeaderField("Content-Range");
                    Matcher m=CONTENT.matcher(String.valueOf(cr));
                    if(range==null||!m.matches())throw new IOException("range");
                    long start=Long.parseLong(m.group(1)),end=Long.parseLong(m.group(2)),size=Long.parseLong(m.group(3));
                    long first=request.group(1).isEmpty()?Math.max(0,size-Long.parseLong(request.group(2))):Long.parseLong(request.group(1));
                    long last=request.group(1).isEmpty()||request.group(2).isEmpty()?size-1:Math.min(size-1,Long.parseLong(request.group(2)));
                    if(start!=first||end!=last||end<start||(bytes>=0&&bytes!=end-start+1))throw new IOException("range");
                    bytes=end-start+1;
                }else if(range!=null&&!range.equals("bytes=0-"))throw new IOException("range");
                Origin data=new Origin(c,type,cr,bytes);
                handedOff=true;
                return data;
            }catch(java.net.SocketTimeoutException timeout){
                if(racing||retries++>0||attempt>=6)throw timeout;
            }finally{if(!handedOff)c.disconnect();}
        }
        throw new IOException("redirects");
    }
    // Explicit, bounded warm-up. Use the same edition and cache path as normal playback.
    private final java.util.concurrent.Semaphore preparing=new java.util.concurrent.Semaphore(1);
    JSONObject prepare(String key)throws Exception{
        if(Thermal.level()>0)return new JSONObject().put("bytes",0).put("deferred",true);
        Live.Pick p=lookup(key);
        if(p==null||!AfoIndex.get(app).source(p.provider).enabled||p.kind.equals("Manga")||!preparing.tryAcquire())
            throw new IOException();
        try{
            Providers.rank(app,p);
            String src=p.urls[p.active];
            String id=Engine.id(p.key+"#"+src+"#1");
            int target=8*Rolling.BLOCK;
            try(NanoHTTPD.Response r=deliver(p,src,1,"bytes=0-"+(target-1),false)){
                Stamp s=stamps.get(id);
                if(s==null||s.etag==null||!s.etag.startsWith("\"")||r.getStatus()!=PARTIAL_CONTENT)throw new IOException();
                int wanted=(int)Math.min(s.size,target);
                byte[] buf=new byte[16384];
                for(int remaining=wanted;remaining>0;){
                    if(Thermal.level()>0)throw new IOException("Warm-up deferred");
                    int count=r.getData().read(buf,0,Math.min(remaining,buf.length));
                    if(count<1)throw new EOFException();
                    remaining-=count;
                }
                try(InputStream check=Hub.cache.replay(s.token,0,wanted-1)){
                    if(check==null||!src.equals(p.urls[p.active]))throw new IOException();
                }
                return new JSONObject().put("bytes",wanted);
            }
        }finally{preparing.release();}
    }
    NanoHTTPD.Response serve(Hub hub,String path,String range,boolean head){
        if(path.equals("/nexus"))return hub.json(OK,"[]");
        String[] parts=path.substring(7).split("/");
        Live.Pick pick=parts.length>0?lookup(parts[0]):null;
        if(parts.length>3||pick==null||!AfoIndex.get(app).source(pick.provider).enabled)return hub.error(NOT_FOUND,"Search again for this title.");
        try{
            int page=parts.length>=2?Integer.parseInt(parts[1]):1;
            String[] urls=pick.resolve();
            int index=parts.length==3?Integer.parseInt(parts[2]):pick.active;
            if(index<0||index>=urls.length||page<1||page>Math.max(1,pick.pages))return hub.error(NOT_FOUND,"Edition unavailable.");
            boolean initial=range==null||range.startsWith("bytes=0-");
            for(int i=index;i<urls.length;i++){
                long began=android.os.SystemClock.elapsedRealtime();
                try{
                    NanoHTTPD.Response response=deliver(pick,urls[i],page,range,head);
                    if(!"hit".equals(response.getHeader("X-AFO-Cache")))Providers.observed(urls[i],android.os.SystemClock.elapsedRealtime()-began,true);
                    if(parts.length<3)pick.active=i;
                    response.addHeader("X-AFO-Edition",String.valueOf(i));
                    response.addHeader("X-AFO-Choices",String.valueOf(urls.length));
                    return response;
                }catch(IOException bad){
                    Providers.observed(urls[i],android.os.SystemClock.elapsedRealtime()-began,false);
                    if(!initial||"range".equals(bad.getMessage())||"busy".equals(bad.getMessage())||i==urls.length-1)throw bad;
                    android.util.Log.i("AfoNexus","Trying alternate edition "+(i+1));
                }
            }
        }catch(Exception e){
            if("range".equals(e.getMessage()))return hub.error(RANGE_NOT_SATISFIABLE,"Range unavailable");
            android.util.Log.i("AfoNexus",pick.key+" "+e.getClass().getSimpleName());
        }
        return hub.error(SERVICE_UNAVAILABLE,"Provider busy or no compatible edition. Try another result.");
    }
    NanoHTTPD.Response deliver(Live.Pick pick,String src,int page,String range,boolean head)throws Exception{
        String id=Engine.id(pick.key+"#"+src+"#"+page);
        Stamp prior=stamps.get(id);
        if(prior!=null&&android.os.SystemClock.elapsedRealtime()-prior.time<300000){
            long a=0,b=prior.size-1;
            if(range!=null){
                Matcher m=REQUEST.matcher(range);
                if(!m.matches()||range.equals("bytes=-"))throw new IOException("range");
                if(m.group(1).isEmpty())a=Math.max(0,prior.size-Long.parseLong(m.group(2)));
                else{
                    a=Long.parseLong(m.group(1));
                    if(!m.group(2).isEmpty())b=Math.min(b,Long.parseLong(m.group(2)));
                }
            }
            InputStream hit=Hub.cache.replay(prior.token,a,b);
            if(hit!=null){
                NanoHTTPD.Response result=NanoHTTPD.newFixedLengthResponse(range==null?OK:PARTIAL_CONTENT,prior.type,hit,b-a+1);
                if(range!=null)result.addHeader("Content-Range","bytes "+a+"-"+b+"/"+prior.size);
                result.addHeader("Accept-Ranges","bytes");result.addHeader("X-AFO-Cache","hit");return result;
            }
        }
        if(!head&&"bytes=0-".equals(range)&&prior!=null&&android.os.SystemClock.elapsedRealtime()-prior.time<300000){
            NanoHTTPD.Response cached=Startup.replay(this,pick,src,page,prior);
            if(cached!=null)return cached;
        }
        Origin stream=head?fetch(pick,src,page,range):Startup.open(this,pick,src,page,range);
        String type=stream.mime;
        long total=stream.length,first=0;
        if(stream.range!=null){
            Matcher m=CONTENT.matcher(stream.range);
            if(m.matches()){first=Long.parseLong(m.group(1));total=Long.parseLong(m.group(3));}
        }
        InputStream body=stream;
        String validator=stream.connection.getHeaderField("ETag");
        if(validator==null)validator=stream.connection.getHeaderField("Last-Modified");
        if(total>0&&validator!=null&&!head){
            Stamp stamp=new Stamp(total,type,id+":"+validator+":"+total,stream.connection.getHeaderField("ETag"));
            stamps.put(id,stamp);
            final String etag=stream.connection.getHeaderField("ETag");
            final long expectedSize=total;
            if(stream.length>0&&pick.pages==0&&etag!=null&&etag.startsWith("\"")&&etag.endsWith("\"")&&
                    (stream.range!=null||"bytes".equalsIgnoreCase(stream.connection.getHeaderField("Accept-Ranges")))){
                body=new ResumableBody(stream,first,stream.length,(start,end)->{
                    try{
                        Origin next=Startup.open(this,pick,src,page,"bytes="+start+"-"+end);
                        if(!etag.equals(next.connection.getHeaderField("ETag"))||!type.equals(next.mime)||
                           !("bytes "+start+"-"+end+"/"+expectedSize).equals(next.range)){
                            next.close();
                            throw new IOException("Media changed. Reopen the title.");
                        }
                        return next;
                    }catch(IOException e){throw e;}
                    catch(Exception e){throw new IOException(e);}
                });
            }
            body=Hub.cache.capture(body,stamp.token,first,total);
        }
        // Read small explicit ranges fully before committing a partial response.
        if(!head&&stream.range!=null&&stream.length>0&&stream.length<=65536){
            try(InputStream part=body){
                body=new java.io.ByteArrayInputStream(Rolling.exact(part,(int)stream.length));
            }
        }
        NanoHTTPD.Response.Status status=stream.range==null?OK:PARTIAL_CONTENT;
        NanoHTTPD.Response response=stream.length<0?NanoHTTPD.newChunkedResponse(status,type,body):
            NanoHTTPD.newFixedLengthResponse(status,type,body,stream.length);
        response.addHeader("X-AFO-Cache","origin");
        response.addHeader("X-AFO-Origin",stream.connection.getURL().getHost());
        if(stream.range!=null)response.addHeader("Content-Range",stream.range);
        if(stream.range!=null||"bytes".equals(stream.connection.getHeaderField("Accept-Ranges")))response.addHeader("Accept-Ranges","bytes");
        if(head)stream.close();
        return response;
    }
}
