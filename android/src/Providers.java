package app.allforone.host;
import java.util.*;
import java.util.concurrent.*;
import java.net.*;
import java.io.*;
import org.json.*;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.SystemClock;

// Trusted, built-in adapters. Only the server constructs upstream URLs.
final class Providers {
    interface Adapter { List<Live.Pick> find(String kind,String term)throws Exception; }
    static class Plugin {
        final String name,types;final Adapter adapter;
        Plugin(String name,String types,Adapter adapter){this.name=name;this.types=types;this.adapter=adapter;}
    }
    static final String NASA="NASA Image and Video Library", JUKE="National Jukebox", ANIME="Early Japanese animation", BOOK="IIIF books";
    static final ExecutorService editions=Executors.newFixedThreadPool(2);
    static final Plugin[] registry={
        new Plugin(Collections130.FILMS,"Movie",Collections130::search),
        new Plugin(Collections130.SHOWS,"Series",Collections130::search),
        new Plugin(Collections130.ANIME,"Anime",Collections130::search),
        new Plugin(Collections130.RECORDS,"Music",Collections130::search),
        new Plugin(Collections130.PRINTS,"Manga",Collections130::search),
        new Plugin(NASA,"Movie Series",Providers::nasa),
        new Plugin(JUKE,"Music",Providers::historical),
        new Plugin(ANIME,"Anime",Providers::historical),
        new Plugin(BOOK,"Manga",Providers::historical),
        new Plugin(Live.WM,"Movie Series Music Anime Manga",Live::commons),
        new Plugin(Live.IA,"Movie Series",Live::archive)
    };
    static JSONObject search(Nexus n,String kind,String query,String scope)throws Exception{
        return search(n,kind,query,scope,true,false);
    }
    static JSONObject search(Nexus n,String kind,String query,String scope,boolean local,boolean force)throws Exception{
        String term=Live.clean(query);
        if(!Live.KINDS.contains(kind)||term.isEmpty()||term.length()>80)throw new IllegalArgumentException("Enter a title or artist.");
        AfoIndex index=AfoIndex.get(n.app);
        if("index".equals(scope)){
            if(!local)throw new IllegalArgumentException("Use this phone for index search.");
            return index.find(n,kind,term);
        }
        long version=index.epoch();
        if(!Live.searches.tryAcquire())throw new IOException("Server busy");
        try{
            Map<String,Future<List<Live.Pick>>> jobs=new LinkedHashMap<>();
            Map<String,Long> durations=new ConcurrentHashMap<>();
            List<Plugin> ordered=new ArrayList<>(Arrays.asList(registry));
            Map<String,AfoIndex.Source> settings=new HashMap<>();
            Set<String> cached=new HashSet<>();
            for(Plugin p:ordered)settings.put(p.name,index.source(p.name));
            ordered.sort(Comparator.comparingInt(p->settings.get(p.name).priority));
            for(Plugin p:ordered){
                if(!settings.get(p.name).enabled)continue;
                if(!p.types.contains(kind))continue;
                boolean old=p.name.equals(Live.WM)||p.name.equals(Live.IA);
                if(("extended".equals(scope)&&old)||("archives".equals(scope)&&!old))continue;
                boolean added=Collections130.names.contains(p.name);
                if("partners".equals(scope)&&!added||"extended".equals(scope)&&added)continue;
                if(local&&!force){
                    List<Live.Pick> hit=index.recent(p.name,kind,term,600000);
                    if(hit!=null){
                        jobs.put(p.name,CompletableFuture.completedFuture(hit));
                        cached.add(p.name);durations.put(p.name,0L);continue;
                    }
                }
                jobs.put(p.name,(added?editions:Live.web).submit(()->{
                    long start=SystemClock.elapsedRealtime();
                    try{return p.adapter.find(kind,term);}
                    finally{durations.put(p.name,SystemClock.elapsedRealtime()-start);}
                }));
            }
            JSONArray rows=new JSONArray(),failed=new JSONArray(),checks=new JSONArray();
            Set<String> sources=new HashSet<>();
            long limit=SystemClock.elapsedRealtime()+27000;
            for(Map.Entry<String,Future<List<Live.Pick>>> job:jobs.entrySet()){
                JSONObject check=new JSONObject().put("name",job.getKey());
                checks.put(check);
                int count=0;
                try{
                    List<Live.Pick> items=job.getValue().get(Math.max(1,limit-SystemClock.elapsedRealtime()),TimeUnit.MILLISECONDS);
                    if(cached.contains(job.getKey()))check.put("indexed",true);
                    else if(local)index.record(version,job.getKey(),kind,term,items,durations.getOrDefault(job.getKey(),0L));
                    for(Live.Pick pick:items){
                        count++;
                        if(sources.add(pick.source))rows.put(n.remember(pick).info().put("indexed",cached.contains(job.getKey())));
                    }
                    check.put("count",count);
                }catch(Exception e){job.getValue().cancel(true);failed.put(job.getKey());check.put("unavailable",true);
                    if(local){
                        index.record(version,job.getKey(),kind,term,null,durations.getOrDefault(job.getKey(),-1L));
                        List<Live.Pick> previous=index.recent(job.getKey(),kind,term,86400000L);
                        if(previous!=null){
                            check.put("indexed",true).put("count",previous.size());
                            for(Live.Pick old:previous)if(sources.add(old.source))rows.put(n.remember(old).info().put("indexed",true));
                        }
                    }
                }
                check.put("ms",durations.getOrDefault(job.getKey(),-1L));
            }
            return new JSONObject().put("rows",rows).put("failed",failed).put("checks",checks);
        }finally{Live.searches.release();}
    }
    static List<Live.Pick> nasa(String kind,String term)throws Exception{
        String q=Live.esc(term);
        JSONArray docs=Live.request("https://images-api.nasa.gov/search?q="+q+"&media_type=video&page_size=12").getJSONObject("collection").getJSONArray("items");
        ArrayList<Live.Pick> list=new ArrayList<>();
        for(int i=0;i<docs.length();i++){
            JSONObject r=docs.getJSONObject(i).getJSONArray("data").getJSONObject(0);
            String id=r.optString("nasa_id"),title=r.optString("title");
            if(!id.matches("[^/\\\\?#]{1,210}")||id.contains("..")||title.isEmpty())continue;
            if(kind.equals("Series")&&!(title+" "+r.optString("description")).toLowerCase(Locale.ROOT).matches("(?s).*(interview|episode|live shot|television|broadcast|this week|nasa tv|media event|in.flight|expedition).*"))continue;
            list.add(new Live.Pick(id,title,kind,NASA,"https://images.nasa.gov/details/"+Live.esc(id),0));
        }
        return list;
    }
    static List<Live.Pick> historical(String kind,String term)throws Exception{
        boolean book=kind.equals("Manga"),music=kind.equals("Music");
        String criteria=book?"mediatype:texts AND title:manga AND year:[1600 TO 1929]":
            music?"mediatype:audio AND identifier:loc-jukebox-* AND year:[1880 TO 1922] AND licenseurl:*publicdomain*":
            "mediatype:movies AND (subject:anime OR subject:\"Japanese animation\") AND year:[1900 TO 1940] AND licenseurl:*publicdomain*";
        String q=criteria+" AND (title:("+term+") OR creator:("+term+"))";
        JSONObject data=Live.request("https://archive.org/advancedsearch.php?output=json&rows=18&fl%5B%5D=identifier%2Ctitle%2Cyear%2Clicenseurl%2Cimagecount%2Caccess-restricted-item&q="+Live.esc(q));
        JSONArray docs=data.getJSONObject("response").getJSONArray("docs");
        List<Live.Pick> list=new ArrayList<>();
        for(int i=0;i<docs.length();i++){
            JSONObject obj=docs.getJSONObject(i);
            String id=obj.optString("identifier");
            if(!id.matches("[A-Za-z0-9_.-]{2,160}")||id.contains("..")||obj.optBoolean("access-restricted-item"))continue;
            if(!book&&!Live.pd(obj.optString("licenseurl")))continue;
            String provider=book?BOOK:music?JUKE:ANIME;
            String name=obj.optString("title",id);
            if(book)name+=" · "+id;
            list.add(new Live.Pick(id,name,kind,provider,"https://archive.org/details/"+id,0));
        }
        return list;
    }
    static void resolve(Live.Pick p)throws Exception{
        String id=p.archiveId;
        if(Collections130.names.contains(p.provider)&&!p.provider.equals(Collections130.PRINTS)){
            Collections130.resolve(p);
        }else if(p.provider.equals(NASA)){
            JSONArray paths=new JSONArray(Discovery.get("https://images-assets.nasa.gov/video/"+Live.esc(id)+"/collection.json",null));
            for(int i=0;i<paths.length();i++){
                String src=paths.optString(i).replace("http://","https://").replace(" ","%20");
                if(!src.startsWith("https://images-assets.nasa.gov/video/")||!src.endsWith(".mp4"))continue;
                p.add(src.endsWith("~small.mp4")?0:src.endsWith("~medium.mp4")?10:src.endsWith("~mobile.mp4")?15:src.endsWith("~large.mp4")?20:90,src);
            }
        }else if(p.provider.equals(BOOK)||p.provider.equals(Collections130.PRINTS)){
            JSONArray pages=Live.request("https://iiif.archive.org/iiif/3/"+id+"/manifest.json").getJSONArray("items");
            if(pages.length()<2||pages.length()>1200)throw new IOException("Page count");
            String[] scans=new String[pages.length()];
            for(int i=0;i<pages.length();i++){
                String img=pages.getJSONObject(i).getJSONArray("items").getJSONObject(0).getJSONArray("items").getJSONObject(0).getJSONObject("body").getString("id");
                if(!img.startsWith("https://iiif.archive.org/")||!img.endsWith(".jpg"))throw new IOException("Unavailable scan");
                scans[i]=img;
            }
            p.scans=scans;p.pages=scans.length;
            p.add(0,"https://iiif.archive.org/500");p.add(1,"https://iiif.archive.org/330");
        }else if(p.provider.equals(JUKE)||p.provider.equals(ANIME)){
            JSONObject j=Live.request("https://archive.org/metadata/"+id);
            Startup.mirrors(p,j);
            if(!Live.pd(j.getJSONObject("metadata").optString("licenseurl")))throw new IOException("Licence unavailable");
            JSONArray files=j.getJSONArray("files");
            for(int i=0;i<files.length();i++){
                JSONObject f=files.getJSONObject(i);
                String name=f.getString("name"),lower=name.toLowerCase(Locale.ROOT);
                if(name.contains("/")||f.optBoolean("private")||!lower.endsWith(p.provider.equals(JUKE)?".mp3":".mp4"))continue;
                p.add(lower.endsWith(".ia.mp4")?0:5,"https://archive.org/download/"+id+"/"+Live.esc(name));
            }
        }
    }
    // EWMA of connection latency and successful responses, per host and rendition.
    static final Map<String,double[]> health=new ConcurrentHashMap<>();

