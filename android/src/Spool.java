package app.allforone.host;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import java.util.concurrent.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import android.security.keystore.*;
import java.security.*;
import java.io.*;

final class Spool {
 static final ThreadLocal<String> user=new ThreadLocal<>();
 static SQLiteDatabase db;
 static SecretKey key;
 static SharedPreferences prefs;
 static long epoch;
 static final ThreadPoolExecutor queue=new ThreadPoolExecutor(1,1,30,TimeUnit.SECONDS,new ArrayBlockingQueue<Runnable>(8),new ThreadPoolExecutor.DiscardPolicy());
 static synchronized void init(Context c){
  if(db!=null)return;
  try{
   prefs=c.getSharedPreferences("afo",0);
   KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
   String alias="afo.spool.400";
   if(!store.containsAlias(alias)){
    KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
    g.init(new KeyGenParameterSpec.Builder(alias,3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
    key=g.generateKey();
   }else key=(SecretKey)store.getKey(alias,null);
   db=SQLiteDatabase.openOrCreateDatabase(new File(c.getCacheDir(),"stream400.db"),null);
   db.execSQL("CREATE TABLE IF NOT EXISTS b(k TEXT PRIMARY KEY,t INTEGER,data BLOB,iv BLOB,owner TEXT)");
   db.execSQL("CREATE TABLE IF NOT EXISTS usage435(t INTEGER PRIMARY KEY,rx INTEGER,tx INTEGER,peak INTEGER)");
   UsageLedger.schema(db);
   if(prefs.getInt("disk400",0)==0)UsageLedger.clear(db);
   trim(0);
  }catch(Exception e){db=null;}
 }
 static long scalar(String sql){return DatabaseUtils.longForQuery(db,sql,null);}
 static synchronized long size(){
  try{return db==null?0:(scalar("pragma page_count")-scalar("pragma freelist_count"))*scalar("pragma page_size");}catch(Exception e){return 0;}
 }
 static synchronized void clear(){
  epoch++;queue.getQueue().clear();
  UsageLedger.clear(db);
  if(db!=null){db.delete("b",null,null);db.execSQL("VACUUM");}
 }
 static synchronized void resize(){if(db!=null){if(prefs.getInt("disk400",0)==0)clear();else trim(0);}}
 static void trim(int count){
  long limit=prefs.getInt("disk400",0)*1048576L;
  db.delete("b","t<?",new String[]{""+(System.currentTimeMillis()-86400000L)});
  while(size()+count>limit&&db.delete("b","k in (select k from b order by t limit 32)",null)>0){}
 }
 static synchronized void put(String k,byte[] data,String account){
  if(db==null||prefs.getInt("disk400",0)==0||Thermal.level()>=2)return;
  long stamp=epoch;
  queue.execute(()->{
   try{
    if(Thermal.level()>=2||new File(db.getPath()).getUsableSpace()<536870912)return;
    String name=Console.id(k);
    String owner=Console.id(account==null?"Guest":account);
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key);c.updateAAD(name.getBytes("UTF-8"));
    byte[] buf=c.doFinal(data);
    synchronized(Spool.class){
     if(stamp!=epoch||prefs.getInt("disk400",0)==0)return;
     org.json.JSONObject cfg=new org.json.JSONObject(prefs.getString("config400","{}"));
     org.json.JSONObject quota=cfg.optJSONObject("quota");
     if(quota!=null&&!cfg.optBoolean("borrow",true)){
      long left=prefs.getInt("disk400",0);
      int auto=0;
      for(String login:prefs.getAll().keySet())if(login.startsWith("auth/")){
       String uid=Console.id(login.substring(5));if(quota.has(uid))left-=quota.getInt(uid);else auto++;
      }
      long budget=1048576L*quota.optLong(owner,Math.max(0,left)/Math.max(1,auto));
      if(buf.length>budget)return;
      String[] arg={owner};
      while(DatabaseUtils.longForQuery(db,"select coalesce(sum(length(data)),0) from b where owner=?",arg)+buf.length>budget){
       if(db.delete("b","k in (select k from b where owner=? order by t limit 4)",arg)==0)return;
      }
     }
     trim(buf.length+16384);
     db.execSQL("INSERT OR REPLACE INTO b VALUES(?,?,?,?,?)",new Object[]{name,System.currentTimeMillis(),buf,c.getIV(),owner});
    }
   }catch(Exception ignored){}
  });
 }
 static synchronized byte[] get(String k){
  if(db==null||prefs.getInt("disk400",0)==0)return null;
  try{
   String name=Console.id(k);
   try(Cursor r=db.rawQuery("SELECT data,iv FROM b WHERE k=? AND t>?",new String[]{name,""+(System.currentTimeMillis()-86400000L)})){
    if(r.moveToFirst()){
     Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,r.getBlob(1)));c.updateAAD(name.getBytes("UTF-8"));return c.doFinal(r.getBlob(0));
    }
   }
  }catch(Exception ignored){}
  return null;
 }
}

