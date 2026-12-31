package app.allforone.host;
import android.app.ActivityManager;
import android.content.*;
import java.io.*;
import java.util.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.*;
import static fi.iki.elonen.NanoHTTPD.*;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;

final class Console {
 static final long start=System.currentTimeMillis();
 static final HashMap<String,Long> tokens=new HashMap<>();
 static final long[] next=new long[2];
 static volatile long power;
 static final int[] failures=new int[2];
 static final long TRUST_MS=90L*86400000;
 static synchronized void forget(Hub h,String key){
  h.prefs.edit().remove("trust400/"+key).remove("expiry410/"+key).apply();
 }
 static synchronized void cleanTrust(Hub h){
  long now=System.currentTimeMillis();
  SharedPreferences.Editor changes=h.prefs.edit();
  for(String k:h.prefs.getAll().keySet())if(k.startsWith("trust400/")){
   String expiry="expiry410/"+k.substring(9);
   if(!h.prefs.contains(expiry))changes.putLong(expiry,now+TRUST_MS);
   else if(h.prefs.getLong(expiry,0)<=now)changes.remove(k).remove(expiry);
  }
  changes.apply();
 }
 static synchronized void closeRemote(){tokens.keySet().removeIf(k->k.startsWith("__Host-owner"));}
 static int number(JSONObject obj,String field)throws Exception{
  if(!(obj.get(field) instanceof Integer))throw new JSONException("Expected an integer");
  return obj.getInt(field);
 }
 static String id(String s)throws Exception{
  return android.util.Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(s.getBytes("UTF-8")),11);
 }
 static String encode(String pw,String salt)throws Exception{
  return android.util.Base64.encodeToString(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(new PBEKeySpec(pw.toCharArray(),salt.getBytes("UTF-8"),600000,256)).getEncoded(),2);
 }
 static JSONObject cfg(Hub h)throws Exception{
  return new JSONObject(h.prefs.getString("config400","{\"streams\":2,\"each\":1,\"quota\":{},\"borrow\":true,\"personal\":true,\"strategy\":\"Hybrid\",\"mode\":\"Trusted devices\"}"));
 }
 static JSONObject test(Hub h)throws Exception{
  File f=File.createTempFile("afo","test",h.context.getCacheDir());
  long free=f.getUsableSpace()/1048576;
  long t=System.nanoTime();
  try(FileOutputStream out=new FileOutputStream(f)){
   byte[] block=new byte[262144];new SecureRandom().nextBytes(block);
   for(int i=0;i<16;i++)out.write(block);
   out.getFD().sync();
  }finally{f.delete();}
  int speed=(int)(4000000000L/Math.max(1,System.nanoTime()-t));
  ActivityManager.MemoryInfo m=new ActivityManager.MemoryInfo();h.context.getSystemService(ActivityManager.class).getMemoryInfo(m);
  int count=speed>=10&&m.availMem>536870912&&!m.lowMemory?2:1;
  return new JSONObject().put("streams",count).put("write",speed).put("free",free).put("ram",m.availMem/1048576).put("disk",Math.min(2048,Math.max(0,(free-1024)/256*256)));
 }
 static synchronized Response handle(Hub h,IHTTPSession req,JSONObject d)throws Exception{
  boolean host=h.local;
  String cmd=d.getString("cmd"),key=host?"ownerLocal":"__Host-owner",sid=req.getCookies().read(key);
  if(!host&&!h.prefs.getBoolean("wifiAdmin410",false))return h.json(FORBIDDEN,new JSONObject().put("hostOnly",true));
  if(host&&!Central.gate.equals(req.getCookies().read("afoCentral")))return h.error(FORBIDDEN,"Use the server console on this phone.");
  int zone=host?0:1;
  String secret=h.prefs.getString("admin400",null);
  long now=System.currentTimeMillis();
  long elapsed=android.os.SystemClock.elapsedRealtime();
  tokens.entrySet().removeIf(x->x.getValue()<=elapsed);
  if(cmd.equals("login")||cmd.equals("setup")){
   if(elapsed<next[zone])return h.error(FORBIDDEN,"Please wait.");
   String password=d.getString("password");
   if(password.codePointCount(0,password.length())<8||password.codePointCount(0,password.length())>160)return h.error(BAD_REQUEST,"Use 8–160 characters for the admin password.");
   if(secret==null){
    if(!host||!Central.gate.equals(req.getCookies().read("afoCentral"))||!cmd.equals("setup"))return h.error(FORBIDDEN,"Set up on phone.");
    String salt=Hub.random();JSONObject b=test(h);
    if(h.prefs.getInt("disk400",0)==0)TransferMeter.reset();
    h.prefs.edit().putString("admin400",salt+":"+encode(password,salt)).putString("bench400",b.toString()).putInt("disk400",b.getInt("disk")).putString("config400",cfg(h).put("streams",b.getInt("streams")).toString()).commit();
    if(d.optBoolean("scanSetup"))SourceDiscovery.command(h,"setup",d);
   }else{
    String[] parts=secret.split(":");
    if(!cmd.equals("login")||!MessageDigest.isEqual(encode(password,parts[0]).getBytes("UTF-8"),parts[1].getBytes("UTF-8"))){
     if(++failures[zone]>=5){next[zone]=elapsed+60000;failures[zone]=0;}return h.error(FORBIDDEN,"Access denied.");
    }
   }
   failures[zone]=0;
   String grant=Hub.random();
   if(tokens.size()>=32)tokens.remove(Collections.min(tokens.entrySet(),Map.Entry.comparingByValue()).getKey());
   tokens.put(key+grant,elapsed+3600000);
   Response r=h.json(OK,"{}");r.addHeader("Set-Cookie",key+"="+grant+"; Max-Age=3600; Path=/; HttpOnly; SameSite=Strict"+(host?"":"; Secure"));return r;
  }
  if(sid==null||!tokens.containsKey(key+sid))return h.json(UNAUTHORIZED,new JSONObject().put("setup",host&&secret==null));
  if(cmd.endsWith("440"))SourceDiscovery.command(h,cmd,d);
  if(cmd.equals("traffic"))return h.json(OK,NetworkUsage.current(false).toString());
  if(cmd.equals("logout")||cmd.equals("logoutAll")){
   if(cmd.equals("logoutAll"))tokens.clear();else tokens.remove(key+sid);
   Response r=h.json(OK,"{}");
   r.addHeader("Set-Cookie",key+"=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict"+(host?"":"; Secure"));return r;
  }
  if(cmd.equals("wifiAdmin")){
   if(!host||!(d.opt("enabled") instanceof Boolean))return h.error(FORBIDDEN,"Change this on the host.");
   boolean enabled=d.getBoolean("enabled");
   h.prefs.edit().putBoolean("wifiAdmin410",enabled).apply();
   if(!enabled)closeRemote();
  }
  cleanTrust(h);
  JSONObject c=cfg(h),bench=new JSONObject(h.prefs.getString("bench400","{}"));
  int disk=h.prefs.getInt("disk400",0);
  if(cmd.equals("mode")){
   String mode=d.getString("value");
   if(!Arrays.asList("Open","Trusted devices","Private").contains(mode))return h.error(BAD_REQUEST,"Mode");
   if(!mode.equals(c.getString("mode"))){
   c.put("mode",mode);
   for(String k:h.prefs.getAll().keySet())if(k.startsWith("trust400/")||k.startsWith("expiry410/"))h.prefs.edit().remove(k).apply();
   Hub.sessions.entrySet().removeIf(e->e.getValue().scope!=null);
   }
  }
  if(cmd.equals("bench")){bench=test(h);h.prefs.edit().putString("bench400",bench.toString()).apply();}
  if(cmd.equals("save")){
   JSONObject v=d.getJSONObject("config");
   if(v.has("economy")&&!(v.opt("economy") instanceof Boolean))return h.error(BAD_REQUEST,"Economy setting");
   if(!Arrays.asList("Hybrid","Automatic","Manual").contains(v.getString("strategy"))||
     !(v.opt("borrow") instanceof Boolean)||!(v.opt("personal") instanceof Boolean))return h.error(BAD_REQUEST,"Invalid settings");
   c.put("strategy",v.getString("strategy")).put("borrow",v.getBoolean("borrow")).put("personal",v.getBoolean("personal"))
    .put("streams",number(v,"streams")).put("each",number(v,"each")).put("quota",v.getJSONObject("quota"));
   disk=number(d,"disk");
   if(c.getString("strategy").equals("Automatic")){c.put("streams",bench.getInt("streams")).put("each",1);disk=bench.getInt("disk");}
   if(disk<0||disk>51200||c.getInt("each")<1||c.getInt("each")>c.getInt("streams")||c.getInt("streams")>50)return h.error(BAD_REQUEST,"Limits");
   JSONObject qs=c.getJSONObject("quota");long sum=0;
   for(Iterator<String> it=qs.keys();it.hasNext();){int n=number(qs,it.next());if(n<0)return h.error(BAD_REQUEST,"Quota");sum+=n;}
   if(sum>disk)return h.error(BAD_REQUEST,"Quota");
   boolean economy=v.optBoolean("economy",h.prefs.getBoolean("economy420",false));
   synchronized(Spool.class){
    // A session observed while persistence was off must never be backfilled.
    if(disk>0&&h.prefs.getInt("disk400",0)==0)TransferMeter.reset();
    h.prefs.edit().putBoolean("economy420",economy).putInt("disk400",disk).apply();
    Spool.resize();
   }
   Thermal.economy(economy);
  }
  if(cmd.equals("save")||cmd.equals("mode"))h.prefs.edit().putString("config400",c.toString()).apply();
  if(cmd.equals("clearUsage")){synchronized(Spool.class){UsageLedger.clear(Spool.db);}}
  if(cmd.equals("clear")){Hub.cache.clear();Spool.clear();}
  if(cmd.equals("revoke")){
   String k=d.getString("id");forget(h,k);
   for(String s:Hub.sessions.keySet())if(id(s).equals(k))Hub.sessions.remove(s);
  }
  if(cmd.equals("cancel"))power=0;
  if(Arrays.asList("drain","stop","restart").contains(cmd)){
   long ticket=power=now;
   new Thread(()->{
    try{
     Thread.sleep(1000L*Math.max(1,Math.min(86400,d.optInt("delay",1))));
     while(cmd.equals("drain")&&Hub.sessions.values().stream().anyMatch(x->x.play>System.currentTimeMillis()-25000)&&ticket==power)Thread.sleep(2000);
     synchronized(Console.class){if(ticket!=power)return;power=0;}
     Intent intent=new Intent(h.context,Host.class);
     if(cmd.equals("restart"))h.context.startService(intent.putExtra("restart400",true));else h.context.stopService(intent);
    }catch(Exception ignored){power=0;}
   }).start();
  }
  PhonePortal p=Host.portal;
  JSONObject addr=new JSONObject().put("ip",p==null?Host.HOME+"/":"https://"+p.host+"/").put("name",p==null||p.alias.isEmpty()?"":"https://"+p.alias+":8843/").put("ipfp",p==null?"":p.fingerprint).put("discovery",p==null?"Off":p.alias);
  JSONObject online=new JSONObject().put("providers",new JSONObject()).put("enabled",new JSONObject()).put("disk",new JSONObject().put("size",Spool.size()).put("limit",disk));
  c.put("economy",h.prefs.getBoolean("economy420",false));
  c.put("wifiAdmin",h.prefs.getBoolean("wifiAdmin410",false));
  JSONObject out=new JSONObject().put("performance",Thermal.snapshot()).put("localOwner",host).put("phone",true).put("addr",addr).put("config",c).put("name","Phone server").put("scheduled",power!=0).put("online",online).put("bench",bench).put("uptime",(now-start)/1000);
  out.put("network",NetworkUsage.snapshot(true));
  JSONArray devices=new JSONArray(),people=new JSONArray();JSONObject active=new JSONObject();Set<String> ids=new HashSet<>();
  for(Map.Entry<String,Hub.Session> e:Hub.sessions.entrySet()){
   Hub.Session s=e.getValue();if(s.scope==null||s.until<now)continue;
   String k=id(e.getKey());ids.add(k);devices.put(new JSONObject().put("id",k).put("name",s.name+" · "+s.ip).put("connected",s.last>now-60000));
   if(s.play>now-25000)active.put(k,new JSONObject().put("title",s.title));
  }
  for(String k:h.prefs.getAll().keySet()){
   if(k.startsWith("auth/"))people.put(new JSONObject().put("name",k.substring(5)).put("id",id(k.substring(5))).put("locked",true));
   if(k.startsWith("trust400/")&&!ids.contains(k.substring(9)))devices.put(new JSONObject().put("id",k.substring(9)).put("name",h.prefs.getString(k,"")).put("connected",false));
  }
  ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();h.context.getSystemService(ActivityManager.class).getMemoryInfo(mem);
  return h.json(OK,out.put("sourceDiscovery",SourceDiscovery.snapshot(h)).put("people",people).put("devices",devices).put("active",active).put("ram",100-100*mem.availMem/mem.totalMem));
 }
}

