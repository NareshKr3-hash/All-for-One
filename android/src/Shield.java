package app.allforone.host;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.util.Collections;
public final class Shield extends Activity {
    final ReaderVoice readerVoice=new ReaderVoice();
    WebView web;
    FrameLayout root;
    View full;
    WebChromeClient.CustomViewCallback exit;
    boolean inspect;
    static boolean home(Uri u){return Host.HOME.equals(u.getScheme()+"://"+u.getEncodedAuthority());}
    static boolean dashboard(Uri u){return home(u)&&("/".equals(u.getPath())||"/admin".equals(u.getPath()));}
    static boolean deny(String reason){
        android.util.Log.i("AFOShield","Denied "+reason);
        return true;
    }
    static WebResourceResponse filter(WebResourceRequest r){
        Uri u=r.getUrl();
        if(home(u)&&(!r.isForMainFrame()||dashboard(u)))return null;
        if(!r.isForMainFrame() && "https".equals(u.getScheme()) && u.getHost()!=null){
            if(!Guard.blocked(u.getHost()))return null;
            deny("ad or tracker");
        }else deny("navigation or scheme");
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        Guard.init(this);
        inspect=getIntent().getBooleanExtra("inspect",false);
        if(inspect)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebView.setWebContentsDebuggingEnabled(inspect);
        root=new FrameLayout(this);
        setContentView(root);
        web=new WebView(this);
        root.addView(web,-1,-1);
        // Leave the full-screen video overlay independent of the dashboard margins.
        if(android.os.Build.VERSION.SDK_INT>=30){
            root.setOnApplyWindowInsetsListener((view,insets)->{
                android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout());
                FrameLayout.LayoutParams lp=(FrameLayout.LayoutParams)web.getLayoutParams();
                if(lp.leftMargin!=bars.left||lp.topMargin!=bars.top||lp.rightMargin!=bars.right||lp.bottomMargin!=bars.bottom){
                    lp.setMargins(bars.left,bars.top,bars.right,bars.bottom);
                    web.setLayoutParams(lp);
                }
                return insets;
            });
            root.requestApplyInsets();
        }
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString()+" AFOShield/3.3");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient(){
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest r){return filter(r);}
        });
        web.setDownloadListener((a,c,d,e,f)->deny("download"));
        web.setWebViewClient(new WebViewClient(){
            public void onPageFinished(WebView w,String url){
                if(home(Uri.parse(url)))readerVoice.attach(w,Host.HOME);
            }
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){return filter(r);}
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                Uri u=r.getUrl();
                if(r.isForMainFrame()&&r.hasGesture()&&home(u)&&"/scan-tv".equals(u.getPath())&&dashboard(Uri.parse(w.getUrl()))){
                    startActivityForResult(new android.content.Intent(Shield.this,ScanTV.class),310);
                    return true;
                }
                if(r.isForMainFrame()&&r.hasGesture()&&home(u)&&"/cast-tv".equals(u.getPath())&&dashboard(Uri.parse(w.getUrl()))){
                    new android.app.AlertDialog.Builder(Shield.this)
                        .setTitle("Cast to TV")
                        .setMessage("Choose a wireless display in Android, then return to AFO. Screen mirroring can show notifications and other apps on your TV. Disconnect from Android Cast when done.")
                        .setNegativeButton("Cancel",null)
                        .setPositiveButton("Open Cast",(dialog,which)->{
                            try{startActivity(new android.content.Intent(android.provider.Settings.ACTION_CAST_SETTINGS));}
                            catch(android.content.ActivityNotFoundException e){Toast.makeText(Shield.this,"Use Cast in Quick Settings",Toast.LENGTH_LONG).show();}
                        }).show();
                    return true;
                }
                if(r.isForMainFrame())return !dashboard(u)&&deny("top navigation");
                return !("https".equals(u.getScheme())||"about:blank".equals(u.toString()))&&deny("frame scheme");
            }
            public void onPageStarted(WebView w,String url,android.graphics.Bitmap icon){
                if(!dashboard(Uri.parse(url))){w.stopLoading();deny("redirect");finish();}
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onCreateWindow(WebView w,boolean dialog,boolean gesture,android.os.Message msg){
                deny("popup");return false;
            }
            public void onShowCustomView(View v,CustomViewCallback cb){
                if(full!=null){cb.onCustomViewHidden();return;}
                full=v;exit=cb;root.addView(v,-1,-1);
                v.setSystemUiVisibility(5894);
            }
            public void onHideCustomView(){leaveFull();}
        });
        if(inspect)Toast.makeText(this,"USB inspection active until you leave Browse & play",Toast.LENGTH_LONG).show();
        CookieManager.getInstance().setCookie(Host.HOME+"/central","afoCentral="+Central.gate+"; Path=/central; HttpOnly; SameSite=Strict");
        CookieManager.getInstance().setCookie(Host.HOME+"/control","afoCentral="+Central.gate+"; Path=/control; HttpOnly; SameSite=Strict");
        web.loadUrl(Host.HOME+(getIntent().getBooleanExtra("console",false)?"/admin":"/?build=4400b"+getIntent().getStringExtra("route")));
    }
    protected void onActivityResult(int req,int result,android.content.Intent data){
        super.onActivityResult(req,result,data);
        if(req==310&&result==RESULT_OK&&data!=null&&dashboard(Uri.parse(web.getUrl()))){
            String pin=data.getStringExtra("pin");
            if(pin!=null&&pin.matches("[0-9]{6}"))web.evaluateJavascript("tv310.scan('"+pin+"')",null);
        }
    }
    void leaveFull(){
        if(full==null)return;
        root.removeView(full);full=null;
        root.setSystemUiVisibility(0);exit.onCustomViewHidden();
    }
    public void onBackPressed(){
        if(full!=null)leaveFull();
        else web.evaluateJavascript("(()=>{if(window.AfoMusic?.back())return true;const b=document.querySelector('#looks[open] #cancelLook,.serverDialog button,.publisherPlayer button,dialog[open] #close');if(b){b.click();return true}return false})()",out->{if(!"true".equals(out))finish();});
    }
    protected void onPause(){web.onPause();super.onPause();}
    protected void onResume(){super.onResume();web.onResume();}
    protected void onDestroy(){readerVoice.close();
        leaveFull();
        if(inspect)WebView.setWebContentsDebuggingEnabled(false);
        root.removeView(web);web.destroy();super.onDestroy();
    }
}
