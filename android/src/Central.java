package app.allforone.host;

import java.io.*;
import java.net.*;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.UUID;
import javax.net.ssl.*;
import android.util.Base64;
import fi.iki.elonen.NanoHTTPD;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;
import org.json.*;

final class Central {
    static final String gate=UUID.randomUUID().toString();
    static volatile Central current;
    final String code,url,token;
    final SSLSocketFactory sockets;
    Central(String value)throws Exception{
        code=value.trim();
        String[] fields=code.split("\\|",-1);
        if(fields.length!=4||!fields[0].equals("AFO28")||!fields[1].matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}")||
            !fields[3].matches("[0-9a-f]{64}")||code.length()>4096)throw new IOException();
        InetAddress ip=InetAddress.getByName(fields[1]);
        if(!ip.isSiteLocalAddress()&&!ip.isLoopbackAddress())throw new IOException();
        url="https://"+ip.getHostAddress()+":8843";
        token=fields[3];
        X509Certificate cert=(X509Certificate)CertificateFactory.getInstance("X.509").generateCertificate(
            new ByteArrayInputStream(Base64.decode(fields[2],Base64.DEFAULT)));
        cert.checkValidity();
        KeyStore store=KeyStore.getInstance(KeyStore.getDefaultType());
        store.load(null,null);store.setCertificateEntry("central",cert);
        TrustManagerFactory tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        tm.init(store);
        SSLContext ssl=SSLContext.getInstance("TLS");
        ssl.init(null,tm.getTrustManagers(),null);
        sockets=ssl.getSocketFactory();
    }
    HttpsURLConnection open(String path,String range,boolean head)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(url+path).openConnection(Proxy.NO_PROXY);
        c.setSSLSocketFactory(sockets);
        c.setInstanceFollowRedirects(false);c.setUseCaches(false);
        c.setConnectTimeout(3500);c.setReadTimeout(18000);
        if(!path.equals("/join-phone"))c.setRequestProperty("Authorization","Bearer "+token);
        c.setRequestProperty("Accept-Encoding","identity");
        if(head)c.setRequestMethod("HEAD");
        if(range!=null&&range.matches("bytes=[0-9]{0,18}-[0-9]{0,18}"))c.setRequestProperty("Range",range);
        return c;
    }
    static synchronized Central saved(Hub hub)throws Exception{
        if(current==null){
            String code=hub.prefs.getString("central280","");
            if(code.length()>0)current=new Central(code);
        }
        return current;
    }
    static Central enroll(Hub hub,String input)throws Exception{
        if(!input.matches("[0-9]{8}"))return new Central(input);
        X509Certificate cert=app.allforone.link.PhoneClient.legacyCertificate(hub.context);
        if(cert==null)throw new java.io.FileNotFoundException();
        String prefix="AFO28|"+app.allforone.link.PhoneClient.legacyAddress(cert)+"|"+
            Base64.encodeToString(cert.getEncoded(),Base64.NO_WRAP)+"|";
        Central endpoint=new Central(prefix+"0000000000000000000000000000000000000000000000000000000000000000");
        HttpsURLConnection c=endpoint.open("/join-phone",null,false);
        try{
            byte[] body=new JSONObject().put("code",input).put("name","Android · "+android.os.Build.MODEL).toString().getBytes("UTF-8");
            c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");
            c.setDoOutput(true);c.setFixedLengthStreamingMode(body.length);
            try(OutputStream out=c.getOutputStream()){out.write(body);}
            if(c.getResponseCode()!=200)throw new IOException();
            try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] b=new byte[512];int n;
                while((n=in.read(b))!=-1){buf.write(b,0,n);if(buf.size()>2048)throw new IOException();}
                return new Central(prefix+new JSONObject(buf.toString("UTF-8")).getString("token"));
            }
        }finally{c.disconnect();}
    }
    static NanoHTTPD.Response handle(Hub hub,JSONObject data){
        try{
            String op=data.optString("op","list");
            if(op.equals("forget")){
                synchronized(Central.class){hub.prefs.edit().remove("central280").apply();current=null;}
                return hub.json(OK,"{}");
            }
            boolean pair=op.equals("pair");
            Central server=pair?enroll(hub,data.getString("code").trim()):saved(hub);
            boolean online=op.equals("online");
            if(op.equals("address")&&server!=null)return hub.json(OK,new JSONObject().put("address",server.url+"/tv"));
            if(server==null)return online?hub.error(SERVICE_UNAVAILABLE,"Pair Central first."):hub.json(OK,"{}");
            HttpsURLConnection c=server.open(online?"/online":"/catalog",null,false);
            if(online){
                JSONObject request=new JSONObject();
                for(String k:new String[]{"action","term","kind","provider","offset","item"})
                    if(data.has(k))request.put(k,data.get(k));
                byte[] payload=request.toString().getBytes("UTF-8");
                if(payload.length>32768)throw new IOException();
                c.setRequestMethod("POST");
                c.setRequestProperty("Content-Type","application/json");
                c.setDoOutput(true);c.setFixedLengthStreamingMode(payload.length);
                try(OutputStream out=c.getOutputStream()){out.write(payload);}
            }
            JSONObject body;
            if(c.getResponseCode()!=200){c.disconnect();throw new IOException();}
            try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] part=new byte[16384];
                for(int n;(n=in.read(part))!=-1;){
                    if(buf.size()+n>8*1024*1024)throw new IOException();
                    buf.write(part,0,n);
                }
                body=new JSONObject(buf.toString("UTF-8"));
            }
            if(online){
                if(server!=current)throw new IOException();
                return hub.json(OK,body);
            }
            body.getJSONArray("rows");body.getString("name");
            synchronized(Central.class){
                if(pair){hub.prefs.edit().putString("central280",server.code).apply();current=server;}
                if(server!=current)throw new IOException();
            }
            return hub.json(OK,body);
        }catch(Exception e){
            if(e instanceof java.io.FileNotFoundException&&"pair".equals(data.optString("op")))
                return hub.error(SERVICE_UNAVAILABLE,"Open Connect to server from Home and enter the address shown on your host.");
            if("online".equals(data.optString("op")))return hub.error(SERVICE_UNAVAILABLE,"Central provider unavailable.");
            return hub.error(SERVICE_UNAVAILABLE,"Cannot reach AFO Central. Check Wi-Fi, the pairing code and the server.");
        }
    }
    private static final java.util.regex.Pattern SPAN=java.util.regex.Pattern.compile("bytes ([0-9]{1,18})-([0-9]{1,18})/([0-9]{1,18})");
    // Recover only managed local video with a stable file revision. A new connection
    // must authenticate again and return the exact outstanding bytes of that revision.
    InputStream video(HttpsURLConnection c,String path,int status,String type,long size)throws Exception{
        String revision=c.getHeaderField("X-AFO-Revision");
        if(size<=0||!type.startsWith("video/")||revision==null||!revision.matches("[0-9a-f]{64}"))return c.getInputStream();
        long offset=0,total=size;
        if(status==206){
            java.util.regex.Matcher m=SPAN.matcher(String.valueOf(c.getHeaderField("Content-Range")));
            if(!m.matches()){c.disconnect();throw new IOException("Missing range");}
            offset=Long.parseLong(m.group(1));
            long last=Long.parseLong(m.group(2));
            total=Long.parseLong(m.group(3));
            if(offset>last||last>=total||last-offset+1!=size){c.disconnect();throw new IOException("Inconsistent range");}
        }
        final long fileLength=total;
        return new ResumableBody(c.getInputStream(),offset,size,(first,last)->{
            HttpsURLConnection retry=null;
            try{
                retry=open(path,"bytes="+first+"-"+last,false);
                if(retry.getResponseCode()!=206||!revision.equals(retry.getHeaderField("X-AFO-Revision"))||
                   !type.equals(retry.getContentType())||retry.getContentLengthLong()!=last-first+1||
                   !("bytes "+first+"-"+last+"/"+fileLength).equals(retry.getHeaderField("Content-Range")))
                    throw new IOException("Video changed or unavailable");
                return retry.getInputStream();
            }catch(Exception e){
                if(retry!=null)retry.disconnect();
                throw new IOException("Cannot resume video",e);
            }
        });
    }
    static NanoHTTPD.Response media(Hub hub,String path,String range,boolean head){
        try{
            Central server=saved(hub);
            if(server==null||!path.matches("/central/[a-f0-9]{32}"))return hub.error(NOT_FOUND,"Refresh Central.");
            HttpsURLConnection c=server.open(path,range,head);
            int status=c.getResponseCode();
            String content=c.getHeaderField("Content-Range");
            if(status==416){
                c.disconnect();
                NanoHTTPD.Response out=hub.error(RANGE_NOT_SATISFIABLE,"Invalid range");
                if(content!=null)out.addHeader("Content-Range",content);
                return out;
            }
            String type=c.getContentType();
            long size=c.getContentLengthLong();
            if((status!=200&&status!=206)||size<0||type==null||!type.matches("(video|audio|image)/[a-z0-9.+-]+")){
                c.disconnect();throw new IOException();
            }
            InputStream in=head?new ByteArrayInputStream(new byte[0]):server.video(c,path,status,type,size);
            if(head)c.disconnect();
            NanoHTTPD.Response out=NanoHTTPD.newFixedLengthResponse(status==206?PARTIAL_CONTENT:OK,type,in,size);
            if(content!=null)out.addHeader("Content-Range",content);
            out.addHeader("Accept-Ranges","bytes");
            return out;
        }catch(Exception e){return hub.error(SERVICE_UNAVAILABLE,"Refresh Central and try again.");}
    }
}
