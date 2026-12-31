package app.allforone.host;

import android.content.Context;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.regex.*;
import java.util.concurrent.*;
import fi.iki.elonen.NanoHTTPD.Response;
import static fi.iki.elonen.NanoHTTPD.*;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;

// One opaque, phone-only playback ticket. No descriptor URLs or credentials in GET requests.
abstract class NativeMedia implements Closeable {
    static volatile NativeMedia current;
    private static final ScheduledExecutorService timer=Executors.newSingleThreadScheduledExecutor();
    static { timer.scheduleWithFixedDelay(()->{
        NativeMedia m=current;
        if(m!=null&&now()-m.touched>180000)stop(m.ticket);
    },30,30,TimeUnit.SECONDS); }
    static long now(){return android.os.SystemClock.elapsedRealtime();}
    volatile long touched=now();
    volatile boolean stopped;
    final String ticket=UUID.randomUUID().toString();
    long size;
    String name,mime;
    abstract int readAt(long offset,byte[] b,int off,int n)throws Exception;
    static String type(String name){
        String s=name.toLowerCase(Locale.ROOT);
        if(s.endsWith(".mp4")||s.endsWith(".m4v"))return "video/mp4";
        if(s.endsWith(".webm"))return "video/webm";
        if(s.endsWith(".mp3"))return "audio/mpeg";
        if(s.endsWith(".m4a"))return "audio/mp4";
        if(s.endsWith(".ogg"))return "audio/ogg";
        return null;
    }
    static byte[] descriptor(String link)throws Exception{
        URL u=Sources.validate(link);
        if(u.getPort()!=-1&&u.getPort()!=443)throw new IOException();
        HttpURLConnection c=Sources.request(link,null,null,null);
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];
            for(int n;(n=in.read(buf))!=-1;){
                if(out.size()+n>4194304)throw new IOException();
                out.write(buf,0,n);
            }
            return out.toByteArray();
        }finally{c.disconnect();}
    }
    static synchronized void stop(String id){
        NativeMedia m=current;
        if(m!=null&&(id==null||m.ticket.equals(id))){
            current=null;m.stopped=true;
            try{m.close();}catch(Exception ignored){}
        }
    }
    static synchronized JSONObject action(Context context,JSONObject data)throws Exception{
        if(data.has("stop")){stop(data.getString("stop"));return new JSONObject();}
        String mode=data.getString("mode"),url=data.getString("url").trim();
        boolean news=mode.equals("NZB");
        if(!news&&!mode.equals("Torrent"))throw new IOException();
        boolean magnet=!news&&url.startsWith("magnet:");
        if(!ReleaseIndex.valid(url,!news))throw new IOException();
        stop(null);
        byte[] bytes=magnet?null:descriptor(url);
        NativeMedia media=news?new NewsMedia():new PeerMedia();
        try{
            if(news)((NewsMedia)media).start(bytes,data);
            else {
                PeerMedia peer=(PeerMedia)media;
                peer.selection=data.optString("selection","");
                peer.start(context,bytes,magnet?url:null,null);
            }
            return publish(media);
        }catch(Exception|LinkageError e){media.close();throw e;}
    }
    static JSONObject publish(NativeMedia m)throws Exception{
        if(m.size<=0||m.mime==null)throw new IOException();
        m.touched=now();current=m;
        return new JSONObject().put("title",m.name).put("type",m.mime.startsWith("audio")?"audio":"video")
            .put("external",true).put("nativeId",m.ticket).put("src","/native/"+m.ticket);
    }
    static Response stream(Hub h,String path,String range,boolean head)throws Exception{
        NativeMedia m=current;
        if(m==null||!path.equals("/native/"+m.ticket))return h.error(NOT_FOUND,"Session ended.");
        long start=0,end=m.size-1;
        if(range!=null){
            Matcher r=Nexus.REQUEST.matcher(range);
            if(!r.matches()||range.equals("bytes=-"))return invalid(m.size);
            if(r.group(1).isEmpty())start=Math.max(0,m.size-Long.parseLong(r.group(2)));
            else{
                start=Long.parseLong(r.group(1));
                if(!r.group(2).isEmpty())end=Math.min(end,Long.parseLong(r.group(2)));
            }
            if(start>end)return invalid(m.size);
        }
        final long first=start,last=end;
        m.touched=now();
        InputStream body=new InputStream(){
            long pos=first;
            public int read()throws IOException{byte[] a=new byte[1];return read(a,0,1)<0?-1:a[0]&255;}
            public int read(byte[] b,int off,int len)throws IOException{
                if(len==0)return 0;
                if(pos>last)return -1;
                if(m.stopped)throw new IOException();
                m.touched=now();
                try{
                    int count=m.readAt(pos,b,off,(int)Math.min(last-pos+1,len));
                    if(count<=0)throw new EOFException();
                    pos+=count;return count;
                }catch(Exception e){throw new IOException("Media unavailable");}
            }
        };
        Response r=newFixedLengthResponse(range==null?OK:PARTIAL_CONTENT,m.mime,body,last-first+1);
        r.addHeader("Accept-Ranges","bytes");
        if(range!=null)r.addHeader("Content-Range","bytes "+first+"-"+last+"/"+m.size);
        return r;
    }
    static Response invalid(long size){
        Response r=newFixedLengthResponse(RANGE_NOT_SATISFIABLE,"text/plain","");
        r.addHeader("Content-Range","bytes */"+size);return r;
    }
}
