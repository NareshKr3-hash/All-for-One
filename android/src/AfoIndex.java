package app.allforone.host;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.*;
import java.util.*;
import org.json.*;

/** Small, phone-local catalogue. No credentials, accounts or playback history here. */
final class AfoIndex extends SQLiteOpenHelper {
    private static AfoIndex instance;
    static synchronized AfoIndex get(Context c){
        if(instance==null)instance=new AfoIndex(c.getApplicationContext());
        return instance;
    }
    private AfoIndex(Context c){super(c,"afo-index.db",null,2);}
    public void onCreate(SQLiteDatabase db){
        FeedIndex.schema(db);
        db.execSQL("CREATE TABLE editions(id TEXT PRIMARY KEY,kind TEXT,provider TEXT,label TEXT,record TEXT,stamp INTEGER)");
        db.execSQL("CREATE INDEX names ON editions(kind,label)");
        db.execSQL("CREATE TABLE searches(provider TEXT,kind TEXT,term TEXT,keysJson TEXT,stamp INTEGER,PRIMARY KEY(provider,kind,term))");
        db.execSQL("CREATE TABLE sources(provider TEXT PRIMARY KEY,enabled INTEGER DEFAULT 1,priority INTEGER DEFAULT 5,ms INTEGER DEFAULT -1,success INTEGER DEFAULT 0,miss INTEGER DEFAULT 0,last INTEGER DEFAULT 0)");
    }
    public void onUpgrade(SQLiteDatabase db,int from,int to){if(from==1)FeedIndex.schema(db);}
    static String label(String s){return Live.clean(s).toLowerCase(Locale.ROOT).replace(" ","");}
    long revision;
    synchronized long epoch(){return revision;}
    static class Source {
        boolean enabled=true;
        int priority=5,ms=-1,success,miss;
        long last;
    }
    synchronized Source source(String name){
        Source s=new Source();
        try(Cursor c=getReadableDatabase().rawQuery("SELECT enabled,priority,ms,success,miss,last FROM sources WHERE provider=?",new String[]{name})){
            if(c.moveToFirst()){s.enabled=c.getInt(0)==1;s.priority=c.getInt(1);s.ms=c.getInt(2);s.success=c.getInt(3);s.miss=c.getInt(4);s.last=c.getLong(5);}
        }
        return s;
    }
    static long scalar(SQLiteDatabase d,String sql,String...args){
        return android.database.DatabaseUtils.longForQuery(d,sql,args);
    }
    synchronized JSONObject manage(JSONObject input)throws Exception {
        SQLiteDatabase d=getWritableDatabase();
        String op=input.optString("op","list");
        if(op.equals("clear")){
            d.beginTransaction();
            try{d.delete("searches",null,null);d.delete("editions",null,null);d.execSQL("UPDATE sources SET ms=-1,success=0,miss=0,last=0");d.setTransactionSuccessful();revision++;}
            finally{d.endTransaction();}
        }else if(op.equals("save")){
            String name=input.getString("provider");int priority=input.getInt("priority");
            boolean valid=false;
            for(Providers.Plugin p:Providers.registry)if(p.name.equals(name))valid=true;
            if(!valid||priority<1||priority>9)throw new IllegalArgumentException();
            d.execSQL("INSERT OR IGNORE INTO sources(provider) VALUES(?)",new Object[]{name});
            d.execSQL("UPDATE sources SET enabled=?,priority=? WHERE provider=?",new Object[]{input.getBoolean("enabled")?1:0,priority,name});
            revision++;
        }else if(!op.equals("list"))throw new IllegalArgumentException();
        JSONArray out=new JSONArray();
        for(Providers.Plugin p:Providers.registry){
            Source s=source(p.name);
            out.put(new JSONObject().put("name",p.name).put("types",p.types).put("enabled",s.enabled).put("priority",s.priority)
                .put("count",scalar(d,"SELECT COUNT(*) FROM editions WHERE provider=?",p.name)).put("ms",s.ms)
                .put("success",s.success).put("miss",s.miss).put("last",s.last));
        }
        return new JSONObject().put("providers",out).put("feeds",FeedIndex.list(d)).put("count",scalar(d,"SELECT COUNT(*) FROM editions")+scalar(d,"SELECT COUNT(*) FROM episodes"));
    }
    static JSONObject pack(Live.Pick p)throws Exception{
        JSONObject obj=new JSONObject().put("id",p.archiveId).put("title",p.title).put("kind",p.kind).put("provider",p.provider)
          .put("source",p.source).put("year",p.year).put("credit",p.attribution);
        // Commons supplies its static URLs in the search response. Other providers resolve afresh.
        if(p.provider.equals(Live.WM)){
            JSONArray links=new JSONArray();
            for(String url:p.ranked.values())links.put(url);
            obj.put("links",links).put("pages",p.pages);
        }
        return obj;
    }
    static Live.Pick unpack(String text)throws Exception{
        JSONObject o=new JSONObject(text);
        Live.Pick p=new Live.Pick(o.getString("id"),o.getString("title"),o.getString("kind"),o.getString("provider"),o.getString("source"),o.optInt("pages"));
        p.year=o.optString("year");p.attribution=o.optString("credit");
        JSONArray links=o.optJSONArray("links");
        if(links!=null)for(int i=0;i<links.length();i++)p.add(i,links.getString(i));
        return p;
    }
    synchronized void record(long version,String provider,String kind,String term,List<Live.Pick> rows,long ms)throws Exception{
        if(version!=revision)return;
        SQLiteDatabase d=getWritableDatabase();long now=System.currentTimeMillis();
        d.beginTransaction();
        try{
            d.execSQL("INSERT OR IGNORE INTO sources(provider) VALUES(?)",new Object[]{provider});
            d.execSQL("UPDATE sources SET ms=?,last=?,"+(rows==null?"miss=miss+1":"success=success+1")+" WHERE provider=?",new Object[]{ms,now,provider});
            if(rows!=null){
                JSONArray keys=new JSONArray();
                for(Live.Pick p:rows){
                    keys.put(p.key);
                    d.execSQL("INSERT OR REPLACE INTO editions VALUES(?,?,?,?,?,?)",new Object[]{p.key,kind,provider,label(p.title),pack(p).toString(),now});
                }
                d.execSQL("INSERT OR REPLACE INTO searches VALUES(?,?,?,?,?)",new Object[]{provider,kind,term.toLowerCase(Locale.ROOT),keys.toString(),now});
                d.execSQL("DELETE FROM searches WHERE rowid IN (SELECT rowid FROM searches ORDER BY stamp DESC LIMIT -1 OFFSET 600)");
                d.execSQL("DELETE FROM editions WHERE rowid IN (SELECT rowid FROM editions ORDER BY stamp DESC LIMIT -1 OFFSET 3500)");
            }
            d.setTransactionSuccessful();
        }finally{d.endTransaction();}
    }
    synchronized List<Live.Pick> recent(String name,String kind,String term,long ttl)throws Exception{
        SQLiteDatabase db=getReadableDatabase();
        try(Cursor c=db.rawQuery("SELECT keysJson,stamp FROM searches WHERE provider=? AND kind=? AND term=?",new String[]{name,kind,term.toLowerCase(Locale.ROOT)})){
            if(!c.moveToFirst())return null;
            long age=System.currentTimeMillis()-c.getLong(1);
            JSONArray keys=new JSONArray(c.getString(0));
            if(age<0||age>ttl||keys.length()==0&&age>30000)return null;
            List<Live.Pick> out=new ArrayList<>();
            for(int i=0;i<keys.length();i++){
                try(Cursor item=db.rawQuery("SELECT record FROM editions WHERE id=?",new String[]{keys.getString(i)})){
                    if(!item.moveToFirst())return null;
                    out.add(unpack(item.getString(0)));
                }
            }
            return out;
        }
    }
    synchronized JSONObject find(Nexus n,String kind,String term)throws Exception{
        String k=label(term);
        JSONArray rows=new JSONArray();Set<String> seen=new HashSet<>();
        String sql="SELECT e.record FROM editions e JOIN sources s ON s.provider=e.provider WHERE e.kind=? AND s.enabled=1 AND instr(e.label,?)>0 ORDER BY (e.label=?) DESC,s.priority ASC,e.stamp DESC LIMIT 80";
        try(Cursor c=getReadableDatabase().rawQuery(sql,new String[]{kind,k,k})){
            while(c.moveToNext()){
                Live.Pick p=unpack(c.getString(0));
                if(seen.add(p.source))rows.put(n.remember(p).info().put("indexed",true));
            }
        }
        return new JSONObject().put("rows",rows).put("failed",new JSONArray()).put("checks",new JSONArray().put(new JSONObject().put("name","AFO index").put("count",rows.length()).put("indexed",true)));
    }
}
