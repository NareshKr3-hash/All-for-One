package app.allforone.host;

import java.util.*;
import org.json.*;
import android.net.Uri;

/** A fixed set of public album identifiers. Provider access stays under the archive switch. */
final class MusicAlbums {
    private static final List<String> ALBUMS=Arrays.asList(
        "loyalty-freak-music-lofi-ambient-songs",
        "OpenGoldbergVariations",
        "Komiku-Poupis_incredible_adventures",
        "LoyaltyFreakMusic-ROLLERDISCODANCEDANCE",
        "musopen-chopin",
        "Komiku-TaleOnTheLate",
        "LoyaltyFreakMusicMELODIESWITHABEAT2018030251947223",
        "bach-well-tempered-clavier-book-1",
        "komiku-animal-summer-music-camp",
        "loyalty-freak-music-chill-for-real",
        "pandacd-715-js-bach-the-art-of-the-fugue-kunst-der-fuge-bwv-1080",
        "Komiku-ItsTimeForAdventureVol2");
    static boolean available(Hub h){
        return !Guard.blocked("archive.org")&&AfoIndex.get(h.context).source(Live.IA).enabled;
    }
    static JSONArray tracks(Hub h,String id)throws Exception{
        JSONArray tracks=new JSONArray();
        if(!ALBUMS.contains(id)||!available(h))return tracks;
        JSONObject data=Live.request("https://archive.org/metadata/"+id);
        JSONObject album=data.getJSONObject("metadata");
        if(!Live.pd(album.optString("licenseurl"))||data.optBoolean("is_dark")||album.optBoolean("access-restricted-item"))return tracks;
        JSONArray files=data.getJSONArray("files");
        for(int i=0;i<files.length()&&tracks.length()<100;i++){
            JSONObject f=files.getJSONObject(i);
            String file=f.optString("name");
            if(f.optBoolean("private")||!file.matches("(?i)[^/\\\\]{1,225}\\.mp3"))continue;
            String src="https://archive.org/download/"+id+"/"+Uri.encode(file);
            Live.Pick p=new Live.Pick(id,f.optString("title",file.substring(0,file.length()-4)),"Music",Live.IA,src,0,src);
            p.urls=new String[]{src};h.nexus().remember(p);
            tracks.put(new JSONObject().put("title",p.title).put("src","/nexus/"+p.key).put("album",album.optString("title"))
                .put("artist",f.optString("artist",album.optString("creator"))));
        }
        return tracks;
    }
}
