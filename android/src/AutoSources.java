package app.allforone.host;

import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.regex.*;

// No swarm join or NNTP connection during discovery. Only built-in search URLs here.
final class AutoSources {
    private static final Semaphore permits=new Semaphore(17);
    private static final Pattern BAD=Pattern.compile("(?i)\\b(trailer|teaser|preview|clip|sample|review|soundtrack|fanmade|recap|commentary|par2|nfo|rar|zip|7z|exe|mkv|avi|iso)\\b");
    private static final Pattern FILE=Pattern.compile("(?i)\\.(mp4|m4v|webm|ogg|m4a|mp3)(?=[\"'\\s\\]]|$)");
    private static final Pattern EP=Pattern.compile("(?i)\\b(?:s\\d{1,3}e\\d{1,4}|(?:episode|ep) ?\\d{1,4})\\b");
    static String norm(String t){return Live.clean(t).toLowerCase(Locale.ROOT);}
    static boolean relevant(String raw,String query,String kind){
        String text=norm(raw),q=norm(query);
        if(q.length()<2||BAD.matcher(text).find()||!text.replace(" ","").contains(q.replace(" ","")))return false;
        if(kind.equals("Movie")&&EP.matcher(text).find())return false;
        String rest=text.replace(" ","");
        String key=q.replace(" ","");
        if(!rest.startsWith(key))return false;
        rest=rest.substring(key.length());
        return rest.isEmpty()||rest.matches("(?i)(?:19[0-9]{2}|20[0-9]{2}|[0-9]{3,4}p|[0-9]{2,4}kb|[248]k|hd|fullhd|bluray|web|x26[45]|h26[45]|mp[34]|m4[av]|ogg|episode[0-9]+|ep[0-9]+|s[0-9]+e[0-9]+|yenc).*");
    }
    private static final LinkedHashMap<String,JSONObject> songIndex=new LinkedHashMap<>();
    private static final ArrayDeque<Long> catalogTimes=new ArrayDeque<>();
    private static synchronized JSONObject catalog(String term)throws Exception{
        final String key=term.toLowerCase(Locale.ROOT);
        long now=android.os.SystemClock.elapsedRealtime();
        JSONObject prior=songIndex.get(key);
        if(prior!=null&&now-prior.getLong("stamp")<600000L)return prior;
        while(!catalogTimes.isEmpty()&&now-catalogTimes.peekFirst()>=60000L)catalogTimes.removeFirst();
        if(catalogTimes.size()>=18)throw new IOException("Catalog busy");
        catalogTimes.addLast(now);
        JSONObject data=Live.request("https://itunes.apple.com/search?term="+Live.esc(term)+"&media=music&entity=song&country=IN&limit=100");
        JSONArray src=data.getJSONArray("results"),out=new JSONArray();
        for(int i=0;i<Math.min(100,src.length());i++){
            JSONObject x=src.getJSONObject(i);
            if(!"song".equals(x.optString("kind"))||x.optString("trackName").isEmpty()||x.optString("artistName").isEmpty())continue;
            String date=x.optString("releaseDate");
            out.put(new JSONObject().put("title",x.getString("trackName")).put("artist",x.getString("artistName"))
                .put("genre",x.optString("primaryGenreName")).put("album",x.optString("collectionName"))
                .put("year",date.length()>=4?date.substring(0,4):"").put("ms",x.optInt("trackTimeMillis")));
        }
        JSONObject result=new JSONObject().put("stamp",now).put("rows",out);
        songIndex.put(key,result);
        if(songIndex.size()>24)songIndex.remove(songIndex.keySet().iterator().next());
        return result;
    }
    static JSONObject find(Nexus n,JSONObject d)throws Exception{
        String term=Live.clean(d.getString("term")),kind=d.getString("kind"),provider=d.getString("provider");
        if(term.length()<2||term.length()>80||(!kind.equals("All")&&!Live.KINDS.contains(kind)))throw new IOException();
        if(provider.equals("itunes")&&kind.equals("Music"))return catalog(term);
        if(!permits.tryAcquire())throw new IOException();
        try{
            if(provider.matches("dexFeed|dexPages"))return ServerSearch.find(provider,d.getString("term"),kind,d.optInt("offset"));
            if(provider.matches("films|shows|mirror|tmdb|dex|weeb|weebFeed"))return ServerSearch.find(provider,term,kind,0);
            if(provider.matches("daily|peer|blender|peerTV|frama|tilvids|uno|cemea|tedomum|spectra|domaine|ploud|tchncs|belgium|infosec|liberta|miolo|hardlimit|kockatoo|audio|prints"))return PublisherSearch.find(provider,kind,term);
            if(kind.equals("Manga"))throw new IOException();
            if(provider.equals("news"))return news(term,kind);
            if(provider.equals("torrent"))return archive(n,term,kind);
            throw new IOException();
        }finally{permits.release();}
    }
    static JSONObject news(String term,String kind)throws Exception{
        byte[] xml=NativeMedia.descriptor("https://nzbindex.com/rss?q="+Live.esc(term)+"&max=40");
        String feed=new String(xml,"UTF-8");
        if(!feed.contains("<title>NZBIndex</title>"))throw new IOException();
        // The service emits its own download links as http, only accept them on the same HTTPS host.
        feed=feed.replace("http://nzbindex.com/download/","https://nzbindex.com/download/");
        JSONArray list=ReleaseIndex.parse(feed.getBytes("UTF-8"),false);
        JSONArray found=new JSONArray();
        for(int i=0;i<list.length()&&found.length()<5;i++){
            JSONObject row=list.getJSONObject(i);
            String url=row.optString("url"),title=row.optString("title");
            if(!url.matches("https://nzbindex\\.com/download/[A-Za-z0-9-]+\\.nzb"))continue;
            Matcher file=FILE.matcher(title);
            if(!file.find())continue;
            String name=title.substring(0,file.end()).replaceFirst("^\\s*\\[\\d+/\\d+\\]\\s*[- ]*","").replace("\"","").trim();
            if(!relevant(name,term,kind))continue;
            boolean audio=file.group(1).toLowerCase(Locale.ROOT).matches("ogg|m4a|mp3");
            if(!kind.equals("All")&&kind.equals("Music")!=audio)continue;
            found.put(row.put("title",name).put("audio",audio).put("provider","NZBIndex"));
        }
        return new JSONObject().put("rows",found).put("examined",list.length());
    }
    static JSONObject archive(Nexus n,String term,String kind)throws Exception{
        JSONArray found=new JSONArray();
        if(!AfoIndex.get(n.app).source(Live.IA).enabled||Guard.blocked("archive.org"))return new JSONObject().put("rows",found).put("off",true);
        String media=kind.equals("Music")?"audio":kind.equals("All")?"(movies OR audio)":"movies";
        String exp="mediatype:"+media+" AND title:(\""+term+"\") AND format:\"Archive BitTorrent\" AND licenseurl:*creativecommons*";
        JSONArray docs=Live.request("https://archive.org/advancedsearch.php?output=json&rows=160&fl%5B%5D=identifier%2Ctitle%2Cyear%2Cmediatype%2Clicenseurl%2Caccess-restricted-item&q="+Live.esc(exp)).getJSONObject("response").getJSONArray("docs");
        List<JSONObject> hits=new ArrayList<>();
        for(int i=0;i<docs.length();i++){
            JSONObject doc=docs.getJSONObject(i);
            String id=doc.optString("identifier"),title=doc.optString("title"),license=doc.optString("licenseurl");
            if(!id.matches("[A-Za-z0-9_.-]{2,160}")||id.contains("..")||doc.optBoolean("access-restricted-item")||!relevant(title,term,kind))continue;
            if(!Live.pd(license)&&!Collections130.licensed(Collections130.FILMS,license))continue;
            hits.add(doc);
        }
        hits.sort(Comparator.comparingInt(x->x.optString("title").length()+(x.optString("mediatype").equals("audio")?10:0)));
        int tried=0;
        for(JSONObject doc:hits){
            if(++tried>5||found.length()>=4)break;
            String id=doc.optString("identifier");
            JSONObject meta;
            try{meta=Live.request("https://archive.org/metadata/"+id);}catch(Exception e){if(tried==hits.size()&&found.length()==0)throw e;continue;}
            JSONObject m=meta.getJSONObject("metadata");
            String license=m.optString("licenseurl");
            if(!id.equals(m.optString("identifier"))||m.optBoolean("access-restricted-item")||
              (!Live.pd(license)&&!Collections130.licensed(Collections130.FILMS,license)))continue;
            String tags=norm(m.optString("subject")+" "+m.optString("creator")+" "+m.optString("title"));
            boolean animated=tags.matches(".*\\b(anime|animation|animated|morevna)\\b.*");
            if(kind.equals("Anime")&&!animated)continue;
            JSONArray files=meta.getJSONArray("files"),options=new JSONArray();
            boolean tor=false,audio=doc.optString("mediatype").equals("audio");
            long size=0;
            for(int i=0;i<files.length();i++){
                JSONObject f=files.getJSONObject(i);
                String file=f.optString("name");
                if(f.optBoolean("private"))continue;
                if(file.equals(id+"_archive.torrent"))tor=true;
                String mime=NativeMedia.type(file);
                if(mime!=null&&mime.startsWith(audio?"audio/":"video/")&&!BAD.matcher(norm(file)).find()&&f.optLong("size")>0&&file.length()<350){
                    size=Math.max(size,f.optLong("size"));
                    if(options.length()<150)options.put(new JSONObject().put("file",file).put("bytes",f.optLong("size")));
                }
            }
            if(!tor||size==0)continue;
            // Only provider-listed files on the same item. Do not accept fetch addresses from the UI.
            String category=audio?"Music":kind.equals("All")?(animated?"Anime":"Movie"):kind;
            Live.Pick origin=new Live.Pick(id,doc.getString("title"),category,Live.IA,"https://archive.org/details/"+id,0);
            Startup.mirrors(origin,meta);
            for(int j=0;j<options.length();j++){
                JSONObject option=options.getJSONObject(j);
                String file=option.getString("file");
                if(file.contains("/")||file.contains("\\")||file.contains(".."))continue;
                String address="https://archive.org/download/"+id+"/"+Live.esc(file);
                if(address.length()>2400)continue;
                Live.Pick pick=new Live.Pick(id,options.length()>1?file:origin.title,category,Live.IA,origin.source,0,id+"#media#"+file);
                pick.urls=new String[]{address};
                pick.add(0,address);
                pick.quality="Direct";
                pick.bases.addAll(origin.bases);
                option.put("key",n.remember(pick).key).put("kind",category);
            }
            found.put(new JSONObject().put("title",doc.getString("title")).put("type","Torrent").put("provider","Internet Archive")
                .put("url","https://archive.org/download/"+id+"/"+id+"_archive.torrent").put("files",options).put("bytes",size).put("animated",animated).put("audio",audio).put("year",doc.optString("year","")));
        }
        return new JSONObject().put("rows",found).put("examined",docs.length());
    }
}
