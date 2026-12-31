package app.allforone.tv;
import android.app.*;
import android.os.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.*;
import android.view.*;
import android.widget.*;
import android.text.InputType;
import java.io.*;
import java.util.concurrent.*;
import java.security.KeyStore;
import java.net.*;
import javax.net.ssl.*;
import org.json.*;
public final class Television extends Activity {
    final ExecutorService queue=Executors.newSingleThreadExecutor(),stream=Executors.newFixedThreadPool(2);
    final Handler handler=new Handler(Looper.getMainLooper());
    final int bg=0xff09161e, tile=0xff17303d,mint=0xff82f4cf,white=0xfff6fbfc,muted=0xffa8c5cc;
    SharedPreferences prefs;
    String base,token,sid="",person="Guest",section="All",screen="";
    SSLSocketFactory tls;
    LinearLayout body;
    TextView note,clock;
    int page,generation,slide;
    long savedAt;
    JSONObject history=new JSONObject(),current;
    JSONArray rows=new JSONArray();
    MediaPlayer player;
    boolean ready;
    int dp(int n){return (int)(n*getResources().getDisplayMetrics().density);}
    JSONObject obj(Object... kv){
        JSONObject o=new JSONObject();
        try{for(int i=0;i<kv.length;i+=2)o.put((String)kv[i],kv[i+1]);}catch(Exception e){throw new IllegalArgumentException();}
        return o;
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        prefs=getSharedPreferences("tv",MODE_PRIVATE);
        try{
            java.security.cert.X509Certificate cert=app.allforone.link.PhoneClient.legacyCertificate(this);
            if(cert==null){pair();return;}
            base="https://"+app.allforone.link.PhoneClient.legacyAddress(cert)+":8843";
            token=prefs.getString("grant","");
            KeyStore store=KeyStore.getInstance(KeyStore.getDefaultType());store.load(null);
            store.setCertificateEntry("central",cert);
            TrustManagerFactory trust=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());trust.init(store);
            SSLContext ssl=SSLContext.getInstance("TLS");ssl.init(null,trust.getTrustManagers(),null);tls=ssl.getSocketFactory();
        }catch(Exception e){tls=null;pair();return;}
        if(token.isEmpty())pair();else choose();
    }
    HttpsURLConnection connect(String path)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(base+path).openConnection(Proxy.NO_PROXY);
        c.setSSLSocketFactory(tls);c.setConnectTimeout(4000);c.setReadTimeout(19000);
        c.setInstanceFollowRedirects(false);c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding","identity");
        if(!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);
        return c;
    }
    byte[] read(InputStream in,int max)throws IOException{
        try(InputStream is=in;ByteArrayOutputStream b=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];int n;
            while((n=is.read(buf))!=-1){if(b.size()+n>max)throw new IOException();b.write(buf,0,n);}
            return b.toByteArray();
        }
    }
    JSONObject request(String path,JSONObject data)throws Exception{
        HttpsURLConnection c=connect(path);
        try{
            if(data!=null){
                byte[] bytes=data.toString().getBytes("UTF-8");
                c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");
                c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            if(c.getResponseCode()==401)throw new SecurityException();
            if(c.getResponseCode()!=200)throw new IOException();
            JSONObject out=new JSONObject(new String(read(c.getInputStream(),8388608),"UTF-8"));
            if(out.has("error"))throw new IllegalStateException(out.getString("error"));
            return out;
        }finally{c.disconnect();}
    }
    interface Done{void accept(JSONObject data)throws Exception;}
    void run(String path,JSONObject data,Done fn){
        final int id=generation;
        note.setText("Connecting to Central…");
        queue.execute(()->{
            try{
                JSONObject result=request(path,data);
                handler.post(()->{if(id==generation){note.setText("");try{fn.accept(result);}catch(Exception e){note.setText("This listing is unavailable.");}}});
            }catch(Exception e){
                handler.post(()->{
                    if(id!=generation)return;
                    if(e instanceof SecurityException){forget();return;}
                    note.setText(e instanceof IllegalStateException?e.getMessage():screen.equals("pair")?"Check your TV code and Wi-Fi.":"Central unavailable. Check Wi-Fi or try again.");
                });
            }
        });
    }
    JSONObject view(String op,JSONObject item){return obj("action","viewer","term",op,"provider",sid,"item",item);}
    void viewer(String op,JSONObject item,Done fn){run("/online",view(op,item),fn);}
    LinearLayout line(LinearLayout parent){
        LinearLayout r=new LinearLayout(this);r.setGravity(Gravity.CENTER_VERTICAL);parent.addView(r,new LinearLayout.LayoutParams(-1,-2));return r;
    }
    TextView text(LinearLayout parent,String s,int size,int color){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setPadding(dp(5),dp(3),dp(5),dp(3));parent.addView(t);return t;
    }
    void style(TextView v,boolean focus){
        GradientDrawable shape=new GradientDrawable();shape.setColor(focus?mint:tile);shape.setCornerRadius(dp(10));
        v.setBackground(shape);v.setTextColor(focus?bg:white);
    }
    Button key(LinearLayout p,String name,Runnable fn){
        Button b=new Button(this);b.setAllCaps(false);b.setTextSize(15);b.setText(name);b.setGravity(Gravity.CENTER);b.setMinWidth(0);b.setMinimumWidth(0);
        b.setPadding(dp(12),dp(7),dp(12),dp(7));b.setFocusable(true);style(b,false);
        b.setOnFocusChangeListener((v,on)->style(b,on));b.setOnClickListener(v->fn.run());
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(p.getOrientation()==LinearLayout.VERTICAL?-1:-2,-2);
        lp.setMargins(dp(4),dp(4),dp(4),dp(4));p.addView(b,lp);return b;
    }
    EditText input(String hint,boolean pin){
        EditText e=new EditText(this);e.setHint(hint);e.setSingleLine(true);e.setTextSize(17);
        if(pin)e.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        body.addView(e,new LinearLayout.LayoutParams(-1,-2));return e;
    }
    void layout(String name,String heading){
        generation++;screen=name;
        ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(bg);scroll.setFillViewport(true);
        body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);body.setPadding(dp(34),dp(16),dp(34),dp(26));scroll.addView(body);
        text(body,"A F O    /    TV      •      "+person,14,mint);
        text(body,heading,26,white).setTypeface(Typeface.DEFAULT_BOLD);
        note=text(body,"",14,muted);setContentView(scroll);
    }
    void pair(){
        layout("pair","Connect to AFO");
        text(body,"Choose Connect to server for AFO Explorer. On the host PC, open Server console → Devices → Create access code. A phone host uses a viewer profile instead.",17,white);
        Button explorer=key(body,"Connect to server · Explorer",()->startActivity(new android.content.Intent(this,app.allforone.link.PhoneClient.class)));
        if(tls==null){explorer.requestFocus();return;}
        text(body,"Older AFO Central servers only",15,muted);
        EditText code=input("Eight-digit code",true);
        key(body,"Connect TV",()->run("/join-tv",obj("name",Build.MODEL,"code",code.getText().toString()),d->{
            token=d.getString("token");prefs.edit().putString("grant",token).apply();choose();
        }));
        explorer.requestFocus();
    }
    void forget(){prefs.edit().clear().apply();sid=token="";person="Guest";history=new JSONObject();pair();}
    void choose(){
        if(!sid.isEmpty()){
            JSONObject bye=view("exit",null);
            queue.execute(()->{try{request("/online",bye);}catch(Exception ignored){}});
        }
        sid="";person="Guest";history=new JSONObject();section="All";
        layout("choose","Who’s watching?");
        key(body,"Connect to server · Explorer",()->startActivity(new android.content.Intent(this,app.allforone.link.PhoneClient.class)));
        viewer("list",null,d->{
            JSONArray profiles=d.getJSONArray("profiles");
            for(int i=0;i<profiles.length();i++){
                JSONObject x=profiles.getJSONObject(i);
                key(body,x.getString("name")+(x.optBoolean("locked")?"    •    PIN":""),()->{
                    if(x.optBoolean("locked"))login(x);else enter(x,"","");
                });
            }
            key(body,"Guest    •    No saved history",this::home);
            key(body,"Create profile",()->login(null));
            key(body,"Forget this TV",()->new AlertDialog.Builder(this).setMessage("Remove the local pairing? You will need another code.").setNegativeButton("Cancel",null).setPositiveButton("Forget",(d1,w)->forget()).show());
        });
        key(body,"Refresh profiles",this::choose);
    }
    void login(JSONObject x){
        layout("login",x==null?"New profile":x.optString("name"));
        EditText name=x==null?input("Name",false):null;
        EditText pin=input(x==null?"Optional PIN, 6–8 digits":"Profile PIN",true);
        key(body,x==null?"Create":"Enter",()->enter(x,name==null?"":name.getText().toString(),pin.getText().toString()));
    }
    void enter(JSONObject x,String name,String pin){
        viewer(x==null?"create":"enter",obj("id",x==null?"":x.optString("id"),"name",name,"pin",pin),d->{
            sid=d.getString("session");person=d.getString("name");history=d.getJSONObject("history");home();
        });
    }
    JSONObject mark(JSONObject r){
        JSONObject m=history.optJSONObject(r.optString("src"));return m==null?new JSONObject():m;
    }
    String[] kinds={"All","Movie","Series","Anime","Manga","Music","Saved"};
    String[] labels={"All","Movies","TV","Anime","Manga","Music","Saved"};
    void home(){
        layout("home","Your library");
        LinearLayout bar=line(body);
        for(int i=0;i<kinds.length;i++){
            final String k=kinds[i];
            key(bar,labels[i],()->{section=k;catalog();});
        }
        LinearLayout more=line(body);
        key(more,"Search",this::search);key(more,"Change viewer",this::choose);key(more,"Refresh",this::home);
        run("/catalog",null,d->{
            rows=d.getJSONArray("rows");
            if(sid.isEmpty())catalog();
            else viewer("read",null,state->{history=state.getJSONObject("history");catalog();});
        });
    }
    void catalog(){
        while(body.getChildCount()>5)body.removeViewAt(5);
        note.setText(section+"   •   Central");
        java.util.ArrayList<JSONObject> selected=new java.util.ArrayList<>();
        for(int i=0;i<rows.length();i++){
            JSONObject r=rows.optJSONObject(i);
            if(section.equals("All")||section.equals(r.optString("kind"))||section.equals("Saved")&&mark(r).optBoolean("liked"))selected.add(r);
        }
        selected.sort((a,b)->Long.compare(mark(b).optLong("stamp"),mark(a).optLong("stamp")));
        for(JSONObject r:selected)card(r);
        if(selected.isEmpty())text(body,"No titles yet. Add media on your server or use Search.",17,muted);
    }
    void card(JSONObject r){
        boolean liked=mark(r).optBoolean("liked");
        int pos=mark(r).optInt("pos");
        String subtitle=pos>0?(r.optString("type").equals("image")?"   •   Page "+(pos+1):"   •   Resume "+time(pos)):"";
        LinearLayout row=line(body);
        Button b=key(row,r.optString("title")+"    /    "+r.optString("kind")+subtitle,()->open(r));
        b.setGravity(Gravity.LEFT|Gravity.CENTER_VERTICAL);LinearLayout.LayoutParams lp=(LinearLayout.LayoutParams)b.getLayoutParams();lp.width=0;lp.weight=1;
        if(!sid.isEmpty())key(row,liked?"★ Saved":"☆ Save",()->viewer("like",obj("src",r.optString("src"),"liked",!liked),d->home()));
    }
    void search(){
        layout("search","Find a title");
        EditText query=input("Title",false);
        key(body,"Search library",()->{
            clearResults();
            String term=query.getText().toString().toLowerCase();
            for(int i=0;i<rows.length();i++){JSONObject r=rows.optJSONObject(i);if(r.optString("title").toLowerCase().contains(term))card(r);}
        });
        text(body,"Search online through Central",15,mint);
        LinearLayout bar=line(body);
        for(int i=1;i<=5;i++){
            final String k=kinds[i];
            key(bar,labels[i],()->{
                String term=query.getText().toString().trim();if(term.isEmpty())return;
                clearResults();generation++;
                boolean audio=k.equals("Music");
                run("/online",obj("term",term,"kind",k,"action",audio?"auto":"nexus","provider",audio?"audio":"archive"),data->{
                    JSONArray a=data.getJSONArray("rows");
                    note.setText(a.length()+" direct results");
                    for(int j=0;j<a.length();j++){
                        JSONObject r=a.getJSONObject(j);r.put("kind",k);if(audio)r.put("type","audio");card(r);
                    }
                });
            });
        }
    }
    void clearResults(){while(body.getChildCount()>7)body.removeViewAt(7);}
    String time(int s){return String.format(java.util.Locale.US,"%d:%02d",s/60,s%60);}
    final class RangeSource extends MediaDataSource {
        final String path;
        long total=-1,start;
        byte[] block=new byte[0];
        volatile boolean closed;
        RangeSource(String path)throws IOException{
            if(!path.matches("/central/[0-9a-f]{32}"))throw new IOException();
            this.path=path;fill(0);
        }
        void fill(long pos)throws IOException{
            HttpsURLConnection c=null;
            try{
                c=connect(path);
                c.setRequestProperty("Range","bytes="+pos+"-"+(pos+262143));
                if(c.getResponseCode()!=206)throw new IOException();
                String range=c.getHeaderField("Content-Range");
                if(range==null||!range.startsWith("bytes "+pos+"-"))throw new IOException();
                long size=Long.parseLong(range.substring(range.indexOf('/')+1));
                if(total>=0&&total!=size)throw new IOException();
                byte[] data=read(c.getInputStream(),262144);
                if(data.length!=Math.min(262144,size-pos))throw new IOException();
                total=size;block=data;start=pos;
            }catch(Exception e){throw new IOException(e);}finally{if(c!=null)c.disconnect();}
        }
        public synchronized int readAt(long pos,byte[] b,int off,int n)throws IOException{
            if(closed||pos<0||pos>=total)return -1;
            if(pos<start||pos>=start+block.length)fill(pos);
            int at=(int)(pos-start),len=Math.min(n,block.length-at);
            System.arraycopy(block,at,b,off,len);return len;
        }
        public long getSize(){return total;}
        public void close(){closed=true;}
    }
    ImageView image;
    FrameLayout stage;
    void open(JSONObject r){
        current=r;screen="player";int id=++generation;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        stage=new FrameLayout(this);stage.setBackgroundColor(Color.BLACK);setContentView(stage);
        clock=new TextView(this);clock.setTextColor(white);clock.setTextSize(16);clock.setPadding(dp(22),dp(9),dp(22),dp(9));
        clock.setBackgroundColor(0xb0081820);clock.setText("Opening "+r.optString("title"));
        stage.addView(clock,new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM));
        int pos=mark(r).optInt("pos");
        if(r.optString("type").equals("image")){
            image=new ImageView(this);stage.addView(image,0,new FrameLayout.LayoutParams(-1,-1));turn(pos);return;
        }
        if(r.optString("type").equals("audio")){
            TextView title=new TextView(this);title.setText(r.optString("title"));title.setTextSize(25);title.setTextColor(mint);title.setGravity(Gravity.CENTER);stage.addView(title,0);
            prepare(id,null,pos);
        }else{
            SurfaceView surface=new SurfaceView(this);
            stage.addView(surface,0,new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER));
            surface.getHolder().addCallback(new SurfaceHolder.Callback(){
                public void surfaceCreated(SurfaceHolder h){if(generation==id&&player==null)prepare(id,h,pos);}
                public void surfaceChanged(SurfaceHolder h,int format,int w,int height){}
                public void surfaceDestroyed(SurfaceHolder h){}
            });
        }
    }
    void prepare(int id,SurfaceHolder holder,int pos){
        String path=current.optString("src");
        MediaPlayer mp=player=new MediaPlayer();
        if(holder!=null)mp.setDisplay(holder);
        mp.setOnVideoSizeChangedListener((m,w,h)->{
            if(id!=generation||holder==null||w<=0||h<=0)return;
            float scale=Math.min((float)stage.getWidth()/w,(float)stage.getHeight()/h);
            if(scale>0)stage.getChildAt(0).setLayoutParams(new FrameLayout.LayoutParams((int)(scale*w),(int)(scale*h),Gravity.CENTER));
        });
        mp.setOnErrorListener((m,a,b)->{if(id==generation){ready=false;clock.setText("Playback unavailable. Press Back.");}return true;});
        mp.setOnPreparedListener(m->{
            if(generation!=id)return;
            ready=true;
            if(pos>0&&pos*1000L<m.getDuration()-500)m.seekTo(pos*1000);
            m.start();savedAt=SystemClock.elapsedRealtime();tick(id);
        });
        mp.setOnCompletionListener(m->{if(id==generation){store(0);ready=false;clock.setText("Finished    •    Back to library");}});
        stream.execute(()->{
            try{
                RangeSource src=new RangeSource(path);
                handler.post(()->{
                    if(generation!=id){src.close();return;}
                    try{mp.setDataSource(src);mp.prepareAsync();}catch(Exception e){clock.setText("Unable to start. Press Back.");}
                });
            }catch(Exception e){handler.post(()->{if(generation==id)clock.setText("Cannot reach media. Press Back.");});}
        });
    }
    void tick(int id){
        if(generation!=id||!ready)return;
        int s=player.getCurrentPosition()/1000;
        clock.setText((player.isPlaying()?"Playing":"Paused")+"   "+time(s)+" / "+time(player.getDuration()/1000)+"     •     OK play/pause     ← 10s →     Back");
        if(SystemClock.elapsedRealtime()-savedAt>4000){store(s);savedAt=SystemClock.elapsedRealtime();}
        handler.postDelayed(()->tick(id),500);
    }
    void turn(int target){
        JSONArray pics=current.optJSONArray("pics");
        if(pics==null||pics.length()==0){clock.setText("No pages");return;}
        page=Math.max(0,Math.min(target,pics.length()-1));
        int seq=++slide,id=generation;
        String path=pics.optJSONObject(page).optString("src");
        clock.setText("Loading page "+(page+1));
        stream.execute(()->{
            try{
                if(!path.matches("/central/[0-9a-f]{32}"))throw new IOException();
                HttpsURLConnection c=connect(path);
                byte[] data;
                try{data=read(c.getInputStream(),10485760);}finally{c.disconnect();}
                BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(data,0,data.length,o);o.inJustDecodeBounds=false;o.inSampleSize=1;
                while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>3000)o.inSampleSize*=2;
                Bitmap bitmap=BitmapFactory.decodeByteArray(data,0,data.length,o);
                if(bitmap==null)throw new IOException();
                handler.post(()->{
                    if(id!=generation||seq!=slide)return;
                    image.setImageBitmap(bitmap);clock.setText("Page "+(page+1)+" / "+pics.length()+"   •   ← Previous    Next →");store(page);
                });
            }catch(Exception e){handler.post(()->{if(id==generation&&seq==slide)clock.setText("Page unavailable");});}
        });
    }
    void store(int pos){
        if(sid.isEmpty()||current==null)return;
        JSONObject message=view("save",obj("src",current.optString("src"),"pos",pos));
        queue.execute(()->{try{request("/online",message);}catch(Exception ignored){}});
    }
    public boolean onKeyDown(int k,KeyEvent e){
        if(current!=null){
            int delta=k==KeyEvent.KEYCODE_DPAD_LEFT||k==KeyEvent.KEYCODE_MEDIA_REWIND?-1:k==KeyEvent.KEYCODE_DPAD_RIGHT||k==KeyEvent.KEYCODE_MEDIA_FAST_FORWARD?1:0;
            if(delta!=0){
                if(image!=null)turn(page+delta);
                else if(ready)player.seekTo(Math.max(0,Math.min(player.getDuration()-200,player.getCurrentPosition()+delta*10000)));
                return true;
            }
            if(k==23||k==66||k==85||k==126||k==127){
                if(ready&&e.getRepeatCount()==0){
                    if(k==127||k!=126&&player.isPlaying()){player.pause();store(player.getCurrentPosition()/1000);}else player.start();
                }
                return true;
            }
        }
        return super.onKeyDown(k,e);
    }
    void release(){
        generation++;
        if(ready)store(player.getCurrentPosition()/1000);
        ready=false;if(player!=null){player.release();player=null;}
        image=null;current=null;getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    public void onBackPressed(){
        if(current!=null){release();home();}
        else if(screen.equals("search"))home();
        else if(screen.equals("home")||screen.equals("login"))choose();
        else super.onBackPressed();
    }
    protected void onPause(){if(ready){player.pause();store(player.getCurrentPosition()/1000);}super.onPause();}
    protected void onStop(){if(current!=null){release();home();}super.onStop();}
    protected void onDestroy(){release();handler.removeCallbacksAndMessages(null);stream.shutdownNow();queue.shutdown();super.onDestroy();}
}
