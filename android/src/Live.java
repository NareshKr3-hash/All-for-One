package app.allforone.host;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.regex.*;
/** Search queries go to provider APIs. Only provider-supplied files on trusted hosts become candidates. */
final class Live {
    static final String WM="Wikimedia Commons", IA="Internet Archive";
    static final Set<String> KINDS=new HashSet<>(Arrays.asList("Movie","Series","Anime","Music","Manga"));
    static final ExecutorService web=Executors.newFixedThreadPool(3);
    static final Semaphore searches=new Semaphore(3);
    static final Object pace=new Object();
    static long next;
    static String esc(String s)throws Exception{return URLEncoder.encode(s,"UTF-8").replace("+","%20");}
    static String clean(String s){return s.replaceAll("[^\\p{L}\\p{N} ]"," ").replaceAll(" +"," ").trim();}
    static JSONObject request(String endpoint)throws Exception{
        boolean directory=endpoint.contains("/api/v1/search/videos?");
        int attempts=directory?1:3;
        for(int attempt=0;attempt<attempts;attempt++){
            if(endpoint.startsWith("https://commons.")){
                synchronized(pace){
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(next>now)Thread.sleep(next-now);
                    next=android.os.SystemClock.elapsedRealtime()+1400;
                }
            }
            HttpURLConnection c=(HttpURLConnection)new URL(endpoint).openConnection();
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(directory?3500:8000);c.setReadTimeout(directory?5000:12000);
            c.setRequestProperty("User-Agent","AllForOneAndroid/4.3.9 (personal archive search; Android)");
            int delay=2+attempt*2;
            try{
                int code=c.getResponseCode();
                if(code==200){
                    try(InputStream in=TransferMeter.provider(c.getInputStream());ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        byte[] part=new byte[8192];
                        for(int n;(n=in.read(part))!=-1;){
                            if(out.size()+n>3000000)throw new IOException("Large response");
                            out.write(part,0,n);
                        }
                        JSONObject j=new JSONObject(out.toString("UTF-8"));
                        if(!j.has("error"))return j;
                        if(!j.optJSONObject("error").optString("code").contains("busy"))throw new IOException("Provider query");
                    }
                }else if(code==429||code==503){
                    delay=Math.max(delay,c.getHeaderFieldInt("Retry-After",delay));
                    if(delay>10)throw new IOException("Cooldown");
                }else throw new IOException("HTTP "+code);
            }catch(SocketTimeoutException e){if(attempt+1==attempts)throw e;}
            finally{c.disconnect();}
            if(attempt+1<attempts)Thread.sleep(delay*1000L);
        }
        throw new IOException("Provider busy");
    }
    static class Pick {
        final String key,title,kind,provider,source,archiveId;
        final List<String> bases=new ArrayList<>();
        volatile String torrent;
        volatile int pages;
        String year="",attribution="";
        volatile String[] scans;
        volatile long rankedAt;
        volatile String quality="Default";
        final TreeMap<Integer,String> ranked=new TreeMap<>();
        volatile int active=0;
        volatile String[] urls;
        Pick(String id,String title,String kind,String provider,String source,int pages){
            this(id,title,kind,provider,source,pages,id);
        }
        Pick(String id,String title,String kind,String provider,String source,int pages,String identity){
            this.key=Engine.id(provider+"|"+kind+"|"+identity);this.kind=kind;this.provider=provider;
            this.source=source;this.pages=pages;this.archiveId=id;
            this.title=title.replaceAll("[\\p{Cntrl}]"," ").trim();
        }
        void add(int rank,String url){
            if(!url.startsWith("https://")||url.length()>2500||ranked.containsValue(url))return;
            while(ranked.containsKey(rank))rank++;
            ranked.put(rank,url);
        }
        synchronized String[] resolve()throws Exception{
            if(urls!=null)return urls;
            Providers.resolve(this);
            if(provider.equals(IA)){
                JSONObject j=request("https://archive.org/metadata/"+archiveId);
                if(!pd(j.getJSONObject("metadata").optString("licenseurl")))throw new IOException("Licence unavailable");
                Startup.mirrors(this,j);
                JSONArray files=j.getJSONArray("files");
                for(int i=0;i<files.length();i++){
                    JSONObject f=files.getJSONObject(i);
                    String name=f.optString("name"),lower=name.toLowerCase(Locale.ROOT);
                    if(!lower.endsWith(".mp4")||name.contains("/")||f.optBoolean("private")||lower.contains("sample")||lower.contains("trailer"))continue;
                    add(lower.endsWith(".ia.mp4")?0:lower.contains("512kb")?5:20,"https://archive.org/download/"+archiveId+"/"+esc(name));
                }
            }
            if(ranked.isEmpty())throw new IOException("No playable edition");
            urls=ranked.values().toArray(new String[0]);return urls;
        }
        JSONObject info()throws Exception{
            JSONObject row=new JSONObject().put("key",key).put("kind",kind).put("title",title)
                .put("source",source).put("provider",provider).put("standalone",true)
                .put("credit",provider+" · "+(pages>0?pages+" pages":provider.equals(IA)?"MP4":ranked.isEmpty()?"Check availability on open":ranked.size()+" source format"+(ranked.size()==1?"":"s")))
                .put("quality",quality).put("count",urls!=null?urls.length:ranked.size());
            if(pages>0)row.put("pages",pages);
            if(!year.isEmpty())row.put("year",year);
            if(!attribution.isEmpty())row.put("attribution",attribution);
            return row;
        }
    }
    static boolean pd(String url){return url.matches("https?://creativecommons\\.org/(licenses/publicdomain|publicdomain/(mark|zero)/1\\.0)/?");}
    static List<Pick> commons(String kind,String term)throws Exception{
        String query;
        if(kind.equals("Manga"))query="filemime:application/pdf intitle:manga "+term;
        else if(kind.equals("Anime"))query="filetype:video deepcat:\"Animated films of Japan\" "+term;
        else if(kind.equals("Music"))query="filetype:audio intitle:"+term;
        else query=kind.equals("Series")?"filetype:video intitle:\""+term+"\" television":"filetype:video film "+term;
        JSONObject root=request("https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrnamespace=6&gsrlimit=22&gsrsearch="+esc(query)+"&prop=imageinfo%7Cvideoinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiextmetadatafilter=LicenseShortName&viprop=derivatives");
        TreeMap<Integer,Pick> result=new TreeMap<>();
        if(root.has("query")){
            JSONArray rows=root.getJSONObject("query").getJSONArray("pages");
            for(int i=0;i<rows.length();i++){
                JSONObject r=rows.getJSONObject(i);
                try{
                    JSONObject file=r.getJSONArray("imageinfo").getJSONObject(0);
                    String licence=file.getJSONObject("extmetadata").getJSONObject("LicenseShortName").getString("value");
                    if(!"Public domain".equalsIgnoreCase(licence))continue;
                    String origin=file.getString("url").split("\\?")[0],desc=file.getString("descriptionurl");
                    if(!origin.startsWith("https://upload.wikimedia.org/wikipedia/commons/")||!desc.startsWith("https://commons.wikimedia.org/wiki/"))continue;
                    String title=r.getString("title").replaceFirst("^File:","").replaceFirst("\\.[^.]+$","");
                    int pages=kind.equals("Manga")?file.optInt("pagecount"):0;
                    Pick pick=new Pick(r.getString("pageid"),title,kind,WM,desc,pages);
                    if(kind.equals("Manga")){
                        if(pages<2||pages>1200||!"application/pdf".equals(file.optString("mime")))continue;
                        String prefix=origin.replace("upload.wikimedia.org/wikipedia/commons/","thumb.wikimedia.org/wikipedia/commons/thumb/")+"/page{page}-";
                        String name=origin.substring(origin.lastIndexOf('/')+1);
                        for(int width:new int[]{500,330,960})pick.add(pick.ranked.size(),prefix+width+"px-"+name+".jpg");
                    }else{
                        boolean audio=kind.equals("Music");
                        if(audio&&file.optInt("width")>0)continue;
                        JSONArray videos=r.optJSONArray("videoinfo");
                        JSONArray formats=videos!=null&&videos.length()>0?videos.getJSONObject(0).optJSONArray("derivatives"):null;
                        if(formats!=null)for(int j=0;j<formats.length();j++){
                            JSONObject f=formats.getJSONObject(j);
                            String code=f.optString("transcodekey"),src=f.optString("src");
                            if(!src.startsWith("https://upload.wikimedia.org/"))continue;
                            if(audio&&code.equals("mp3"))pick.add(0,src);
                            if(!audio&&code.endsWith(".vp9.webm"))pick.add(Math.abs(240-f.optInt("height",480)),src);
                        }
                        String mime=file.optString("mime");
                        if(audio&&mime.equals("audio/mpeg"))pick.add(5,origin);
                        if(audio&&(mime.equals("audio/ogg")||mime.equals("application/ogg")))pick.add(30,origin);
                        if(!audio&&mime.equals("video/webm"))pick.add(1500,origin);
                    }
                    if(!pick.ranked.isEmpty())result.put(r.optInt("index",i),pick);
                }catch(JSONException missing){/* incomplete provider record */}
            }
        }
        return new ArrayList<>(result.values());
    }
    static List<Pick> archive(String kind,String term)throws Exception{
        String collection=kind.equals("Series")?"classic_tv":"feature_films";
        String q="mediatype:movies AND collection:"+collection+" AND title:(\""+term+"\") AND licenseurl:*publicdomain* AND format:(\"h.264\" OR \"MPEG4\" OR \"512Kb MPEG4\")";
        JSONArray docs=request("https://archive.org/advancedsearch.php?output=json&rows=12&fl%5B%5D=identifier%2Ctitle%2Clicenseurl&q="+esc(q)).getJSONObject("response").getJSONArray("docs");
        List<Pick> result=new ArrayList<>();
        for(int i=0;i<docs.length();i++){
            JSONObject o=docs.getJSONObject(i);
            String id=o.optString("identifier");
            if(id.matches("[A-Za-z0-9_.-]{2,160}")&&!id.contains("..")&&pd(o.optString("licenseurl")))
                result.add(new Pick(id,o.optString("title",id),kind,IA,"https://archive.org/details/"+id,0));
        }
        return result;
    }
    static JSONObject search(Nexus nexus,String kind,String query)throws Exception{
        String term=clean(query);
        if(!KINDS.contains(kind)||term.isEmpty()||term.length()>80)throw new IllegalArgumentException("Enter a search term.");
        if(!searches.tryAcquire())throw new IOException("Please retry");
        try{
            Future<List<Pick>> other=kind.equals("Movie")||kind.equals("Series")?web.submit(()->archive(kind,term)):null;
            JSONArray errors=new JSONArray(),rows=new JSONArray();
            List<Pick> all=new ArrayList<>();
            try{all.addAll(commons(kind,term));}catch(Exception e){errors.put(WM);}
            if(other!=null)try{all.addAll(other.get(16,TimeUnit.SECONDS));}catch(Exception e){other.cancel(true);errors.put(IA);}
            for(Pick pick:all)rows.put(nexus.remember(pick).info());
            return new JSONObject().put("rows",rows).put("failed",errors);
        }finally{searches.release();}
    }
}
