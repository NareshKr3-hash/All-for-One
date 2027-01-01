package app.allforone.host;
import fi.iki.elonen.NanoHTTPD;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;
import android.content.*;
import android.net.Uri;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.content.res.AssetFileDescriptor;
import android.util.Base64;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import org.json.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
class Hub extends NanoHTTPD {
    static final int MAX_MIB=(int)Math.max(2,Math.min(24,Runtime.getRuntime().maxMemory()/Rolling.MIB/16));
    static final Rolling cache=new Rolling(Math.min(8,MAX_MIB));
    static final Map<String,Progressive> streams=new ConcurrentHashMap<>();
    static void releaseStreams(){streams.clear();cache.clear();new Thread(()->NativeMedia.stop(null)).start();}
    static void prune(){
        long now=System.nanoTime();
        for(Progressive p:streams.values())
            if(now-p.touched>1800000000000L||!sessions.containsKey(p.owner))streams.remove(p.id,p);
    }
    private Nexus nexus;
    synchronized Nexus nexus()throws Exception{
        if(nexus==null)nexus=new Nexus(context);
        return nexus;
    }
    final Context context;
    final boolean local;
    final String host;
    final SharedPreferences prefs;
    static class Session {
        final String name;
        volatile long last=System.currentTimeMillis(),play;volatile String ip="",title="Media";
        final Object scope;
        final long until=System.currentTimeMillis()+86400000L;
        Session(String n,Object scope){name=n;this.scope=scope;}
    }
    static final Map<String,Session> sessions=new ConcurrentHashMap<>();
    static final Map<String,Long> attempts=new ConcurrentHashMap<>();
    static final Set<String> formats=new HashSet<>(Arrays.asList("video/mp4","audio/mp4","video/webm","audio/mpeg","audio/ogg","audio/wav","audio/x-wav","image/png","image/jpeg","image/webp"));
    Hub(Context c,String ip,boolean local){
        this(c,ip,local,8787);
    }
    Hub(Context c,String ip,boolean local,int port){
        super(ip,port);
        this.context=c;this.local=local;Guard.init(c);this.host=ip+":"+port;
        prefs=c.getSharedPreferences("afo",0);
        Thermal.init(c,prefs);
        cache.resize(Math.min(MAX_MIB,prefs.getInt("rollingMiB",8)));
    }
    Response json(Response.Status code,Object value){
        return newFixedLengthResponse(code,"application/json; charset=utf-8",value.toString());
    }
    Response error(Response.Status code,String text){
        return json(code,"{\"error\":"+JSONObject.quote(text)+"}");
    }
    // A 304 has no message body. Even gzip of an empty string emits a payload.
    @Override protected boolean useGzipWhenAccepted(Response response){
        return response.getStatus()!=NOT_MODIFIED && super.useGzipWhenAccepted(response);
    }
    public Response serve(IHTTPSession s){
        Response r;
        try{r=handle(s);}
        catch(Exception e){r=error(BAD_REQUEST,"Could not complete request. Check file access or connectivity.");}
        String uri=s.getUri();
        if(s.getMethod()==Method.GET&&(r.getStatus()==OK||r.getStatus()==PARTIAL_CONTENT)
            &&(uri.startsWith("/library/")||uri.startsWith("/art/")||uri.startsWith("/native/")||
               uri.startsWith("/nexus/")||uri.startsWith("/stream/")||uri.startsWith("/central/")))
        {
            String cookie=s.getCookies().read(this instanceof PhonePortal?"__Host-afo":"afo");
            Session viewer=cookie==null?null:sessions.get(cookie);
            String profile=viewer!=null&&viewer.scope==scope()?viewer.name:"Guest";
            String device=local?"This phone":s.getRemoteIpAddress();
            r.setData(TransferMeter.deliver(r.getData(),profile,device));
        }
        boolean bundled=uri.matches("/[a-zA-Z0-9._-]+\\.(png|jpg|js|gz)")&&r.getStatus().getRequestStatus()==200;
        if(bundled){
            String tag="\"afo-4400h-"+uri.substring(1)+"\"";
            if(tag.equals(s.getHeaders().get("if-none-match"))){
                try{r.close();}catch(IOException ignored){}
                r=newFixedLengthResponse(NOT_MODIFIED,null,new ByteArrayInputStream(new byte[0]),0);
            }
            r.addHeader("ETag",tag);
            r.addHeader("Cache-Control","private, no-cache");
        }else r.addHeader("Cache-Control","no-store");
        r.addHeader("X-Frame-Options","DENY");
        r.addHeader("X-Content-Type-Options","nosniff");
        r.addHeader("Referrer-Policy","no-referrer");
        if(uri.equals("/admin")||uri.equals("/admin.html")){
            r.addHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
            r.addHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");
        }
        return r;
    }
    boolean accepts(String authority){return host.equals(authority);}
    Response handle(IHTTPSession s)throws Exception{
        String path=s.getUri();
        if((local||scope()!=null)&&path.equals("/admin"))path="/admin.html";
        Map<String,String> headers=s.getHeaders();
        if(!accepts(headers.get("host")))return error(FORBIDDEN,"Use the displayed address.");
        if(local&&path.equals("/connection")&&s.getMethod()==Method.GET){
            PhonePortal p=Host.portal;
            String alias=p==null?"":p.alias;
            return json(OK,new JSONObject().put("ip",p==null?Host.shared:"https://"+p.host+"/")
                .put("name",alias.isEmpty()?"":"https://"+alias+":8843/")
                .put("discovery",p!=null&&alias.isEmpty()?"Unavailable":"Advertising"));
        }
        if(path.equals("/central")||path.startsWith("/central/")){
            if(!local||!Central.gate.equals(s.getCookies().read("afoCentral"))||"cross-site".equals(headers.get("sec-fetch-site")))
                return error(FORBIDDEN,"Use the protected AFO app.");
        }
        String sid=s.getCookies().read(this instanceof PhonePortal?"__Host-afo":"afo");
        Session session=sid==null?null:sessions.get(sid);
        if(scope()!=null){
            JSONObject access;
            synchronized(Console.class){
            access=Console.cfg(this);
            String mode=access.getString("mode");
            if(session!=null&&session.until<System.currentTimeMillis()){sessions.remove(sid);session=null;}
            if(session==null&&sid!=null&&sid.length()==43&&mode.equals("Trusted devices")){
                String grantId=Console.id(sid);
                String user=prefs.getLong("expiry410/"+grantId,0)>System.currentTimeMillis()?prefs.getString("trust400/"+grantId,null):null;
                if(user!=null){session=new Session(user,scope());sessions.put(sid,session);}
            }
            if(mode.equals("Open")&&session==null&&path.equals("/me")){
                String guest=random();sessions.put(guest,new Session("Guest",scope()));
                Response r=json(OK,new JSONObject().put("name","Guest").put("local",false).put("state",new JSONObject()));
                r.addHeader("Set-Cookie",cookie(guest));return r;
            }
            }
            if(session!=null&&session.scope==scope()){
                session.ip=s.getRemoteIpAddress();session.last=System.currentTimeMillis();
                if(s.getMethod()==Method.GET&&(path.startsWith("/library/")||path.startsWith("/nexus/"))){
                    JSONObject cfg=access;
                    boolean hot=Thermal.level()>=3;
                    synchronized(sessions){
                        if(hot&&session.play<=session.last-25000){
                            Response retry=error(SERVICE_UNAVAILABLE,"Host is cooling down. Try again shortly.");
                            retry.addHeader("Retry-After","30");
                            return retry;
                        }
                        int all=0,count=0;
                        for(Session q:sessions.values())if(q!=session&&q.scope==scope()&&q.play>session.last-25000){all++;if(q.name.equals(session.name))count++;}
                        if(all>=cfg.getInt("streams")||count>=cfg.getInt("each"))return error(SERVICE_UNAVAILABLE,"Stream limit reached.");
                        session.play=session.last;
                    }
                }
            }
        }
        String who=session==null||session.scope!=scope()||session.until<System.currentTimeMillis()?null:session.name;
        if(s.getMethod()==Method.POST){
            String origin=headers.get("origin");
            if((origin!=null&&!origin.equals((this instanceof PhonePortal?"https://":"http://")+headers.get("host")))||!"application/json".equals(headers.get("content-type")))
                return error(FORBIDDEN,"Invalid origin.");
            int n=Integer.parseInt(headers.get("content-length"));
            if(n<2||n>140000)return error(BAD_REQUEST,"Request too large.");
            byte[] bytes=new byte[n];new DataInputStream(s.getInputStream()).readFully(bytes);
            JSONObject data=new JSONObject(new String(bytes,StandardCharsets.UTF_8));
            if(path.equals("/control")){
                String site=headers.get("sec-fetch-site");
                if((!local&&scope()==null)||origin==null||(site!=null&&!"same-origin".equals(site)))return error(FORBIDDEN,"Use the server console.");
                return Console.handle(this,s,data);
            }
            if(scope()!=null&&"Guest".equals(who)&&path.equals("/state"))return json(OK,"{}");
            if(path.equals("/register")||path.equals("/login"))
                return login(data,path.equals("/register"),s.getRemoteIpAddress(),sid);
            if(path.equals("/logout")){
                if(sid!=null)synchronized(Console.class){sessions.remove(sid);if(scope()!=null)Console.forget(this,Console.id(sid));}prune();
                Response out=json(OK,"{}");
                out.addHeader("Set-Cookie",cookie("")+"; Max-Age=0");
                return out;
            }
            if(path.equals("/central")&&local&&Host.HOME.equals(origin))return Central.handle(this,data);
            if(path.equals("/prepare")&&local){
                try{return json(OK,nexus().prepare(data.getString("key")));}
                catch(Exception e){return error(BAD_REQUEST,"Buffer busy or file not cacheable. Play directly or try again.");}
            }
            if(path.equals("/native")&&local){
                try{return json(OK,NativeMedia.action(context,data));}
                catch(Exception|LinkageError ex){return error(BAD_REQUEST,data.optString("mode").equals("NZB")?
                    "Check the NZB, news account and available direct yEnc articles.":"Check torrent metadata, playable files, peers and free space.");}
            }
            if(path.equals("/album440")&&(local||who!=null)){
                if(!data.has("id"))return json(OK,new JSONObject().put("enabled",MusicAlbums.available(this)));
                try{return json(OK,MusicAlbums.tracks(this,data.getString("id")).toString());}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"Album unavailable.");}
            }
            if(path.equals("/auto")&&local){
                try{return json(OK,AutoSources.find(nexus(),data));}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"Release search unavailable.");}
            }
            if(path.equals("/releases")&&local){
                try{return json(OK,ReleaseIndex.search(nexus(),data));}
                catch(Exception e){return error(BAD_REQUEST,"Check the public HTTPS API address, key or RSS XML. Redirects are disabled.");}
            }
            if(path.equals("/feeds")&&local){
                try{return json(OK,FeedIndex.change(AfoIndex.get(context),data));}
                catch(Exception error){return error(BAD_REQUEST,"Check the public feed address, category and compatible HTTPS enclosures. Previous entries are unchanged.");}
            }
            if(path.equals("/index")&&local)return json(OK,AfoIndex.get(context).manage(data));
            if(path.equals("/transport")&&local){
                android.net.ConnectivityManager cm=context.getSystemService(android.net.ConnectivityManager.class);
                android.net.NetworkCapabilities caps=cm==null?null:cm.getNetworkCapabilities(cm.getActiveNetwork());
                boolean restricted=caps==null||!caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)
                    ||cm.isActiveNetworkMetered()||cm.getRestrictBackgroundStatus()==android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED;
                return json(OK,new JSONObject().put("metered",restricted).put("defer",Thermal.level()>0));
            }
            if(path.equals("/guard")){
                if(data.has("enabled")){
                    if(!local)return error(FORBIDDEN,"Only the phone can change protection.");
                    Guard.enable(data.getBoolean("enabled"));
                }
                String domain=data.optString("host");
                return json(OK,new JSONObject().put("manage",local).put("enabled",Guard.enabled())
                    .put("count",Guard.count()).put("blocked",Guard.blocked(domain)));
            }
            if(path.equals("/resolve")&&(local||who!=null)){
                Live.Pick pick=nexus().lookup(data.getString("key"));
                if(pick==null||!AfoIndex.get(context).source(pick.provider).enabled)return error(NOT_FOUND,"Search for this edition again.");
                try{Providers.rank(context,pick);return json(OK,pick.info());}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"This edition is unavailable. Try another source.");}
            }
            if(path.equals("/titles")&&(local||who!=null)){
                try{return json(OK,Titles.find(data.getString("kind"),data.getString("term")));}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"Title service unavailable.");}
            }
            if(path.equals("/additions")&&(local||who!=null))return json(OK,SourceDiscovery.browse(this).toString());
            if(path.equals("/nexus")&&(local||who!=null)){
                try{
                    String scope=data.optString("scope"),kind=data.getString("kind"),term=Titles.normalize(data.getString("term"));
                    JSONObject matches=Providers.search(nexus(),kind,term,scope,local,local&&data.optBoolean("refresh"));
                    if(local&&("all".equals(scope)||"index".equals(scope)))FeedIndex.join(AfoIndex.get(context),matches,kind,term);
                    return json(OK,matches);
                }
                catch(IllegalArgumentException e){return error(BAD_REQUEST,e.getMessage());}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"Live search unavailable. Please retry.");}
            }
            if(path.equals("/search")&&(who!=null||local)){
                try{return json(OK,Discovery.find(data.getString("kind"),data.getString("term")));}
                catch(Exception e){return error(SERVICE_UNAVAILABLE,"Catalogue unavailable. Check your connection and retry.");}
            }
            if(who==null)return error(UNAUTHORIZED,"Sign in on this device.");
            if(path.equals("/cache")||path.equals("/stream")){
                if(!local)return error(FORBIDDEN,"Use the host phone.");
                if(path.equals("/cache")){
                    if(data.has("limit")){
                        int limit=data.getInt("limit");
                        if(limit<1||limit>MAX_MIB)return error(BAD_REQUEST,"Unsupported limit.");
                        cache.resize(limit);
                        prefs.edit().putInt("rollingMiB",limit).apply();
                    }
                    if(data.optBoolean("clear"))cache.clear();
                    long[] v=cache.stats();
                    return json(OK,new JSONObject().put("used",v[0]).put("limit",v[1]/Rolling.MIB)
                        .put("max",MAX_MIB).put("hits",v[2]).put("misses",v[3]).put("evictions",v[4]));
                }
                prune();
                try{
                    Progressive p=new Progressive(sid,data.getString("url"),(url,range,tag)->Sources.request(url,range,tag,null));
                    synchronized(streams){
                        if(!sessions.containsKey(sid))return error(UNAUTHORIZED,"Sign in again.");
                        if(streams.size()>=12){
                            Progressive oldest=Collections.min(streams.values(),Comparator.comparingLong(x->x.touched));
                            streams.remove(oldest.id);
                        }
                        streams.put(p.id,p);
                    }
                    return json(OK,new JSONObject().put("src","/stream/"+p.id).put("type",p.mime.split("/")[0]));
                }catch(Exception bad){return error(BAD_REQUEST,"Cannot verify HTTPS media, byte ranges or file version. Try direct playback.");}
            }
            if(path.equals("/core")){
                try{return json(OK,Engine.get(context).action(data,who,local));}
                catch(IllegalArgumentException bad){return error(BAD_REQUEST,bad.getMessage());}
            }
            if(path.equals("/state")){
                String key=data.getString("key");
                Object v=data.get("value");
                if(key.equals("playlists") && v instanceof JSONObject && v.toString().length()<45000){ /* profile playlists */ }
                else if(!key.equals("bookmarks")&&!(v instanceof Number))return error(BAD_REQUEST,"Invalid progress.");
                if(key.equals("bookmarks")&&(!(v instanceof JSONArray)||((JSONArray)v).length()>24))return error(BAD_REQUEST,"Invalid list.");
                if(key.length()>512)return error(BAD_REQUEST,"Invalid title.");
                prefs.edit().putString("p/"+who+"/"+key,v.toString()).apply();
                return json(OK,"{}");
            }
            return error(NOT_FOUND,"Unknown action.");
        }
        if(s.getMethod()!=Method.GET&&s.getMethod()!=Method.HEAD)return error(BAD_REQUEST,"Unsupported method.");
        if(path.startsWith("/central/")&&local)return Central.media(this,path,headers.get("range"),s.getMethod()==Method.HEAD);
        if(path.startsWith("/native/")&&local)return NativeMedia.stream(this,path,headers.get("range"),s.getMethod()==Method.HEAD);
        if(path.equals("/nexus")||path.startsWith("/nexus/")){
            if(!local&&who==null)return error(UNAUTHORIZED,"Sign in first.");
            if("cross-site".equals(headers.get("sec-fetch-site")))return error(FORBIDDEN,"Use the dashboard.");
            Spool.user.set(who==null?"Guest":who);
            try{return nexus().serve(this,path,headers.get("range"),s.getMethod()==Method.HEAD);}
            finally{Spool.user.remove();}
        }
        if(path.startsWith("/stream/")){
            prune();
            Progressive p=streams.get(path.substring(8));
            if(!local||who==null||p==null||!p.owner.equals(sid))return error(FORBIDDEN,"Reopen the stream.");
            p.touched=System.nanoTime();
            return send(cache.new Window(p.id,p.size,p,true),p.size,p.mime,headers.get("range"));
        }
        if(path.equals("/me")){
            JSONObject state=new JSONObject();
            if(who!=null&&!"Guest".equals(who)){
                String prefix="p/"+who+"/";
                for(Map.Entry<String,?> e:prefs.getAll().entrySet())if(e.getKey().startsWith(prefix))
                    state.put(e.getKey().substring(prefix.length()),new JSONTokener(e.getValue().toString()).nextValue());
            }
            return json(OK,new JSONObject().put("name",who==null?JSONObject.NULL:who).put("local",local).put("mode",Console.cfg(this).getString("mode")).put("state",state));
        }
        if(path.equals("/catalog")||path.startsWith("/library/")||path.startsWith("/art/")){
            if(who==null)return path.equals("/catalog")?json(OK,"[]"):error(UNAUTHORIZED,"Sign in first.");
            Engine engine=Engine.get(context);
            if(path.equals("/catalog"))return json(OK,engine.catalog());
            String key=path.substring(path.lastIndexOf('/')+1);
            JSONObject row=engine.get("media",key);
            if(row==null)return error(NOT_FOUND,"Refresh the library.");if(session!=null&&scope()!=null)session.title=row.optString("title","Media");
            if(path.startsWith("/art/")){
                File file=engine.cover(key);
                return send(new FileInputStream(file),file.length(),"image/jpeg",null);
            }
            if(row.optString("kind").equals("Subtitle"))
                return newFixedLengthResponse(OK,"text/vtt; charset=utf-8",engine.captions(row));
            long size=row.optLong("size");
            String kind=row.optString("type");
            boolean video=kind.equals("video");
            boolean direct=video&&size>0&&!cache.fits(size);
            boolean cached=!direct&&size>0&&(video||kind.equals("audio"))&&row.optString("uri").startsWith("file:");
            InputStream in=cached?cache.new Window(key+":"+row.optString("sig"),size,
                Rolling.local(()->engine.open(row)),false):engine.open(row);
            if(direct||scope()!=null)in=new LibraryBody(in,direct,scope()==null?null:sid,session);
            return send(in,size>0?size:-1,row.getString("mime"),headers.get("range"));
        }
        if(path.startsWith("/launch401"))return error(NOT_FOUND,"Unknown asset.");
        String file=path.equals("/")?"index.html":path.substring(1);
        if(!file.matches("[A-Za-z0-9._-]+")||file.contains(".."))return error(NOT_FOUND,"Unknown file.");
        String mime=file.endsWith(".css")?"text/css":file.endsWith(".js")?"application/javascript":file.endsWith(".html")?"text/html; charset=utf-8":
            file.endsWith(".mpd")?"application/dash+xml":file.endsWith(".m3u8")?"application/vnd.apple.mpegurl":
            file.endsWith(".m4s")?(file.matches("(clip|start)-2[.-].*")?"audio/mp4":"video/mp4"):
            file.endsWith(".txt")?"text/plain; charset=utf-8":file.endsWith(".mp4")?"video/mp4":file.endsWith(".mp3")?"audio/mpeg":file.endsWith(".jpg")?"image/jpeg":
            file.endsWith(".png")?"image/png":"application/octet-stream";
        if(file.equals("brand.png")){
            byte[] bytes=logo();
            return send(new ByteArrayInputStream(bytes),bytes.length,"image/png",null);
        }
        InputStream in;
        try{in=context.getAssets().open(file);}
        catch(IOException e){return error(NOT_FOUND,"Unknown asset.");}
        long total=in.available();
        if(mime.startsWith("video/")||mime.startsWith("audio/")){
            in.close();
            in=cache.new Window("asset:"+file,total,Rolling.local(()->context.getAssets().open(file)),false);
        }
        return send(in,total,mime,headers.get("range"));
    }
    private static byte[] brand;
    private byte[] logo(){
        synchronized(Hub.class){
            if(brand==null){
                android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();
                opts.inSampleSize=8;
                android.graphics.Bitmap mark=android.graphics.BitmapFactory.decodeResource(context.getResources(),R.drawable.helmet,opts);
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                mark.compress(android.graphics.Bitmap.CompressFormat.PNG,100,bytes);mark.recycle();
                brand=bytes.toByteArray();
            }
            return brand;
        }
    }
    // For large local videos keep a single descriptor through the requested span.
    // Seek first, then coalesce filesystem reads. Never prefetch beyond the range.
    static final class LibraryBody extends FilterInputStream {
        final String ticket;
        final Session live;
        final boolean direct;
        LibraryBody(InputStream in,boolean direct,String ticket,Session live){
            super(in);this.direct=direct;this.ticket=ticket;this.live=live;
        }
        void window(long length){
            if(in instanceof Rolling.Window)((Rolling.Window)in).end=((Rolling.Window)in).pos+length;
            if(!direct||length<262144||Thermal.level()>=2)return;
            InputStream bounded=new FilterInputStream(in){
                long left=length;
                public int read(byte[] b,int off,int len)throws IOException{
                    if(len==0)return 0;
                    if(left<=0)return -1;
                    int n=super.read(b,off,(int)Math.min(left,len));
                    if(n>0)left-=n;
                    return n;
                }
                public int read()throws IOException{
                    byte[] b=new byte[1];
                    return read(b,0,1)<0?-1:b[0]&255;
                }
            };
            in=new BufferedInputStream(bounded,128*1024);
        }
        void check()throws IOException{
            if(ticket==null)return;
            long now=System.currentTimeMillis();
            if(live==null||sessions.get(ticket)!=live||live.until<now)throw new IOException("Disconnected");
            live.play=live.last=now;
        }
        public int read(byte[] b,int off,int len)throws IOException{check();return super.read(b,off,len);}
        public int read()throws IOException{check();return super.read();}
    }
    private static final Pattern BYTE_RANGE=Pattern.compile("bytes=(\\d{0,18})-(\\d{0,18})");
    Response send(InputStream in,long len,String type,String range)throws IOException{
        if(len<0)return newChunkedResponse(OK,type,in);
        long from=0,to=len-1;
        Matcher m=range==null?null:BYTE_RANGE.matcher(range);
        boolean partial=m!=null&&m.matches()&&(!m.group(1).isEmpty()||!m.group(2).isEmpty());
        if(range!=null&&!partial){
            in.close();
            Response bad=error(RANGE_NOT_SATISFIABLE,"Use a single byte range.");
            bad.addHeader("Content-Range","bytes */"+len);return bad;
        }
        if(partial){
            if(m.group(1).isEmpty())from=Math.max(0,len-Long.parseLong(m.group(2)));
            else{
                from=Long.parseLong(m.group(1));
                if(!m.group(2).isEmpty())to=Math.min(to,Long.parseLong(m.group(2)));
            }
            if(from>to){
                in.close();Response bad=error(RANGE_NOT_SATISFIABLE,"Invalid range.");
                bad.addHeader("Content-Range","bytes */"+len);return bad;
            }
            long left=from;
            while(left>0){
                long skipped;
                try{skipped=in.skip(left);}catch(IOException e){in.close();throw e;}
                if(skipped<=0){in.close();return error(BAD_REQUEST,"This file cannot seek.");}
                left-=skipped;
            }
        }
        if(in instanceof Rolling.Window)((Rolling.Window)in).end=to+1;
        if(in instanceof LibraryBody)((LibraryBody)in).window(to-from+1);
        Response result=newFixedLengthResponse(partial?PARTIAL_CONTENT:OK,type,in,to-from+1);
        result.addHeader("Accept-Ranges","bytes");
        if(partial)result.addHeader("Content-Range","bytes "+from+"-"+to+"/"+len);
        return result;
    }
    static String random(){
        byte[] b=new byte[32];new SecureRandom().nextBytes(b);
        return Base64.encodeToString(b,Base64.NO_WRAP|Base64.NO_PADDING|Base64.URL_SAFE);
    }
    Object scope(){return null;}
    String cookie(String value){
        return (this instanceof PhonePortal?"__Host-afo="+value+"; Secure":"afo="+value)+"; Path=/; HttpOnly; SameSite=Strict";
    }
    Response login(JSONObject d,boolean register,String ip,String old)throws Exception{
        if(!local&&register)return error(FORBIDDEN,"Create profiles on the host phone.");
        String name=d.getString("name").trim().toLowerCase(Locale.ROOT),pw=d.getString("password");
        if(!name.matches("[\\p{L}0-9_. -]{1,32}")||pw.codePointCount(0,pw.length())<6||pw.codePointCount(0,pw.length())>160)
            return error(BAD_REQUEST,"Use 1–32 letters or digits for the name and a 6–160 character password.");
        long now=System.currentTimeMillis();
        synchronized(attempts){
            Long last=attempts.get(ip);
            if(last!=null&&now-last<1200)return error(BAD_REQUEST,"Wait a moment and retry.");
            attempts.put(ip,now);
        }
        String key="auth/"+name,stored=prefs.getString(key,null);
        String salt=stored==null?random():stored.split(":")[0];
        byte[] hash=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(new PBEKeySpec(pw.toCharArray(),salt.getBytes(StandardCharsets.UTF_8),600000,256)).getEncoded();
        if(register){
            synchronized(Hub.class){
                if(prefs.contains(key))return error(BAD_REQUEST,"Name already in use.");
                prefs.edit().putString(key,salt+":"+Base64.encodeToString(hash,Base64.NO_WRAP)).apply();
            }
        }else if(stored==null||!MessageDigest.isEqual(hash,Base64.decode(stored.split(":")[1],Base64.DEFAULT)))
            return error(UNAUTHORIZED,"Check profile name and password.");
        synchronized(Console.class){
        if(old!=null){sessions.remove(old);if(scope()!=null)Console.forget(this,Console.id(old));}
        String sid=random();sessions.put(sid,new Session(name,scope()));
        Response out=json(OK,"{}");
        boolean trust=scope()!=null&&Console.cfg(this).getString("mode").equals("Trusted devices")&&d.optBoolean("remember",true);
        if(trust)prefs.edit().putString("trust400/"+Console.id(sid),name).putLong("expiry410/"+Console.id(sid),System.currentTimeMillis()+Console.TRUST_MS).apply();
        out.addHeader("Set-Cookie",cookie(sid)+(trust?"; Max-Age=7776000":""));
        return out;
        }
    }
}
