package app.allforone.host;

import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import java.util.*;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

// Only used while holding Spool.class. The cache contains opaque row keys
// and authenticated, encrypted labels, never a clear name or local IP.
final class UsageLedger {
    static final long DAY=86400000L;
    private static final Map<String,String> names=new HashMap<>();
    private static final Map<String,String> ids=new HashMap<>();
    private static final Map<String,Long> saved=new HashMap<>();
    static void schema(SQLiteDatabase db){
        db.execSQL("CREATE TABLE IF NOT EXISTS labels437(k TEXT PRIMARY KEY,body BLOB,iv BLOB)");
        db.execSQL("CREATE TABLE IF NOT EXISTS delivery437(t INTEGER,k TEXT,tx INTEGER,PRIMARY KEY(t,k)) WITHOUT ROWID");
        prune(db,System.currentTimeMillis());
    }
    static void reset(){
        names.clear();ids.clear();saved.clear();
    }
    static void clear(SQLiteDatabase db){
        if(db!=null){
            db.beginTransaction();
            try{
                for(String table:new String[]{"usage435","delivery437","labels437"})db.delete(table,null,null);
                db.setTransactionSuccessful();
            }finally{db.endTransaction();}
        }
        reset();
        TransferMeter.reset();
    }
    static void prune(SQLiteDatabase db,long now){
        String[] range={""+(now-7*DAY),""+now};
        db.delete("usage435","t<=? OR t>?",range);
        if(db.delete("delivery437","t<=? OR t>?",range)>0){
            db.execSQL("DELETE FROM labels437 WHERE k NOT IN (SELECT k FROM delivery437)");
            names.clear();ids.clear();
        }
    }
    private static void labels(SQLiteDatabase db)throws Exception{
        try(Cursor c=db.rawQuery("SELECT k,body,iv FROM labels437",null)){
            while(c.moveToNext()){
                String key=c.getString(0);
                if(names.containsKey(key))continue;
                Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE,Spool.key,new GCMParameterSpec(128,c.getBlob(2)));
                cipher.updateAAD(("delivery:"+key).getBytes("UTF-8"));
                try{
                    String text=new String(cipher.doFinal(c.getBlob(1)),"UTF-8");
                    names.put(key,text);ids.put(text,key);
                }catch(javax.crypto.AEADBadTagException corrupt){names.put(key,"Other\nOther");}
            }
        }
    }
    static Map<String,Long> save(SQLiteDatabase db,long minute,Map<TransferMeter.Lane,long[]> players)throws Exception{
        labels(db);
        Map<String,Long> updates=new HashMap<>();
        for(Map.Entry<TransferMeter.Lane,long[]> e:players.entrySet()){
            String pair=e.getKey().profile+"\n"+e.getKey().device;
            long total=e.getValue()[0],sent=total-saved.getOrDefault(pair,0L);
            if(sent<=0)continue;
            String id=ids.get(pair);
            if(id==null){
                id=UUID.randomUUID().toString();
                Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE,Spool.key);
                cipher.updateAAD(("delivery:"+id).getBytes("UTF-8"));
                db.execSQL("INSERT INTO labels437 VALUES(?,?,?)",new Object[]{id,cipher.doFinal(pair.getBytes("UTF-8")),cipher.getIV()});
                ids.put(pair,id);names.put(id,pair);
            }
            db.execSQL("INSERT OR IGNORE INTO delivery437 VALUES(?,?,0)",new Object[]{minute,id});
            db.execSQL("UPDATE delivery437 SET tx=tx+? WHERE t=? AND k=?",new Object[]{sent,minute,id});
            updates.put(pair,total);
        }
        return updates;
    }
    static void commit(Map<String,Long> updates){saved.putAll(updates);}
    static void rollback(){ids.clear();names.clear();}
    static JSONArray report(SQLiteDatabase db,long now)throws Exception{
        Map<String,long[]> totals=new LinkedHashMap<>();
        try(Cursor c=db.rawQuery("SELECT k,CAST((?-t)/86400000 AS INTEGER) AS age,SUM(tx) FROM delivery437 WHERE t>? AND t<=? GROUP BY k,age",new String[]{""+now,""+(now-7*DAY),""+now})){
            while(c.moveToNext()){
                String key=c.getString(0);
                if(!totals.containsKey(key))totals.put(key,new long[7]);
                totals.get(key)[6-c.getInt(1)]=c.getLong(2);
            }
        }
        JSONArray out=new JSONArray();
        for(String k:totals.keySet()){
            String[] pair=names.getOrDefault(k,"Other\nOther").split("\n",2);
            out.put(new JSONObject().put("profile",pair[0]).put("device",pair[1]).put("days",new JSONArray(totals.get(k))));
        }
        return out;
    }
}

