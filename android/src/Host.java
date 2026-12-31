package app.allforone.host;
import android.app.*;
import android.content.*;
import android.net.*;
import android.os.IBinder;
import java.net.*;
import java.util.*;
public class Host extends Service {
    static final String HOME="http://127.0.0.1:8787";
    static volatile boolean up;
    static volatile String shared="", error="";
    Hub local, lan;
    private final android.os.Handler discovery=new android.os.Handler(android.os.Looper.getMainLooper());
    private void checkCatalog(){
        if(!up||local==null)return;
        SourceDiscovery.tick(local);
        discovery.postDelayed(this::checkCatalog,300000);
    }
    static volatile PhonePortal portal;
    static volatile boolean starting;
    private int generation;
    private final android.os.Handler monitor=new android.os.Handler(android.os.Looper.getMainLooper());
    static String details(){
        PhonePortal p=portal;
        if(p==null)return starting?"Starting encrypted sharing…":"";
        return "https://"+p.host+"/"+(p.alias.isEmpty()?"":"\nhttps://"+p.alias+":8843/")+"\nSHA-256\n"+p.fingerprint;
    }
    void stopPortal(){
        generation++;
        monitor.removeCallbacksAndMessages(null);
        PhonePortal old=portal;
        portal=null;starting=false;
        if(old!=null)old.shutdown();
    }
    void checkNetwork(PhonePortal p){
        if(portal!=p)return;
        if(!p.ip.equals(wifi(this))){
            stopPortal();
            error="Wi-Fi changed. Start encrypted sharing again.";
            getSystemService(NotificationManager.class).notify(7,notice());
        }else monitor.postDelayed(()->checkNetwork(p),3000);
    }
    void togglePortal(){
        if(portal!=null||starting){stopPortal();return;}
        String ip=wifi(this);
        if(ip.isEmpty()){error="Connect to private Wi-Fi first.";return;}
        if(lan!=null){error="Turn off legacy sharing first.";return;}
        int ticket=++generation;
        starting=true;
        new Thread(()->{
            try{
                PhonePortal p=new PhonePortal(this,ip);
                new android.os.Handler(getMainLooper()).post(()->{
                    if(generation!=ticket)return;
                    starting=false;
                    try{
                        if(!ip.equals(wifi(this)))throw new java.io.IOException();
                        p.start(15000,false);
                        portal=p;
                        checkNetwork(p);
                        new Thread(p::advertise,"AFO-discovery").start();
                        getSystemService(NotificationManager.class).notify(7,notice());
                    }catch(Exception e){p.shutdown();portal=null;error="Could not host on this Wi-Fi. Check port 8843.";}
                });
            }catch(Exception e){
                new android.os.Handler(getMainLooper()).post(()->{
                    if(ticket==generation){starting=false;error="Could not prepare encrypted sharing. Phone playback is still available.";}
                });
            }
        },"AFO-TLS").start();
    }
    static String wifi(Context c){
        ConnectivityManager cm=c.getSystemService(ConnectivityManager.class);
        for(Network net:cm.getAllNetworks()){
            NetworkCapabilities cap=cm.getNetworkCapabilities(net);
            LinkProperties lp=cm.getLinkProperties(net);
            if(cap==null||lp==null||!cap.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))continue;
            for(LinkAddress a:lp.getLinkAddresses()){
                InetAddress ip=a.getAddress();
                if(ip instanceof Inet4Address && ip.isSiteLocalAddress())return ip.getHostAddress();
            }
        }
        return "";
    }
    Notification notice(){
        PendingIntent open=PendingIntent.getActivity(this,1,new Intent(this,Main.class),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,Host.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,"server")
            .setSmallIcon(R.drawable.mark).setContentTitle("All for One is running")
            .setContentText(portal!=null?"Encrypted sharing on Wi-Fi":shared.isEmpty()?"Phone only · Tap to manage":"Sharing at "+shared)
            .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null,"Stop server",stop).build()).build();
    }
    public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null||"stop".equals(intent.getAction())){
            stopSelf();return START_NOT_STICKY;
        }
        NotificationManager manager=getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel("server","Media server",NotificationManager.IMPORTANCE_LOW));
        startForeground(7,notice());
        error="";
        try{
            if(local==null){
                local=new Hub(this,"127.0.0.1",true);
                local.start(15000,false);
                up=true;discovery.postDelayed(this::checkCatalog,10000);NetworkUsage.start();Engine.get(this).start();new Thread(()->Spool.init(getApplicationContext())).start();
            }
            if(!getSharedPreferences("afo",MODE_PRIVATE).contains("admin400")&&
               ((intent.getBooleanExtra("portal",false)&&portal==null&&!starting)||intent.getBooleanExtra("share",false))){
                error="Set an admin password in Server console before sharing.";return START_NOT_STICKY;
            }
            if(intent.getBooleanExtra("restart400",false)){
                synchronized(Console.class){Console.tokens.clear();Console.power=0;}
                boolean was=portal!=null;
                stopPortal();local.stop();local=new Hub(this,"127.0.0.1",true);local.start(15000,false);
                if(was)togglePortal();return START_NOT_STICKY;
            }
            if(intent.getBooleanExtra("portal",false)){
                togglePortal();manager.notify(7,notice());return START_NOT_STICKY;
            }
            if((portal!=null||starting)&&intent.getBooleanExtra("share",false)){
                error="Stop encrypted sharing first.";return START_NOT_STICKY;
            }
            if(intent.getBooleanExtra("trial",false)){
                Hub server=local;
                new Thread(()->{
                    try{Endurance.run(this,server,intent.getBooleanExtra("unplug",false));}
                    catch(Exception e){android.util.Log.w("AfoTrial","Trial stopped",e);}
                },"AFO-Endurance").start();
                return START_NOT_STICKY;
            }
            if(lan!=null){lan.stop();lan=null;shared="";}
            if(intent.getBooleanExtra("share",false)){
                String ip=wifi(this);
                if(ip.isEmpty())error="Connect to a private Wi-Fi network first.";
                else{
                    lan=new Hub(this,ip,false);
                    lan.start(15000,false);
                    shared="http://"+ip+":8787";
                }
            }
            manager.notify(7,notice());
        }catch(Exception ex){
            error="Could not start "+(up?"Wi-Fi sharing":"server")+" on port 8787. "+ex.getMessage();
            if(!up)stopSelf();
        }
        return START_NOT_STICKY;
    }
    public void onDestroy(){
        discovery.removeCallbacksAndMessages(null);
        stopPortal();up=false;shared="";synchronized(Console.class){Console.tokens.clear();Console.power=0;}
        if(lan!=null)lan.stop();
        if(local!=null)local.stop();
        Endurance.cancelled=true;Hub.sessions.clear();Hub.releaseStreams();NetworkUsage.stop();Engine.get(this).stop();
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
    public IBinder onBind(Intent i){return null;}
}
