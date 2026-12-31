package app.allforone.host;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.security.keystore.*;
import java.io.*;
import java.net.*;
import java.security.*;
import java.util.*;
import javax.jmdns.*;
import javax.net.ssl.*;
import javax.security.auth.x500.X500Principal;
import static fi.iki.elonen.NanoHTTPD.Response.Status.*;

final class PhonePortal extends Hub {
    final String ip;
    final String fingerprint;
    volatile String alias="";
    private volatile boolean closed;
    private JmDNS dns;
    private WifiManager.MulticastLock lock;
    PhonePortal(Context context,String ip)throws Exception{
        super(context,ip,false,8843);
        this.ip=ip;
        Console.cleanTrust(this);
        String key="afo.home.ec.400";
        KeyStore keys=KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        if(!keys.containsAlias(key)){
            KeyPairGenerator gen=KeyPairGenerator.getInstance("EC","AndroidKeyStore");
            gen.initialize(new KeyGenParameterSpec.Builder(key,KeyProperties.PURPOSE_SIGN|KeyProperties.PURPOSE_VERIFY)
                .setCertificateSubject(new X500Principal("CN=allforone.local"))
                .setCertificateNotAfter(new Date(System.currentTimeMillis()+315360000000L))
                .setAlgorithmParameterSpec(new java.security.spec.ECGenParameterSpec("secp256r1"))
                // Conscrypt supplies the TLS transcript digest to the Keystore signing operation.
                .setDigests(KeyProperties.DIGEST_NONE,KeyProperties.DIGEST_SHA256,KeyProperties.DIGEST_SHA384,KeyProperties.DIGEST_SHA512).build());
            gen.generateKeyPair();
        }
        keys.load(null);
        fingerprint=app.allforone.link.PhoneClient.hash(keys.getCertificate(key).getEncoded());
        // Only the displayed server key may be offered. Older key aliases stay untouched.
        PrivateKey signing=(PrivateKey)keys.getKey(key,null);
        java.security.cert.X509Certificate cert=(java.security.cert.X509Certificate)keys.getCertificate(key);
        X509ExtendedKeyManager serverKey=new X509ExtendedKeyManager(){
            public String[] getClientAliases(String type,Principal[] issuers){return null;}
            public String chooseClientAlias(String[] types,Principal[] issuers,Socket socket){return null;}
            public String[] getServerAliases(String type,Principal[] issuers){return "EC".equals(type)?new String[]{key}:null;}
            public String chooseServerAlias(String type,Principal[] issuers,Socket socket){return "EC".equals(type)?key:null;}
            public String chooseEngineServerAlias(String type,Principal[] issuers,SSLEngine engine){return "EC".equals(type)?key:null;}
            public PrivateKey getPrivateKey(String alias){return key.equals(alias)?signing:null;}
            public java.security.cert.X509Certificate[] getCertificateChain(String alias){
                return key.equals(alias)?new java.security.cert.X509Certificate[]{cert}:null;
            }
        };
        SSLContext tls=SSLContext.getInstance("TLS");
        tls.init(new KeyManager[]{serverKey},null,null);
        makeSecure(tls.getServerSocketFactory(),new String[]{"TLSv1.2"});
    }
    void advertise(){
        try{
            InetAddress local=InetAddress.getByName(ip);
            String name="allforone";
            try{
                for(InetAddress other:InetAddress.getAllByName("allforone.local"))
                    if(!other.equals(local))name="allforone-phone";
            }catch(UnknownHostException ignored){}
            synchronized(this){
                if(closed)return;
                lock=context.getSystemService(WifiManager.class).createMulticastLock("AFO.home");
                lock.acquire();
                dns=JmDNS.create(local,name);
            }
            dns.registerService(ServiceInfo.create("_https._tcp.local.","AFO phone",8843,"path=/"));
            while(!closed){
                if(!ip.equals(Host.wifi(context)))break;
                alias=dns.getHostName().replaceFirst("\\.$","").toLowerCase(Locale.ROOT);
                Thread.sleep(3000);
            }
        }catch(Exception ignored){alias="";}
        finally{releaseName();}
    }
    private synchronized void releaseName(){
        try{if(dns!=null)dns.close();}catch(Exception ignored){}
        dns=null;
        if(lock!=null&&lock.isHeld())lock.release();
    }
    private final Object audience=new Object();
    Object scope(){return audience;}
    void shutdown(){
        closed=true;
        Console.closeRemote();
        stop();
        sessions.entrySet().removeIf(e->e.getValue().scope==audience);
        new Thread(this::releaseName).start();
    }
    boolean accepts(String authority){
        return host.equals(authority)||(!alias.isEmpty()&&(alias+":8843").equals(authority));
    }
    Response handle(IHTTPSession s)throws Exception{
        if(closed||!accepts(s.getHeaders().get("host")))return error(FORBIDDEN,"Check the host address.");
        String path=s.getUri();
        if(s.getMethod()==Method.POST&&!s.getHeaders().containsKey("origin"))return error(FORBIDDEN,"Missing origin.");
        if(s.getMethod()==Method.GET||s.getMethod()==Method.HEAD){
            if(path.equals("/")||path.equals("/install"))return asset("welcome.html","text/html; charset=utf-8");
            if(path.equals("/install/themes.js"))return asset("themes.js","application/javascript");
            if(path.matches("/install/(phone\\.apk|tv\\.apk|lg\\.ipk|samsung\\.zip)")){
                String name=path.substring(9);
                Response r;
                String mime=name.endsWith(".apk")?"application/vnd.android.package-archive":"application/octet-stream";
                if(name.equals("phone.apk")){
                    File apk=new File(context.getApplicationInfo().sourceDir);
                    r=newFixedLengthResponse(OK,mime,new FileInputStream(apk),apk.length());
                }else r=asset(name,mime);
                r.addHeader("Content-Disposition","attachment; filename=\"AFO-"+name+"\"");
                return r;
            }
            if(path.equals("/tv")){Response r=newFixedLengthResponse(REDIRECT,"text/plain","Open the dashboard");r.addHeader("Location","/index.html");return r;}
        }
        return super.handle(s);
    }
    Response asset(String name,String mime)throws Exception{
        InputStream stream=context.getAssets().open("lan340/"+name);
        return newFixedLengthResponse(OK,mime,stream,stream.available());
    }
}
