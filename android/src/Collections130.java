package app.allforone.host;

import java.io.*;
import java.util.*;
import org.json.*;

/** Dynamic searches scoped by distributor, collection and format. No download links from search text. */
final class Collections130 {
    static final String FILMS="Blender Foundation", SHOWS="media.ccc.de", ANIME="Morevna Project",
        RECORDS="78 RPM collection", PRINTS="Smithsonian Libraries";
    static final Set<String> names=new HashSet<>(Arrays.asList(FILMS,SHOWS,ANIME,RECORDS,PRINTS));
    static String provider(String kind){
        switch(kind){
            case "Movie":return FILMS;
            case "Anime":return ANIME;
            case "Series":return SHOWS;
            case "Music":return RECORDS;
            case "Manga":return PRINTS;
            default:throw new IllegalArgumentException();
        }
    }
    static boolean licensed(String provider,String license){
        if(provider.equals(RECORDS))return Live.pd(license);
        return license.matches("https?://creativecommons\\.org/licenses/by(-sa)?/[234]\\.0/?");
    }
    static String cleanText(String s){
        return s.replaceAll("[\\p{Cntrl}]"," ").trim();
    }
    static List<Live.Pick> search(String kind,String term)throws Exception{
        String name=provider(kind);
        if(name.equals(SHOWS))return broadcasts(term);
        boolean book=name.equals(PRINTS),music=name.equals(RECORDS);
        String filter=book?"mediatype:texts AND collection:smithsonian AND title:manga AND year:[1600 TO 1929]":
            music?"mediatype:audio AND collection:78rpm AND NOT identifier:loc-jukebox-* AND year:[1880 TO 1922] AND licenseurl:*publicdomain*":
            "mediatype:movies AND creator:\""+name+"\" AND licenseurl:*creativecommons* AND format:(\"h.264\" OR \"MPEG4\" OR \"512Kb MPEG4\")";
        String query=filter+" AND (title:("+term+") OR creator:("+term+"))";
        String endpoint="https://archive.org/advancedsearch.php?output=json&rows=32&fl%5B%5D=identifier%2Ctitle%2Cyear%2Ccreator%2Clicenseurl%2Caccess-restricted-item&q=";
        JSONArray docs=Live.request(endpoint+Live.esc(query)).getJSONObject("response").getJSONArray("docs");
        List<Live.Pick> out=new ArrayList<>();
        for(int i=0;i<docs.length();i++){
            JSONObject d=docs.getJSONObject(i);
            String id=d.optString("identifier"),title=cleanText(d.optString("title","")),license=d.optString("licenseurl");
            if(!id.matches("[a-zA-Z0-9_.-]{2,160}")||id.contains("..")||title.isEmpty()||d.optBoolean("access-restricted-item"))continue;
            if(!book&&!licensed(name,license))continue;
            if(!book&&!music&&(!d.optString("creator").toLowerCase(Locale.ROOT).contains(name.toLowerCase(Locale.ROOT))||
              (id+" "+title).toLowerCase(Locale.ROOT).matches(".*(trailer|teaser|sample|dvdjs|tubeup).*")))continue;
            Live.Pick p=new Live.Pick(id,book?title+" · "+id:title,kind,name,"https://archive.org/details/"+id,0);
            int year=d.optInt("year");
            if(year>0)p.year=String.valueOf(year);
            p.attribution=book?"Smithsonian Libraries · IIIF scans":(music?cleanText(d.optString("creator","Historical recording")):name)+" · "+license;
            out.add(p);
        }
        out.sort(Comparator.comparingInt(p->p.title.equalsIgnoreCase(term)?0:1));
        return out;
    }
    static List<Live.Pick> broadcasts(String term)throws Exception{
        JSONArray events=Live.request("https://api.media.ccc.de/public/events/search?q="+Live.esc(term)).getJSONArray("events");
        List<Live.Pick> out=new ArrayList<>();
        for(int i=0;i<events.length()&&out.size()<14;i++){
            JSONObject e=events.getJSONObject(i);
            String id=e.optString("guid"),title=e.optString("title"),page=e.optString("frontend_link");
            if(!id.matches("[a-fA-F0-9-]{36}")||title.isEmpty())continue;
            if(!page.startsWith("https://media.ccc.de/"))page="https://media.ccc.de/public/events/"+id;
            Live.Pick p=new Live.Pick(id,title,"Series",SHOWS,page,0);
            p.attribution="Conference recording · "+e.optString("conference_title","CCC");
            String date=e.optString("date","");
            if(date.length()>=4)p.year=date.substring(0,4);
            out.add(p);
        }
        return out;
    }
    static void resolve(Live.Pick p)throws Exception{
        if(p.provider.equals(SHOWS)){
            JSONObject event=Live.request("https://api.media.ccc.de/public/events/"+p.archiveId);
            if(!p.archiveId.equals(event.optString("guid")))throw new IOException("Event changed");
            JSONArray files=event.getJSONArray("recordings");
            for(int i=0;i<files.length();i++){
                JSONObject f=files.getJSONObject(i);
                String url=f.optString("recording_url");
                if("video/mp4".equals(f.optString("mime_type"))&&url.startsWith("https://cdn.media.ccc.de/")&&url.endsWith(".mp4"))
                    p.add(url.contains("h264-sd")?0:10,url);
            }
            return;
        }
        JSONObject record=Live.request("https://archive.org/metadata/"+p.archiveId);
        JSONObject meta=record.getJSONObject("metadata");
        boolean music=p.provider.equals(RECORDS);
        if(!p.archiveId.equals(meta.optString("identifier"))||meta.optBoolean("access-restricted-item")||
           !licensed(p.provider,meta.optString("licenseurl")))throw new IOException("Edition unavailable");
        if(music){
            int y=meta.optInt("year");
            String date=meta.optString("date","");
            if(y==0 && date.matches("[0-9]{4}(-[0-9]{2}){0,2}"))y=Integer.parseInt(date.substring(0,4));
            if(y<1880||y>1922||!meta.optString("collection").contains("78rpm"))throw new IOException("Recording outside collection");
        }else if(!meta.optString("creator").toLowerCase(Locale.ROOT).contains(p.provider.toLowerCase(Locale.ROOT)))throw new IOException("Publisher mismatch");
        Startup.mirrors(p,record);
        JSONArray files=record.getJSONArray("files");
        for(int i=0;i<files.length();i++){
            JSONObject f=files.getJSONObject(i);
            String file=f.optString("name"),lower=file.toLowerCase(Locale.ROOT);
            if(file.contains("/")||file.contains("\\")||f.optBoolean("private")||!lower.endsWith(music?".mp3":".mp4")||
               lower.matches(".*(sample|teaser|trailer|preview).*"))continue;
            int rank=lower.endsWith("-en.mp4")?0:lower.endsWith("-en-hq.mp4")?3:lower.endsWith(".ia.mp4")?6:10;
            p.add(rank,"https://archive.org/download/"+p.archiveId+"/"+Live.esc(file));
        }
    }
}
