package app.allforone.host;

import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.util.Xml;
import org.xmlpull.v1.XmlPullParser;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

final class FeedIndex {
    static void schema(SQLiteDatabase d){
        d.execSQL("CREATE TABLE IF NOT EXISTS feeds(id TEXT PRIMARY KEY,name TEXT,url TEXT,kind TEXT,stamp INTEGER)");
        d.execSQL("CREATE TABLE IF NOT EXISTS episodes(feed TEXT,label TEXT,title TEXT,url TEXT,PRIMARY KEY(feed,url))");
    }
    static URL publicFeed(String value)throws Exception{
        URL u=Sources.validate(value);
        if(u.getQuery()!=null||u.getRef()!=null||(u.getPort()!=443&&u.getPort()!=-1))throw new IOException("Use a public HTTPS feed without tokens.");
        return u;
    }
    static LinkedHashMap<String,String> read(String url,String kind)throws Exception{
        HttpURLConnection c=Sources.request(publicFeed(url).toString(),null,null,null);
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try(InputStream in=TransferMeter.provider(c.getInputStream())){
            byte[] buf=new byte[16384];
            for(int n;(n=in.read(buf))!=-1;){
                if(bytes.size()+n>3000000)throw new IOException("Feed exceeds 3 MB");
                bytes.write(buf,0,n);
            }
        }finally{c.disconnect();}
        XmlPullParser parser=Xml.newPullParser();
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false);
        parser.setInput(new ByteArrayInputStream(bytes.toByteArray()),"UTF-8");
        LinkedHashMap<String,String> rows=new LinkedHashMap<>();
        int entry=0;String title="",media="";
        boolean audio=kind.equals("Music");
        for(int ev=parser.getEventType();ev!=XmlPullParser.END_DOCUMENT&&rows.size()<150;ev=parser.nextToken()){
            if(ev==XmlPullParser.DOCDECL)throw new IOException("Unsupported XML");
            String tag=parser.getName();
            if(ev==XmlPullParser.START_TAG){
                if(parser.getDepth()>32)throw new IOException("Invalid feed");
                if(entry==0&&("item".equals(tag)||"entry".equals(tag))){
                    entry=parser.getDepth();title="";media="";
                }else if(entry>0&&parser.getDepth()==entry+1){
                    if("title".equals(tag))title=parser.nextText().trim();
                    else if("enclosure".equals(tag)||"link".equals(tag)&&"enclosure".equals(parser.getAttributeValue(null,"rel"))){
                        String link=parser.getAttributeValue(null,"link".equals(tag)?"href":"url");
                        try{
                            URL u=Sources.validate(link);
                            if(u.getPort()!=-1&&u.getPort()!=443)continue;
                            String type=String.valueOf(parser.getAttributeValue(null,"type")).toLowerCase(Locale.ROOT);
                            String path=u.getPath().toLowerCase(Locale.ROOT);
                            if(audio?type.startsWith("audio/")||path.matches(".*\\.(mp3|m4a|ogg|opus)$"):
                               type.startsWith("video/")||path.matches(".*\\.(mp4|webm|m3u8|mpd)$"))media=u.toString();
                        }catch(Exception ignore){}
                    }
                }
            }else if(ev==XmlPullParser.END_TAG&&entry==parser.getDepth()&&entry>0){
                if(!title.isEmpty()&&!media.isEmpty())rows.put(media,title.substring(0,Math.min(240,title.length())));
                entry=0;
            }
        }
        if(rows.isEmpty())throw new IOException("No compatible enclosures");
        return rows;
    }
    static JSONArray list(SQLiteDatabase d)throws Exception{
        JSONArray out=new JSONArray();
        try(Cursor c=d.rawQuery("SELECT f.id,f.name,f.kind,f.stamp,count(e.url) FROM feeds f LEFT JOIN episodes e ON f.id=e.feed GROUP BY f.id ORDER BY f.name",null)){
            while(c.moveToNext())out.put(new JSONObject().put("id",c.getString(0)).put("name",c.getString(1)).put("kind",c.getString(2)).put("time",c.getLong(3)).put("count",c.getInt(4)));
        }
        return out;
    }
    static synchronized JSONObject change(AfoIndex index,JSONObject data)throws Exception{
        SQLiteDatabase d=index.getWritableDatabase();
        String op=data.getString("op"),id=data.optString("id"),name=data.optString("name").trim(),kind=data.optString("kind"),url=data.optString("url").trim();
        if("remove".equals(op)){
            d.beginTransaction();
            try{d.delete("episodes","feed=?",new String[]{id});d.delete("feeds","id=?",new String[]{id});d.setTransactionSuccessful();}
            finally{d.endTransaction();}
        }else{
            if(op.equals("update")){
                try(Cursor c=d.rawQuery("SELECT name,kind,url FROM feeds WHERE id=?",new String[]{id})){
                    if(!c.moveToFirst())throw new IOException("Unknown feed");
                    name=c.getString(0);kind=c.getString(1);url=c.getString(2);
                }
            }else if(op.equals("add")){
                id=Engine.id(kind+"|"+url);
                if(AfoIndex.scalar(d,"SELECT COUNT(*) FROM feeds")>=12)throw new IOException("Feed limit");
            }else throw new IOException("Unknown operation");
            if(!Live.KINDS.contains(kind)||kind.equals("Manga")||name.isEmpty()||name.length()>64)throw new IOException("Invalid feed settings");
            LinkedHashMap<String,String> rows=read(url,kind);
            d.beginTransaction();
            try{
                d.execSQL("INSERT OR REPLACE INTO feeds VALUES(?,?,?,?,?)",new Object[]{id,name,url,kind,System.currentTimeMillis()});
                d.delete("episodes","feed=?",new String[]{id});
                for(Map.Entry<String,String> e:rows.entrySet())
                    d.execSQL("INSERT OR REPLACE INTO episodes VALUES(?,?,?,?)",new Object[]{id,AfoIndex.label(e.getValue()),e.getValue(),e.getKey()});
                d.setTransactionSuccessful();
            }finally{d.endTransaction();}
        }
        return index.manage(new JSONObject());
    }
    static JSONObject join(AfoIndex index,JSONObject data,String kind,String term)throws Exception{
        JSONArray rows=data.getJSONArray("rows");String k=AfoIndex.label(term);
        try(Cursor c=index.getReadableDatabase().rawQuery("SELECT f.name,e.title,e.url FROM episodes e JOIN feeds f ON e.feed=f.id WHERE f.kind=? AND instr(e.label,?)>0 ORDER BY f.stamp DESC,e.rowid LIMIT 50",new String[]{kind,k})){
            int count=0;
            while(c.moveToNext()){
                rows.put(new JSONObject().put("provider",c.getString(0)).put("title",c.getString(1)).put("kind",kind).put("source",c.getString(2)).put("feedMedia",true).put("indexed",true).put("standalone",true));count++;
            }
            if(count>0)data.getJSONArray("checks").put(new JSONObject().put("name","Added feeds").put("count",count).put("indexed",true));
        }
        return data;
    }
}