    static String bucket(String src){
        try{return new URL(src).getHost()+":"+src.substring(Math.max(0,src.length()-12)).replaceAll("^[^~.]*","");}
        catch(Exception e){return "other";}
    }
    static synchronized void observed(String src,long ms,boolean ok){
        double[] v=health.computeIfAbsent(bucket(src),k->new double[]{800,1});
        v[0]=.7*v[0]+.3*ms;v[1]=.7*v[1]+(ok?.3:0);
    }
    static synchronized double score(String src,int rank,boolean slow){
        double[] v=health.get(bucket(src));
        return (v==null?800:v[0]+(1-v[1])*12000)+rank*380+
          (slow&&(src.contains("1080p")||src.contains("~large")||src.contains("~medium"))?5000:0)
          +(!slow&&(src.contains("480p")||src.contains("~medium.mp4"))?-550:0);
    }
    static void rank(Context app,Live.Pick p)throws Exception{
        String[] urls=p.resolve();
        if(urls.length<2||p.pages>0){p.rankedAt=SystemClock.elapsedRealtime();return;}
        synchronized(p){
            if(p.rankedAt>0&&SystemClock.elapsedRealtime()-p.rankedAt<180000)return;
            boolean slow=true;
            try{
                ConnectivityManager cm=app.getSystemService(ConnectivityManager.class);
                NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
                slow=cm.isActiveNetworkMetered()||caps==null||caps.getLinkDownstreamBandwidthKbps()<5000;
            }catch(Exception ignored){}
            final boolean limited=slow;
            List<String> base=new ArrayList<>(p.ranked.values());
            if(!base.containsAll(Arrays.asList(urls)))return;
            // The first request is the real transfer. Do not block playback on speculative HEAD checks.
            if(p.provider.equals(Collections130.SHOWS)||!p.bases.isEmpty()){
                p.quality=p.provider.equals(Collections130.SHOWS)?"SD first":"Progressive";
                p.rankedAt=SystemClock.elapsedRealtime();
                return;
            }
            final Map<String,Double> scores=new HashMap<>();
            for(int i=0;i<base.size();i++)scores.put(base.get(i),score(base.get(i),i,limited));
            base.sort(Comparator.comparingDouble(scores::get));
            p.urls=base.toArray(new String[0]);p.active=0;p.rankedAt=SystemClock.elapsedRealtime();
            p.quality=limited?"Data saver":"Automatic";
        }
    }
}
