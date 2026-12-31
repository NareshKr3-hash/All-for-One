package app.allforone.host;
import android.app.Activity;
import android.content.Intent;
import android.hardware.Camera;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.util.concurrent.*;

@SuppressWarnings("deprecation")
public class ScanTV extends Activity implements SurfaceHolder.Callback {
    SurfaceView view;
    Camera cam;
    boolean active,ready;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    protected void onCreate(Bundle b){
        super.onCreate(b);
        FrameLayout frame=new FrameLayout(this);
        view=new SurfaceView(this);
        view.getHolder().addCallback(this);
        frame.addView(view);
        TextView help=new TextView(this);
        help.setText("Scan the AFO code on your TV\nTap here to enter the digits instead");
        help.setGravity(Gravity.CENTER);help.setTextColor(0xffffffff);help.setBackgroundColor(0xc0000000);
        help.setTextSize(18);help.setPadding(18,32,18,32);help.setOnClickListener(v->finish());
        frame.addView(help,new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM));
        setContentView(frame);
        if(checkSelfPermission(android.Manifest.permission.CAMERA)!=0)requestPermissions(new String[]{android.Manifest.permission.CAMERA},31);
    }
    public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        if(grants.length==0||grants[0]!=0)finish();else start();
    }
    protected void onResume(){super.onResume();active=true;start();}
    protected void onPause(){active=false;release();super.onPause();}
    protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
    public void surfaceCreated(SurfaceHolder holder){ready=true;start();}
    public void surfaceChanged(SurfaceHolder holder,int f,int w,int h){}
    public void surfaceDestroyed(SurfaceHolder holder){ready=false;release();}
    void release(){
        if(cam!=null){cam.setPreviewCallback(null);cam.release();cam=null;}
    }
    void start(){
        if(!ready||!active||cam!=null||checkSelfPermission(android.Manifest.permission.CAMERA)!=0)return;
        try{
            cam=Camera.open();
            Camera.Parameters p=cam.getParameters();
            if(p.getSupportedFocusModes().contains("continuous-picture"))p.setFocusMode("continuous-picture");
            Camera.Size best=null;
            for(Camera.Size s:p.getSupportedPreviewSizes())if(s.width<=1280&&(best==null||s.width>best.width))best=s;
            if(best!=null)p.setPreviewSize(best.width,best.height);
            cam.setParameters(p);
            cam.setDisplayOrientation(90);
            cam.setPreviewDisplay(view.getHolder());
            cam.startPreview();capture();
        }catch(Exception e){release();Toast.makeText(this,"Use the six-digit code instead",Toast.LENGTH_SHORT).show();finish();}
    }
    void capture(){
        if(cam==null||!active)return;
        cam.setOneShotPreviewCallback((bytes,c)->{
            if(c!=cam||worker.isShutdown())return;
            Camera.Size s=c.getParameters().getPreviewSize();
            worker.execute(()->{
                try{
                    PlanarYUVLuminanceSource y=new PlanarYUVLuminanceSource(bytes,s.width,s.height,0,0,s.width,s.height,false);
                    String text=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(y))).getText();
                    if(text.matches("AFO310:[0-9]{6}")){
                        runOnUiThread(()->{if(cam==c){setResult(RESULT_OK,new Intent().putExtra("pin",text.substring(7)));finish();}});
                        return;
                    }
                }catch(Exception ignored){}
                view.postDelayed(()->{if(cam==c)capture();},110);
            });
        });
    }
}
