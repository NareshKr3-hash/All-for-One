package app.allforone.host;

import java.io.IOException;
import org.json.*;

// Search only. Player requests go from the browser to the selected publisher.
final class PublisherSearch {
    static JSONObject find(String provider,String kind,String term)throws Exception{
        String q=Live.esc(term);
        String host,path,field;
        switch(provider){
            case "tchncs":
            case "belgium":
            case "miolo":
            case "liberta":
            case "hardlimit":
            case "kockatoo":
            case "infosec":
            case "spectra":
            case "domaine":
            case "ploud":
            case "cemea":
            case "tedomum":
            case "frama":
            case "tilvids":
            case "uno":
            case "blender":
            case "peerTV":
                host=provider.equals("miolo")?"videos.miolo.org":provider.equals("liberta")?"video.liberta.vip":
                    provider.equals("hardlimit")?"video.hardlimit.com":provider.equals("kockatoo")?"tube.kockatoo.org":
                    provider.equals("tchncs")?"tube.tchncs.de":provider.equals("belgium")?"peertube.be":
                    provider.equals("infosec")?"video.infosec.exchange":provider.equals("spectra")?"spectra.video":provider.equals("domaine")?"videos.domainepublic.net":
                    provider.equals("ploud")?"video.ploud.fr":provider.equals("cemea")?"videos.cemea.org":provider.equals("tedomum")?"video.tedomum.net":
                    provider.equals("frama")?"framatube.org":provider.equals("tilvids")?"tilvids.com":
                    provider.equals("uno")?"peertube.uno":provider.equals("blender")?"video.blender.org":"peertube.tv";field="data";
                path="/api/v1/search/videos?count=12&nsfw=false&search="+q;
                break;
            case "peer":
                host="sepiasearch.org";field="data";
                path="/api/v1/search/videos?count=35&nsfw=false&durationMin="+(kind.equals("Movie")?420:900)+"&search="+q;
                break;
            case "daily":
                host="api.dailymotion.com";field="list";
                path="/videos?fields=id,title,owner.screenname,duration,allow_embed,language&limit=40&longer_than="+(kind.equals("Movie")?7:5)+"&search="+q;
                break;
            case "audio":
            case "prints":
                host="api.openverse.org";field="results";
                boolean scans=provider.equals("prints");
                path="/v1/"+(scans?"images":"audio")+"/?license=pdm,cc0&page_size=12&q="+q+
                    (scans&&!term.toLowerCase(java.util.Locale.ROOT).contains("manga")?"%20manga":"");
                break;
            default:throw new IOException();
        }
        if(Guard.blocked(host))throw new IOException();
        JSONArray rows=Live.request("https://"+host+path).getJSONArray(field);
        return new JSONObject().put("rows",rows);
    }
}
