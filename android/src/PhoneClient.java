package app.allforone.link;
import android.app.*;
import app.allforone.host.Guard;
import app.allforone.host.ReaderVoice;
import android.os.Bundle;
import android.webkit.*;
import android.widget.*;
import android.net.http.*;
import android.net.Uri;
import java.net.*;
import java.security.*;
import java.util.Locale;
public final class PhoneClient extends Activity {
    final ReaderVoice readerVoice=new ReaderVoice();
    WebView view;
    String authority,verified;
    // A private build for a legacy Central server may bundle its public
    // certificate. Ordinary builds use the interactive Explorer connection.
    public static java.security.cert.X509Certificate legacyCertificate(android.content.Context context) throws Exception {
        int id=context.getResources().getIdentifier("central","raw",context.getPackageName());
        if(id==0)return null;
        try(java.io.InputStream in=context.getResources().openRawResource(id)){
            java.security.cert.X509Certificate cert=(java.security.cert.X509Certificate)
                java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(in);
            cert.checkValidity();
            return cert;
        }
    }
    public static String legacyAddress(java.security.cert.X509Certificate cert) throws Exception {
        String address=null;
        if(cert.getSubjectAlternativeNames()!=null)for(java.util.List<?> name:cert.getSubjectAlternativeNames()){
            if(!Integer.valueOf(7).equals(name.get(0))||!(name.get(1) instanceof String))continue;
            String value=(String)name.get(1);
            if(!value.matches("[0-9]{1,3}([.][0-9]{1,3}){3}"))continue;
            InetAddress ip=InetAddress.getByName(value);
            if(!ip.isSiteLocalAddress())continue;
            if(address!=null&&!address.equals(value))throw new java.io.IOException("Ambiguous legacy host");
            address=value;
        }
        if(address==null)throw new java.io.IOException("Missing legacy LAN address");
        return address;
    }
    public static String hash(byte[] cert)throws Exception{
        StringBuilder s=new StringBuilder();
        for(byte b:MessageDigest.getInstance("SHA-256").digest(cert))
            s.append(String.format(Locale.US,"%02X",b&255));
        return s.toString().replaceAll("(.{8})(?!$)","$1 ");
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        if(!getPackageName().endsWith(".tv"))Guard.init(this);
        EditText field=new EditText(this);
        field.setSingleLine(true);
        field.setText(getPreferences(0).getString("last","allforone.local"));
        field.setSelectAllOnFocus(true);
        new AlertDialog.Builder(this).setTitle("Connect to AFO")
            .setMessage("Enter the address shown on AFO Home. Check the certificate before signing in.\n\nPC host · Get a code from Server console → Devices → Create access code on the PC.\nPhone host · Use a viewer profile created on that phone.")
            .setView(field).setPositiveButton("Connect",(d,i)->connect(field.getText().toString()))
            .setNegativeButton("Cancel",(d,i)->finish()).setOnCancelListener(d->finish()).show();
    }
    void connect(String input){
        String host=input.trim().toLowerCase(Locale.ROOT).replaceFirst("^https://","").replaceFirst("/$","").replaceFirst(":8843$","");
        new Thread(()->{
            try{
                if(!host.matches("allforone[-a-z0-9]*\\.local|[0-9]{1,3}(\\.[0-9]{1,3}){3}"))throw new Exception();
                for(InetAddress a:InetAddress.getAllByName(host))
                    if(a instanceof Inet4Address&&a.isSiteLocalAddress()){
                        authority=a.getHostAddress()+":8843";
                        runOnUiThread(()->open(host));return;
                    }
            }catch(Exception ignored){}
            runOnUiThread(()->{Toast.makeText(this,"Use the private Wi-Fi IP shown on the phone.",Toast.LENGTH_LONG).show();finish();});
        }).start();
    }
    boolean same(String url){
        if(url==null)return false;
        Uri u=Uri.parse(url);
        return "https".equals(u.getScheme())&&authority.equals(u.getEncodedAuthority());
    }
    // Signal eligibility only to the verified top-level AFO page. Do not expose a JS interface to frames.
    final Runnable cost440=new Runnable(){
        public void run(){
            if(view==null||isFinishing()||isDestroyed())return;
            if(same(view.getUrl())){
                boolean ok=false;
                try{
                    android.net.ConnectivityManager cm=getSystemService(android.net.ConnectivityManager.class);
                    android.net.NetworkCapabilities net=cm.getNetworkCapabilities(cm.getActiveNetwork());
                    ok=net!=null&&net.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)
                        &&net.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
                        &&!cm.isActiveNetworkMetered()
                        &&cm.getRestrictBackgroundStatus()!=android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED
                        &&(android.os.Build.VERSION.SDK_INT<29||getSystemService(android.os.PowerManager.class).getCurrentThermalStatus()<2);
                }catch(Exception ignored){}
                view.evaluateJavascript("window.afoUnmeteredUntil440="+(ok?"Date.now()+6000":"0"),null);
            }
            view.postDelayed(this,4000);
        }
    };
    @Override protected void onResume(){
        super.onResume();
        if(view!=null){view.removeCallbacks(cost440);view.post(cost440);}
    }
    @Override protected void onPause(){
        if(view!=null)view.removeCallbacks(cost440);
        super.onPause();
    }

    void open(String host){
        if(isFinishing()||isDestroyed())return;
        view=new WebView(this);
        view.clearSslPreferences();
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setUserAgentString(view.getSettings().getUserAgentString()+" AFOClient/4.1");
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.getSettings().setSupportMultipleWindows(true);
        view.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        view.getSettings().setGeolocationEnabled(false);
        view.setDownloadListener((url,agent,disposition,type,size)->{});
        view.setWebChromeClient(new android.webkit.WebChromeClient(){
            @Override public void onShowCustomView(android.view.View player,CustomViewCallback callback){
                if(full!=null||isFinishing()){callback.onCustomViewHidden();return;}
                full=player;fullCallback=callback;
                full.setBackgroundColor(android.graphics.Color.BLACK);
                android.widget.FrameLayout root=findViewById(android.R.id.content);
                root.addView(full,new android.widget.FrameLayout.LayoutParams(-1,-1));
                view.setVisibility(android.view.View.INVISIBLE);
                full.setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN);
            }
            @Override public void onHideCustomView(){leaveFullScreen();}
            public boolean onCreateWindow(WebView v,boolean dialog,boolean gesture,android.os.Message result){return false;}
        });
        view.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                if(r.isForMainFrame())return !same(r.getUrl().toString());
                return !"https".equals(r.getUrl().getScheme())&&!"about:blank".equals(r.getUrl().toString());
            }
            public void onPageFinished(WebView w,String url){
                if(same(url)){readerVoice.attach(w,"https://"+authority);w.removeCallbacks(cost440);w.post(cost440);}
            }
            public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r){
                Uri u=r.getUrl();
                if(!r.isForMainFrame() && "https".equals(u.getScheme()) && !same(u.toString())
                        && Guard.blocked(u.getHost())){
                    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",
                        java.util.Collections.emptyMap(),new java.io.ByteArrayInputStream(new byte[0]));
                }
                return null;
            }
            public void onReceivedSslError(WebView w,SslErrorHandler h,SslError e){
                try{
                    if(!same(e.getUrl())||e.hasError(SslError.SSL_EXPIRED)||e.hasError(SslError.SSL_NOTYETVALID)
                        ||e.hasError(SslError.SSL_INVALID)||e.hasError(SslError.SSL_DATE_INVALID)){h.cancel();return;}
                    String digest=hash(SslCertificate.saveState(e.getCertificate()).getByteArray("x509-certificate"));
                    if(verified!=null){if(verified.equals(digest))h.proceed();else h.cancel();return;}
                    new AlertDialog.Builder(PhoneClient.this).setTitle("Verify server")
                        .setMessage("Compare with the IP certificate in Devices on the server at "+authority+".\n\n"+digest)
                        .setPositiveButton("Matches exactly",(d,i)->{
                            verified=digest;
                            getPreferences(0).edit().putString("last",host).apply();
                            h.proceed();
                        }).setNegativeButton("Cancel",(d,i)->{h.cancel();finish();})
                        .setOnCancelListener(d->{h.cancel();finish();}).show();
                }catch(Exception failure){h.cancel();}
            }
        });
        // WebView draws its page across its own padding. Inset the entire viewport
        // on edge-to-edge Android, keeping the fullscreen surface outside this frame.
        FrameLayout viewport=new FrameLayout(this);
        viewport.setBackgroundColor(android.graphics.Color.BLACK);
        viewport.addView(view,new FrameLayout.LayoutParams(-1,-1));
        setContentView(viewport);
        if(android.os.Build.VERSION.SDK_INT>=35){
            viewport.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|
                    android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
            viewport.requestApplyInsets();
        }
        view.loadUrl("https://"+authority+(getPackageName().endsWith(".tv")?"/tv#tv":"/tv#phone"));
    }
    android.view.View full;
    WebChromeClient.CustomViewCallback fullCallback;
    void leaveFullScreen(){
        if(full==null)return;
        android.view.View player=full;full=null;
        WebChromeClient.CustomViewCallback done=fullCallback;fullCallback=null;
        player.setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_VISIBLE);
        if(player.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)player.getParent()).removeView(player);
        view.setVisibility(android.view.View.VISIBLE);
        view.requestApplyInsets();
        if(done!=null)done.onCustomViewHidden();
    }
    public void onBackPressed(){
        if(full!=null){leaveFullScreen();return;}
        if(view==null||!same(view.getUrl())){finish();return;}
        view.evaluateJavascript("typeof window.afoBack431==='function' && window.afoBack431()",result->{
            if(!"true".equals(result)&&!isFinishing()){
                if(view!=null&&view.canGoBack())view.goBack();else finish();
            }
        });
    }
    public void onDestroy(){readerVoice.close();leaveFullScreen();if(view!=null){view.removeCallbacks(cost440);view.destroy();}super.onDestroy();}
}
