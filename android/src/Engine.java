package app.allforone.host;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.media.MediaMetadataRetriever;
import android.graphics.*;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.regex.*;
import org.json.*;

final class Engine {
    final Context app;
    final ContentResolver cr;
    final SQLiteDatabase db;
    final File vault;
    final Sources sources;
    final ScheduledExecutorService worker=Executors.newSingleThreadScheduledExecutor();
    final AtomicBoolean repeat=new AtomicBoolean();
    final AtomicBoolean scanning=new AtomicBoolean();
    volatile String report="Waiting for first scan";
    volatile boolean running;
    private static Engine instance;
    static synchronized Engine get(Context c){
        if(instance==null)instance=new Engine(c.getApplicationContext());
        return instance;
    }
    final boolean diagnostic;
    Engine(Context c){this(c,null);}
    Engine(Context c,File sandbox){
        diagnostic=sandbox!=null;
        app=c;cr=c.getContentResolver();
        vault=diagnostic?sandbox:new File(c.getFilesDir(),"media");vault.mkdirs();
        db=diagnostic?SQLiteDatabase.create(null):c.openOrCreateDatabase("core.db",0,null);
        if(!diagnostic)db.enableWriteAheadLogging();
        db.execSQL("CREATE TABLE IF NOT EXISTS records (area TEXT, id TEXT, data TEXT, PRIMARY KEY(area,id))");
        sources=new Sources(this);
        worker.scheduleWithFixedDelay(()->{if(running)scan();},5,5,TimeUnit.MINUTES);
    }
    void start(){running=true;scan();sources.start();}
    void stop(){running=false;sources.stop();}
    static String id(String s){return UUID.nameUUIDFromBytes(s.getBytes(StandardCharsets.UTF_8)).toString();}
    void put(String area,String id,JSONObject data){
        db.execSQL("INSERT OR REPLACE INTO records VALUES(?,?,?)",new Object[]{area,id,data.toString()});
    }
    void remove(String area,String id){db.delete("records","area=? AND id=?",new String[]{area,id});}
    JSONObject get(String area,String id)throws JSONException{
        try(Cursor c=db.rawQuery("SELECT data FROM records WHERE area=? AND id=?",new String[]{area,id})){
            return c.moveToFirst()?new JSONObject(c.getString(0)):null;
        }
    }
    List<JSONObject> all(String area)throws JSONException{
        List<JSONObject> out=new ArrayList<>();
        try(Cursor c=db.rawQuery("SELECT data FROM records WHERE area=? ORDER BY rowid",new String[]{area})){
            while(c.moveToNext())out.add(new JSONObject(c.getString(0)));
        }
        return out;
    }
    private volatile ScheduledFuture<?> nextImport;
    synchronized void afterImport(){
        if(nextImport!=null)nextImport.cancel(false);
        nextImport=worker.schedule(this::scan,350,TimeUnit.MILLISECONDS);
    }
    void scan(){
        if(!scanning.compareAndSet(false,true)){repeat.set(true);return;}
        worker.execute(()->{
            try{
                Map<String,JSONObject> found=new LinkedHashMap<>();
                int skipped=0;
                if(!diagnostic)for(UriPermission p:cr.getPersistedUriPermissions()){
                    Uri u=p.getUri();
                    try{
                        if(DocumentsContract.isTreeUri(u)&&u.getPathSegments().size()==2)
                            walk(found,u,DocumentsContract.getTreeDocumentId(u),"",0,new HashSet<>());
                        else try(Cursor cur=cr.query(u,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
                            if(cur!=null&&cur.moveToFirst())index(found,u,cur.getString(0),cr.getType(u),"",cur.getLong(1),0);
                        }
                    }catch(Exception ex){skipped++;}
                }
                File[] files=vault.listFiles();
                if(files!=null)for(File f:files){
                    if((diagnostic&&f.getName().endsWith(".jpg"))||f.getName().endsWith(".part")||!f.isFile())continue;
                    String name=f.getName();
                    JSONObject task=get("jobs",name.split("_",2)[0]);
                    if(task!=null)name=task.optString("file",name);
                    index(found,Uri.fromFile(f),name,null,"Downloads",f.length(),f.lastModified());
                }
                Map<String,String> previous=new HashMap<>();
                try(Cursor c=db.rawQuery("SELECT id,data FROM records WHERE area='media'",null)){
                    while(c.moveToNext())previous.put(c.getString(0),c.getString(1));
                }
                db.beginTransaction();
                try{
                    for(Map.Entry<String,JSONObject> entry:found.entrySet()){
                        if(!entry.getValue().toString().equals(previous.remove(entry.getKey())))
                            put("media",entry.getKey(),entry.getValue());
                    }
                    for(String key:previous.keySet())remove("media",key);
                    db.setTransactionSuccessful();
                }finally{db.endTransaction();}
                for(String key:previous.keySet())cover(key).delete();
                report=found.size()+" indexed · "+android.text.format.DateFormat.format("HH:mm",System.currentTimeMillis())+(skipped==0?"":" · "+skipped+" unavailable");
            }catch(Exception ex){report="Scan failed. Check selected folders.";}
            finally{scanning.set(false);if(repeat.getAndSet(false))scan();}
        });
    }
    void walk(Map<String,JSONObject> found,Uri tree,String dir,String folder,int depth,Set<String> seen)throws Exception{
        if(depth>18||!seen.add(dir))return;
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,dir);
        String[] projection={"document_id","_display_name","mime_type","_size","last_modified"};
        try(Cursor cur=cr.query(children,projection,null,null,null)){
            while(cur!=null&&cur.moveToNext()){
                String doc=cur.getString(0),name=cur.getString(1),type=cur.getString(2);
                if(name==null||name.startsWith("."))continue;
                if(DocumentsContract.Document.MIME_TYPE_DIR.equals(type)){
                    walk(found,tree,doc,folder+"/"+name,depth+1,seen);
                }else index(found,DocumentsContract.buildDocumentUriUsingTree(tree,doc),name,type,folder,cur.getLong(3),cur.getLong(4));
            }
        }
    }
    static String clean(String s){return s.replaceAll("[._]+"," ").replaceAll("\\s+"," ").replaceAll("^[ -]+|[ -]+$","");}
    static String stem(String s){return s.replaceFirst("\\.[^.]+$","");}
    static final Pattern episode=Pattern.compile("(?i)^(.*?)[ ._-]*S(\\d{1,3})[ ._-]*E(\\d{1,4})");
    static final Pattern anime=Pattern.compile("(?i)^(?:\\[[^]]+\\]\\s*)?(.+?)\\s+-\\s+(\\d{1,3})(?:\\D|$)");
    static final Pattern year=Pattern.compile("(?<!\\d)((?:19|20)\\d\\d)(?!\\d)");
    void index(Map<String,JSONObject> found,Uri uri,String name,String mime,String folder,long size,long changed)throws Exception{
        String ext=name.substring(name.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
        String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        if(type==null)type=mime;
        if(ext.equals("mp3"))type="audio/mpeg";
        if(ext.equals("mkv"))type="video/x-matroska";
        if(ext.equals("flac"))type="audio/flac";
        boolean sub=ext.equals("srt")||ext.equals("vtt");
        if(sub)type="text/vtt";
        if(type==null||(!sub&&!type.matches("(video|audio)/[\\w.+-]+|image/(png|jpeg|webp)")))return;
        String key=id(uri.toString()),sig=name+"|"+size+"|"+changed+(type.startsWith("audio/")?"|tags440":"");
        JSONObject old=get("media",key);
        if(old!=null&&sig.equals(old.optString("sig"))){found.put(key,old);return;}
        String base=stem(name),title=clean(base),kind=sub?"Subtitle":type.startsWith("video/")?"Movie":type.startsWith("audio/")?"Music":"Image";
        JSONObject o=new JSONObject().put("id",key).put("uri",uri.toString()).put("file",name).put("mime",type)
            .put("sig",sig).put("folder",folder).put("size",size).put("src","/library/"+key).put("type",type.split("/")[0]);
        if(kind.equals("Movie")){
            Matcher m=episode.matcher(base),a=anime.matcher(base),y=year.matcher(base);
            if(m.find()){
                kind=folder.toLowerCase(Locale.ROOT).contains("anime")||name.startsWith("[")?"Anime":"Series";
                title=clean(m.group(1));o.put("season",Integer.parseInt(m.group(2))).put("episode",Integer.parseInt(m.group(3)));
            }else if(a.find()){
                kind="Anime";title=clean(a.group(1));o.put("season",1).put("episode",Integer.parseInt(a.group(2)));
            }else if(y.find()&&y.start()>0){
                title=clean(base.substring(0,y.start()).replaceFirst("[ (\\[]+$",""));o.put("year",y.group());
            }else title=clean(base.replaceFirst("(?i)[ ._-]+(720p|1080p|2160p|bluray|webrip).*",""));
        }
        if(type.startsWith("audio/")||type.startsWith("video/")){
            MediaMetadataRetriever meta=new MediaMetadataRetriever();
            try{
                meta.setDataSource(app,uri);
                String duration=meta.extractMetadata(9);
                if(duration!=null)o.put("seconds",Long.parseLong(duration)/1000);
                if(kind.equals("Music")){
                    String song=meta.extractMetadata(7),artist=meta.extractMetadata(2),album=meta.extractMetadata(1);
                    if(song!=null&&!song.isEmpty())title=song;
                    o.put("artist",artist==null?"Unknown artist":artist).put("album",album==null?"Singles":album);
                    o.put("track",meta.extractMetadata(0));
                    o.put("genre",meta.extractMetadata(MediaMetadataRetriever.METADATA_KEY_GENRE));
                    android.media.MediaExtractor info=new android.media.MediaExtractor();
                    try{
                        info.setDataSource(app,uri,null);
                        for(int i=0;i<info.getTrackCount();i++){
                            android.media.MediaFormat track=info.getTrackFormat(i);
                            String lang=track.getString(android.media.MediaFormat.KEY_LANGUAGE);
                            if(lang!=null&&!lang.equals("und")){o.put("language",lang);break;}
                        }
                    }catch(Exception ignored){}finally{info.release();}
                }
                byte[] art=meta.getEmbeddedPicture();
                Bitmap bmp=null;
                if(art!=null&&art.length<8000000){
                    BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
                    BitmapFactory.decodeByteArray(art,0,art.length,opts);
                    opts.inJustDecodeBounds=false;opts.inSampleSize=1;
                    while(Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>640)opts.inSampleSize*=2;
                    bmp=BitmapFactory.decodeByteArray(art,0,art.length,opts);
                }else if(type.startsWith("video/")&&android.os.Build.VERSION.SDK_INT>=27)
                    bmp=meta.getScaledFrameAtTime(1000000,MediaMetadataRetriever.OPTION_CLOSEST_SYNC,480,270);
                if(bmp==null&&folder.equals("Downloads")&&android.os.Build.VERSION.SDK_INT==26&&size<5000000)bmp=meta.getFrameAtTime(1000000);
                if(bmp!=null){
                    try(FileOutputStream out=new FileOutputStream(cover(key))){bmp.compress(Bitmap.CompressFormat.JPEG,80,out);}
                    bmp.recycle();
                }
            }catch(Exception ignored){}finally{try{meta.release();}catch(Exception ignored){}}
        }
        o.put("kind",kind).put("title",title.isEmpty()?base:title);
        found.put(key,o);
    }
    File cover(String key){return new File(diagnostic?vault:app.getCacheDir(),key+".jpg");}
    InputStream open(JSONObject row)throws Exception{
        Uri uri=Uri.parse(row.getString("uri"));
        return "file".equals(uri.getScheme())?new FileInputStream(uri.getPath()):cr.openInputStream(uri);
    }
    String captions(JSONObject row)throws Exception{
        StringBuilder out=new StringBuilder("WEBVTT\n\n");
        try(BufferedReader r=new BufferedReader(new InputStreamReader(open(row),StandardCharsets.UTF_8))){
            String line;
            while((line=r.readLine())!=null&&out.length()<2000000){
                line=line.replace("\uFEFF","");
                if(line.startsWith("WEBVTT"))continue;
                if(line.contains("-->"))line=line.replaceAll("(\\d\\d),(\\d{3})","$1.$2");
                out.append(line).append('\n');
            }
        }
        return out.toString();
    }
    JSONArray catalog()throws Exception{
        List<JSONObject> rows=all("media");JSONArray list=new JSONArray();
        List<JSONObject> subs=new ArrayList<>();
        Map<String,String> posters=new HashMap<>();
        Map<String,JSONObject> edits=new HashMap<>();
        for(JSONObject e:all("edits"))edits.put(e.getString("id"),e);
        for(JSONObject o:rows){
            if("Subtitle".equals(o.getString("kind")))subs.add(o);
            if("Image".equals(o.optString("kind")))
                posters.put(o.optString("folder")+"/"+stem(o.getString("file")).toLowerCase(Locale.ROOT),o.getString("src"));
        }
        for(JSONObject o:rows){
            if(o.getString("kind").equals("Subtitle"))continue;
            String key=o.getString("id");
            o.remove("uri");o.remove("sig");
            if(cover(key).isFile())o.put("art","/art/"+key);
            String folder=o.optString("folder")+"/";
            String poster=posters.get(folder+stem(o.getString("file")).toLowerCase(Locale.ROOT));
            if(poster==null&&!folder.equals("/")&&!folder.equals("Downloads/"))
                poster=posters.get(folder+("Music".equals(o.optString("kind"))?"cover":"poster"));
            if(poster!=null&&!"Image".equals(o.optString("kind")))o.put("art",poster);
            JSONObject edit=edits.get(key);
            if(edit!=null)for(String field:new String[]{"title","year","kind","art","about","season","episode","artist","album","genre","language"})
                if(edit.has(field))o.put(field,edit.get(field));
            if(o.getString("type").equals("video")){
                JSONArray tracks=new JSONArray();
                String base=stem(o.getString("file")).toLowerCase(Locale.ROOT);
                for(JSONObject sub:subs){
                    String label=stem(sub.getString("file")).toLowerCase(Locale.ROOT);
                    if((label.equals(base)||label.startsWith(base+"."))&&sub.optString("folder").equals(o.optString("folder")))
                        tracks.put(new JSONObject().put("name",sub.getString("file")).put("src",sub.getString("src")));
                }
                o.put("subtitles",tracks);
            }
            list.put(o);
        }
        return list;
    }
    JSONObject action(JSONObject d,String who,boolean local)throws Exception{
        String op=d.getString("op"),key=d.optString("id");
        if(op.equals("status")){
            JSONObject status=new JSONObject().put("scan",scanning.get()?"Scanning…":report).put("busy",scanning.get()||(nextImport!=null&&!nextImport.isDone()));
            if(local)status.put("jobs",new JSONArray(all("jobs"))).put("sources",new JSONArray(all("sources")));
            return status;
        }
        if(!local)throw new IllegalArgumentException("Manage the shared library on the phone.");
        if(op.equals("scan"))scan();
        else if(op.equals("reset"))remove("edits",key);
        else if(op.equals("edit")){
            JSONObject row=get("media",key),fields=d.getJSONObject("fields");
            if(row==null||fields.optString("title").trim().isEmpty())throw new IllegalArgumentException("Enter a title.");
            String kind=fields.getString("kind");
            if(row.getString("type").equals("video")?!kind.matches("Movie|Series|Anime"):!kind.equals("Music"))
                throw new IllegalArgumentException("Check media type.");
            if(fields.has("art")&&!fields.optString("art").startsWith("https://"))fields.remove("art");
            fields.put("id",key);put("edits",key,fields);
        }else return sources.action(d);
        return new JSONObject();
    }
}

