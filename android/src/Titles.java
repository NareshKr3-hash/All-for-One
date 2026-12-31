package app.allforone.host;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
final class Titles {
    static String normalize(String q){
        String s=q.trim().replaceAll("(?<=[a-z])(?=[A-Z])"," ").replaceAll("\\s+"," ");
        if(s.matches("(?i)one[\\s._-]*piece"))return "One Piece";
        return s;
    }
    static JSONArray find(String kind,String raw)throws Exception{
        String term=normalize(raw);
        if(term.length()<1||term.length()>80)throw new IllegalArgumentException();
        String q=Live.esc(term);
        JSONArray out=new JSONArray();
        try{
            if(kind.equals("Anime")||kind.equals("Manga")){
                String type=kind.toLowerCase(Locale.ROOT);
                JSONArray data=Live.request("https://kitsu.io/api/edge/"+type+"?filter%5Btext%5D="+q+"&page%5Blimit%5D=8").getJSONArray("data");
                for(int i=0;i<data.length();i++){
                    JSONObject row=data.getJSONObject(i),a=row.getJSONObject("attributes");
                    if(a.optBoolean("nsfw")||"R18".equals(a.optString("ageRating")))continue;
                    String title=a.optString("canonicalTitle"),url="https://kitsu.app/"+type+"/"+row.getString("id");
                    String date=a.optString("startDate","");
                    JSONObject poster=a.optJSONObject("posterImage");
                    String format=kind.equals("Anime")&&"movie".equalsIgnoreCase(a.optString("subtype"))?"Movie":kind;
                    Discovery.add(out,format,title,a.optString("synopsis",""),date.length()>=4?date.substring(0,4):"",poster==null?"":poster.optString("small"),url);
                    JSONObject result=out.getJSONObject(out.length()-1).put("provider","Kitsu");
                }
            }else if(kind.equals("Movie")){
                JSONArray docs=Live.request("https://api.wikimedia.org/core/v1/wikipedia/en/search/page?limit=10&q="+q+"%20film").getJSONArray("pages");
                for(int i=0;i<docs.length();i++){
                    JSONObject d=docs.getJSONObject(i);String desc=d.optString("description",""),title=d.getString("title");
                    if(!(desc+" "+title).toLowerCase(Locale.ROOT).matches("(?s).*\\b(film|movie|cinema)\\b.*"))continue;
                    Matcher year=Pattern.compile("\\b(18|19|20)\\d\\d\\b").matcher(desc+" "+title);
                    String released=year.find()?year.group():"";
                    Discovery.add(out,kind,title,desc,released,"","https://en.wikipedia.org/wiki/"+Live.esc(d.getString("key")));
                    out.getJSONObject(out.length()-1).put("provider","Wikipedia");
                }
            }else if(kind.equals("Music")){
                for(String entity:new String[]{"musicArtist","podcast"}){
                    try{
                        JSONArray docs=Live.request("https://itunes.apple.com/search?limit=5&entity="+entity+"&term="+q).getJSONArray("results");
                        for(int i=0;i<docs.length();i++){
                            JSONObject d=docs.getJSONObject(i);boolean pod=entity.equals("podcast");
                            String url=d.optString(pod?"collectionViewUrl":"artistLinkUrl");
                            if(!url.startsWith("https://"))continue;
                            Discovery.add(out,pod?"Podcast":"Artist",d.optString(pod?"collectionName":"artistName"),d.optString("primaryGenreName"),"",d.optString("artworkUrl100"),url);
                            JSONObject hit=out.getJSONObject(out.length()-1).put("provider",pod?"Apple Podcasts":"Apple Music");
                            if(pod&&d.optString("feedUrl").startsWith("https://"))hit.put("feed",d.getString("feedUrl"));
                        }
                    }catch(Exception ignored){}
                }
            }
        }catch(Exception ignore){}
        if(out.length()==0&&!kind.equals("Music"))out=Discovery.find(kind,term);
        for(int i=0;i<out.length();i++){
            JSONObject t=out.getJSONObject(i);
            if(!t.has("provider"))t.put("provider",kind.equals("Series")?"TVmaze":kind.equals("Movie")?"Wikidata":"AniList");
        }
        for(int i=0;i<out.length();i++){
            JSONObject row=out.getJSONObject(i);
            String art=row.optString("art");
            if(!art.isEmpty())try{
                if(Guard.blocked(new java.net.URL(art).getHost()))row.put("art","");
            }catch(Exception bad){row.put("art","");}
        }
        return out;
    }
}
