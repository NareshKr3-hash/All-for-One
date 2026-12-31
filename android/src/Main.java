package app.allforone.host;
import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import java.io.*;
import java.util.*;
public class Main extends Activity {
    // Only built-in recommendation IDs can reach the image provider.
    private final android.util.LruCache<String,byte[]> covers=new android.util.LruCache<String,byte[]>(4*1024*1024){
        protected int sizeOf(String key,byte[] value){return value.length;}
    };
    private android.webkit.WebResourceResponse poster433(String url) {
        String path=url.substring("https://launcher.invalid/covers/".length());
        if(!path.matches("(poster|backdrop)/(tt9335498|tt0109830|tt0903747|tt0388629|tt0816692|tt1475582|tt1375666|tt0409591|tt4574334|tt0133093)"))return null;
        byte[] data=covers.get(path);
        if(data==null){
            javax.net.ssl.HttpsURLConnection c=null;
            try{
                android.net.ConnectivityManager cm=getSystemService(android.net.ConnectivityManager.class);
                if(cm==null||cm.isActiveNetworkMetered()||cm.getRestrictBackgroundStatus()==android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED)return null;
                String part=path.startsWith("poster/")?"poster/small/":"background/medium/";
                c=(javax.net.ssl.HttpsURLConnection)new java.net.URL("https://images.metahub.space/"+part+path.split("/")[1]+"/img").openConnection();
                c.setInstanceFollowRedirects(false);c.setUseCaches(false);
                c.setReadTimeout(6500);c.setConnectTimeout(4500);
                if(c.getResponseCode()!=200||c.getContentLength()>2097152)return null;
                try(InputStream stream=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[16384];int n;
                    while((n=stream.read(buf))!=-1){if(out.size()+n>2097152)return null;out.write(buf,0,n);}
                    data=out.toByteArray();
                }
            }catch(Exception ignored){return null;}
            finally{if(c!=null)c.disconnect();}
        }
        BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(data,0,data.length,opts);
        if(opts.outMimeType==null||!opts.outMimeType.matches("image/(webp|jpeg|png)")||opts.outWidth<=0||opts.outHeight<=0||opts.outWidth>4096||opts.outHeight>4096)return null;
        covers.put(path,data);
        return new android.webkit.WebResourceResponse(opts.outMimeType,null,new ByteArrayInputStream(data));
    }
    android.webkit.WebView launcher;
    final Map<String,Runnable> handlers=new HashMap<>();
    volatile Engine ready;
    Handler handler=new Handler(Looper.getMainLooper());
    boolean loaded;
    String launchPath="",previous="";
    void action(String name,Runnable fn){handlers.put(name,fn);}
    boolean usb(){return android.provider.Settings.Global.getInt(getContentResolver(),"adb_enabled",0)==1;}
    void route(Uri uri){
        if(!"https".equals(uri.getScheme())||!"launcher.invalid".equals(uri.getEncodedAuthority()))return;
        List<String> parts=uri.getPathSegments();
        if(parts.size()!=2||!"do".equals(parts.get(0)))return;
        String name=parts.get(1),q=uri.getQueryParameter("q");
        if(q==null||q.length()>100||openingUntil!=0)return;
        if(handlers.containsKey(name)){handlers.get(name).run();return;}
        if(!name.matches("usb|console|watch|category|library|browse|options|sources|search"))return;
        if(name.equals("usb")&&!usb())return;
        inspect=name.equals("usb");console=name.equals("console");
        launchPath="#"+name+"/"+Uri.encode(q);
        browse();
    }
    boolean ownerReady(){return getSharedPreferences("afo",MODE_PRIVATE).contains("admin400");}
    boolean needsSetup(){
        if(ownerReady())return false;
        inspect=false;console=true;launchPath="#console/";browse();
        return true;
    }
    void launch(boolean wifi){
        startForegroundService(new Intent(this,Host.class).putExtra("share",wifi));
    }
    long openingUntil;
    void browse(){
        if(Host.up){dashboard();return;}
        openingUntil=SystemClock.elapsedRealtime()+12000;

        launch(false);
    }
    boolean inspect,console;
    void dashboard(){
        startActivity(new Intent(this,Shield.class).putExtra("inspect",inspect).putExtra("console",console).putExtra("route",launchPath));
        inspect=false;console=false;
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        Context app=getApplicationContext();
        new Thread(()->ready=Engine.get(app),"LibraryInit").start();
        action("host",()->{
            Intent toggle=new Intent(this,Host.class).putExtra("portal",true);
            if(Host.portal!=null||Host.starting){startForegroundService(toggle);return;}
            if(needsSetup())return;
            new AlertDialog.Builder(this).setTitle("Host on private Wi-Fi?")
                .setMessage("Nearby devices can download the installers. Create a viewer in Browse & play → Sign in → Create profile. Use that profile on the other device after checking the certificate. Keep the admin password private.")
                .setPositiveButton("Start hosting",(d,i)->startForegroundService(toggle)).setNegativeButton("Cancel",null).show();
        });
        action("connect",()->startActivity(new Intent(this,app.allforone.link.PhoneClient.class)));
        action("stop",()->stopService(new Intent(this,Host.class)));
        action("endurance",()->{
            AlertDialog.Builder dialog=new AlertDialog.Builder(this).setTitle("Muted audio endurance");
            if(Endurance.active.get())dialog.setMessage(Endurance.status).setPositiveButton("Stop test",(d,i)->Endurance.cancelled=true);
            else dialog.setMessage(Endurance.status+"\nRun a historical recording on repeat. Checks the network during playback. The server stays on until stopped.").setPositiveButton("Start",(d,i)->startForegroundService(new Intent(this,Host.class).putExtra("trial",true)));
            dialog.setNegativeButton("Close",null).show();
        });
        action("check",()->NexusCheck.start(this));
        action("legacy",()->{
            if(!Host.shared.isEmpty()){launch(false);return;}
            if(needsSetup())return;
            new AlertDialog.Builder(this).setTitle("Share on private Wi-Fi?")
              .setMessage("Create a profile on this phone first. Other devices can sign in to access your shared library. This test uses unencrypted HTTP. Only use a trusted network and a unique test password.")
              .setPositiveButton("Share",(d,i)->launch(true)).setNegativeButton("Cancel",null).show();
        });
        action("file",()->Player.choose(this));
        action("folder",()->{
            new AlertDialog.Builder(this).setTitle("Index a folder?")
                .setMessage("All signed-in profiles will see supported media in this folder and its subfolders. Choose a dedicated media folder.")
                .setPositiveButton("Select folder",(d,i)->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                 .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),8))
                .setNegativeButton("Cancel",null).show();
        });
        action("files",()->{
            Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
            pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
            pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"video/*","audio/*","image/*","text/vtt","application/x-subrip","text/plain"});
            pick.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            startActivityForResult(pick,8);
        });
        action("forget",()->new AlertDialog.Builder(this)
            .setTitle("Remove all selections?").setMessage("Your original files stay on the phone.")
            .setPositiveButton("Remove",(d,i)->{
                for(UriPermission p:getContentResolver().getPersistedUriPermissions()){
                    try{getContentResolver().releasePersistableUriPermission(p.getUri(),Intent.FLAG_GRANT_READ_URI_PERMISSION);}
                    catch(SecurityException ignored){}
                }
                Engine.get(Main.this).scan();refresh();
            }).setNegativeButton("Cancel",null).show());
        action("sample",()->startActivity(new Intent(this,Player.class).putExtra("test",true)));
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
            action("notify",()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},7));
        launcher=new android.webkit.WebView(this);
        launcher.setBackgroundColor(0xff160e20);
        launcher.setFitsSystemWindows(true);
        android.webkit.WebSettings settings=launcher.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setCacheMode(android.webkit.WebSettings.LOAD_NO_CACHE);
        launcher.setWebViewClient(new android.webkit.WebViewClient(){
            public boolean shouldOverrideUrlLoading(android.webkit.WebView v,android.webkit.WebResourceRequest r){
                if(r.isForMainFrame()&&r.hasGesture()&&"https://launcher.invalid/launch401.html".equals(v.getUrl()))route(r.getUrl());
                return true;
            }
            public android.webkit.WebResourceResponse shouldInterceptRequest(android.webkit.WebView v,android.webkit.WebResourceRequest r){
                String url=r.getUrl().toString();
                if(url.startsWith("https://launcher.invalid/covers/")&&!r.isForMainFrame()){
                    android.webkit.WebResourceResponse cover=poster433(url);
                    if(cover!=null)return cover;
                }
                if(url.matches("https://launcher[.]invalid/(launch401[.](html|css|js)|host-links[.]js|(art|helmet)[.]png)")){
                    String file=r.getUrl().getLastPathSegment();
                    String type=file.endsWith(".png")?"image/png":file.endsWith(".css")?"text/css":file.endsWith(".js")?"application/javascript":"text/html";
                    try{return new android.webkit.WebResourceResponse(type,type.equals("image/png")?null:"UTF-8",getAssets().open(file));}
                    catch(IOException ignored){}
                }
                return new android.webkit.WebResourceResponse("text/plain","UTF-8",403,"Local only",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            public void onPageFinished(android.webkit.WebView v,String url){
                if("https://launcher.invalid/launch401.html".equals(url)){loaded=true;refresh();}
            }
        });
        FrameLayout frame=new FrameLayout(this);frame.setBackgroundColor(0xff160e20);
        frame.addView(launcher,-1,-1);setContentView(frame);
        if(Build.VERSION.SDK_INT>=30){
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                frame.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
            });
            frame.requestApplyInsets();
        }
        launcher.loadUrl("https://launcher.invalid/launch401.html");
    }
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=8||result!=RESULT_OK||data==null)return;
        ClipData clip=data.getClipData();
        for(int i=0;i<(clip==null?1:clip.getItemCount());i++){
            Uri u=clip==null?data.getData():clip.getItemAt(i).getUri();
            if(u==null)continue;
            try{getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);}
            catch(SecurityException e){Toast.makeText(this,"This provider cannot retain access. Choose a local file.",Toast.LENGTH_LONG).show();}
        }
        Engine.get(Main.this).scan();refresh();
    }
    void refresh(){
        if(!loaded)return;
        Map<String,Object> state=new HashMap<>();
        state.put("ownerReady",ownerReady());state.put("up",Host.up);state.put("detail",Host.details());state.put("lan",Host.shared);
        state.put("starting",Host.starting);state.put("error",Host.error);state.put("usb",usb());
        state.put("notify",Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0);
        state.put("library",ready==null?"Opening library…":getContentResolver().getPersistedUriPermissions().size()+" selections · "+(ready.scanning.get()?"Scanning…":ready.report));
        launcher.evaluateJavascript("update("+new org.json.JSONObject(state).toString()+")",null);
    }
    Runnable poll=new Runnable(){public void run(){
        if(openingUntil!=0&&(Host.up||SystemClock.elapsedRealtime()>openingUntil)){
            openingUntil=0;
            if(Host.up)dashboard();
            else Toast.makeText(Main.this,"Could not start AFO. Please try again.",Toast.LENGTH_LONG).show();
        }
        String now=Host.up+Host.error+Host.shared+Host.details()+(ready==null?"":ready.report+ready.scanning.get());
        if(!previous.equals(now)){refresh();previous=now;}handler.postDelayed(this,900);
    }};
    public void onBackPressed(){
        launcher.evaluateJavascript("(()=>{if(tab==='home')return false;page('home');return true})()",out->{if(!"true".equals(out))finish();});
    }
    protected void onResume(){super.onResume();launcher.onResume();previous="";poll.run();}
    protected void onPause(){handler.removeCallbacks(poll);launcher.onPause();super.onPause();}
    protected void onDestroy(){if(launcher!=null){((ViewGroup)launcher.getParent()).removeView(launcher);launcher.destroy();}super.onDestroy();}
}
