package app.allforone.host;
import org.json.*;
import java.io.IOException;
import java.util.regex.*;

final class ServerSearch {
    static final String META="https://v3-cinemeta.strem.io/";
    static final String DEX="https://api.mangadex.org/";
    static String attr(String tag,String key){
        Matcher m=Pattern.compile(" "+key+"=\"([^\"]{1,800})\"").matcher(tag);
        return m.find()?m.group(1).replace("&amp;","&").replace("&#39;","'").replace("&quot;","\""):"";
    }
    static JSONObject find(String key,String q,String kind,int offset)throws Exception{
        JSONArray rows=new JSONArray();
        String host=key.startsWith("weeb")?"weebcentral.com":key.equals("mirror")?"netmirror.film":key.startsWith("dex")?"api.mangadex.org":"v3-cinemeta.strem.io";
        if(Guard.blocked(host))throw new IOException();
        if(key.equals("weeb")){
            String html=Discovery.get("https://weebcentral.com/search/data?text="+Live.esc(q),null);
            Matcher m=Pattern.compile("href=\"https://weebcentral.com/series/([A-Z0-9]{26})/([A-Za-z0-9-]{1,160})\"").matcher(html);
            java.util.HashSet<String> ids=new java.util.HashSet<>();
            while(m.find()&&rows.length()<4)if(ids.add(m.group(1)))rows.put(new JSONObject().put("id",m.group(1)).put("title",m.group(2).replace('-',' ')));
        }else if(key.equals("weebFeed")){
            if(!q.matches("[A-Z0-9]{26}"))throw new IOException();
            String html=Discovery.get("https://weebcentral.com/series/"+q,null);
            Matcher m=Pattern.compile("href=\"/chapters/([A-Z0-9]{26})\"").matcher(html);
            while(m.find()&&rows.length()<2000){
                int end=html.indexOf("</a>",m.end());
                if(end<0||end-m.end()>3000)continue;
                Matcher label=Pattern.compile("Chapter [0-9]+(?:\\.[0-9]+)?").matcher(html.substring(m.end(),end));
                if(label.find())rows.put(new JSONObject().put("id",m.group(1)).put("name",label.group()));
            }
        }else if(key.equals("mirror")){
            String html=Discovery.get("https://netmirror.film/search?q="+Live.esc(q),null);
            Matcher m=Pattern.compile("<a class=\"c-img js-card\" [^>]{1,4000}>").matcher(html);
            while(m.find()&&rows.length()<16){
                String tag=m.group(),play=attr(tag,"data-play");
                if(!play.matches("/play/[0-9]{1,25}\\?dp=[a-zA-Z0-9_%+-]+&t=[^\\s#]{1,500}"))continue;
                rows.put(new JSONObject().put("title",attr(tag,"data-title")).put("year",attr(tag,"data-year"))
                    .put("tv",attr(tag,"data-type").equals("tv")).put("play",play));
            }
        }else if(key.equals("films")||key.equals("shows")){
            boolean tv=key.equals("shows");
            JSONArray data=Live.request(META+"catalog/"+(tv?"series":"movie")+"/top/search="+Live.esc(q)+".json").getJSONArray("metas");
            for(int i=0;i<data.length();i++){
                JSONObject x=data.getJSONObject(i);
                if(!x.optString("id").matches("tt[0-9]{6,12}"))continue;
                rows.put(new JSONObject().put("id",x.getString("id")).put("tv",tv).put("title",x.optString("name")).put("year",x.optString("releaseInfo")));
            }
        }else if(key.equals("tmdb")){
            if(!q.matches("tt[0-9]{6,12}"))throw new IOException();
            JSONObject m=Live.request(META+"meta/"+(kind.equals("Movie")?"movie":"series")+"/"+q+".json").getJSONObject("meta");
            if(!q.equals(m.optString("id")))throw new IOException();
            JSONArray videos=m.optJSONArray("videos"),episodes=new JSONArray();
            if(videos!=null)for(int i=0;i<videos.length()&&episodes.length()<3500;i++){
                JSONObject x=videos.optJSONObject(i);
                if(x==null||x.optInt("season")<1||x.optInt("episode")<1)continue;
                String date=x.optString("released");
                if(date.length()>=10&&date.substring(0,10).compareTo(java.time.LocalDate.now().toString())>0)continue;
                episodes.put(new JSONArray().put(x.optInt("season")).put(x.optInt("episode")));
            }
            return new JSONObject().put("tmdb",m.optLong("moviedb_id")).put("episodes",episodes);
        }else if(key.equals("dex")){
            JSONArray data=Live.request(DEX+"manga?limit=8&contentRating%5B%5D=safe&contentRating%5B%5D=suggestive&title="+Live.esc(q)).getJSONArray("data");
            for(int i=0;i<data.length();i++){
                JSONObject x=data.getJSONObject(i),t=x.getJSONObject("attributes").getJSONObject("title");
                rows.put(new JSONObject().put("id",x.getString("id")).put("title",t.optString("en",t.optString("ja-ro",t.optString(t.keys().next())))));
            }
        }else{
            if(!q.matches("[0-9a-f-]{36}"))throw new IOException();
            if(key.equals("dexPages"))return Live.request(DEX+"at-home/server/"+q+"?forcePort443=true");
            if(offset<0||offset>9900)throw new IOException();
            JSONObject feed=Live.request(DEX+"manga/"+q+"/feed?translatedLanguage%5B%5D=en&order%5Bchapter%5D=asc&limit=100&offset="+offset);
            JSONArray data=feed.getJSONArray("data");
            for(int i=0;i<data.length();i++){
                JSONObject x=data.getJSONObject(i),a=x.getJSONObject("attributes");
                if(!a.isNull("externalUrl")||a.optInt("pages")<1||a.optInt("pages")>200)continue;
                rows.put(new JSONObject().put("id",x.getString("id")).put("chapter",a.optString("chapter","")).put("pages",a.optInt("pages")));
            }
            return new JSONObject().put("rows",rows).put("more",offset+100<Math.min(10000,feed.optInt("total")));
        }
        return new JSONObject().put("rows",rows);
    }
}
