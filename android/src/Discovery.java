package app.allforone.host;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

final class Discovery {
    static String get(String url,JSONObject body)throws Exception{
        HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(12000);conn.setReadTimeout(15000);
        conn.setRequestProperty("User-Agent","AllForOneAndroid/0.7 (personal media catalogue)");
        conn.setRequestProperty("Accept","application/json");
        try{
            if(body!=null){
                conn.setRequestProperty("Content-Type","application/json");
                conn.setDoOutput(true);
                try(OutputStream out=conn.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
            }
            try(InputStream in=TransferMeter.provider(conn.getInputStream())){
                ByteArrayOutputStream buf=new ByteArrayOutputStream();
                byte[] b=new byte[8192];int n;
                while((n=in.read(b))!=-1){
                    if(buf.size()+n>3000000)throw new IOException();
                    buf.write(b,0,n);
                }
                return buf.toString("UTF-8");
            }
        }finally{conn.disconnect();}
    }
    static void add(JSONArray rows,String kind,String name,String desc,String year,String art,String url)throws JSONException{
        desc=desc.replaceAll("<[^>]*>","").replace("&amp;","&");
        rows.put(new JSONObject().put("title",name).put("kind",kind).put("about",desc.substring(0,Math.min(600,desc.length())))
            .put("year",year.equals("null")?"":year).put("art",art).put("url",url));
    }
    static JSONArray find(String kind,String query)throws Exception{
        if(query.length()>80)throw new IOException();
        JSONArray rows=new JSONArray();
        String q=URLEncoder.encode(query.trim(),"UTF-8");
        if(kind.equals("Movie")){
            JSONArray all=new JSONObject(get("https://www.wikidata.org/w/api.php?action=wbsearchentities&search="+q+"&language=en&format=json&limit=25",null)).getJSONArray("search");
            for(int i=0;i<all.length();i++){
                JSONObject r=all.getJSONObject(i);
                String about=r.optString("description");
                if(about.contains("film")||about.contains("movie"))
                    add(rows,kind,r.getString("label"),about,about.matches("^(19|20)[0-9]{2} .*")?about.substring(0,4):"","","https://www.wikidata.org/wiki/"+r.getString("id"));
            }
        }else if(kind.equals("Series")){
            JSONArray all=new JSONArray(get("https://api.tvmaze.com/search/shows?q="+q,null));
            for(int i=0;i<all.length();i++){
                JSONObject r=all.getJSONObject(i).getJSONObject("show"),img=r.optJSONObject("image");
                JSONObject channel=r.optJSONObject("webChannel");
                String label=channel==null?"":channel.optString("name","");
                boolean animated="Animation".equalsIgnoreCase(r.optString("type"))&&"Japanese".equals(r.optString("language"));
                add(rows,animated?"Anime":kind,r.getString("name"),r.optString("summary"),r.optString("premiered").split("-")[0],
                    img==null?"":img.optString("medium"),r.getString("url"));
                JSONObject external=r.optJSONObject("externals");
                String imdb=external==null?"":external.optString("imdb","");
                if(imdb.matches("tt[0-9]{6,12}"))rows.getJSONObject(rows.length()-1).put("imdb",imdb);
                if(!label.isEmpty())rows.getJSONObject(rows.length()-1).put("channel",label);
            }
        }else if(kind.equals("Manga")||kind.equals("Anime")){
            JSONObject body=new JSONObject().put("query","query($t:String,$k:MediaType){Page(perPage:12){media(search:$t,type:$k,isAdult:false){episodes title{english romaji}startDate{year}siteUrl coverImage{large} description(asHtml:false)}}}")
                .put("variables",new JSONObject().put("t",query).put("k",kind.toUpperCase(java.util.Locale.ROOT)));
            JSONArray all=new JSONObject(get("https://graphql.anilist.co",body)).getJSONObject("data").getJSONObject("Page").getJSONArray("media");
            for(int i=0;i<all.length();i++){
                JSONObject r=all.getJSONObject(i),title=r.getJSONObject("title");
                add(rows,kind,title.isNull("english")?title.getString("romaji"):title.getString("english"),r.optString("description"),
                   r.getJSONObject("startDate").optString("year"),r.getJSONObject("coverImage").optString("large"),r.getString("siteUrl"));
                rows.getJSONObject(rows.length()-1).put("episodes",r.optInt("episodes"));
            }
        }
        return rows;
    }
}
