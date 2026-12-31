package app.allforone.host;

import android.app.*;
import android.media.MediaPlayer;
import android.media.MediaPlayer.TrackInfo;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;

public class Player extends Activity {
    VideoView video;
    MediaPlayer player;
    TextView caption;
    Handler handler=new Handler(Looper.getMainLooper());
    ArrayList<String> texts=new ArrayList<>();
    ArrayList<Integer> from=new ArrayList<>(),to=new ArrayList<>();
    int position;
    boolean resume=true;
    String playbackResult="",libraryResult="Testing sample library…";
    void displayReport(){
        if(!isFinishing()&&!isDestroyed())
            caption.setText(playbackResult+"\n"+libraryResult);
    }
    long metric(PersistableBundle stats,String key){
        Object n=stats.get(key);
        return n instanceof Number?((Number)n).longValue():-1;
    }
    JSONObject media;
    static void choose(Activity a){
        Engine.get(a).worker.execute(()->loadChoices(a));
    }
    static void loadChoices(Activity a){
        try{
            ArrayList<String> labels=new ArrayList<>(),keys=new ArrayList<>();
            JSONArray list=Engine.get(a).catalog();
            for(int i=0;i<list.length();i++){
                JSONObject r=list.getJSONObject(i);
                if(!r.optString("type").equals("video"))continue;
                labels.add(r.getString("file"));keys.add(r.getString("id"));
            }
            a.runOnUiThread(()->{if(a.isFinishing()||a.isDestroyed())return;
            if(keys.isEmpty()){Toast.makeText(a,"Select a video or load the sample pack first.",Toast.LENGTH_LONG).show();return;}
            new AlertDialog.Builder(a).setTitle("Play on this phone").setItems(labels.toArray(new String[0]),
                (d,i)->a.startActivity(new android.content.Intent(a,Player.class).putExtra("id",keys.get(i)))).show();});
        }catch(Exception e){a.runOnUiThread(()->Toast.makeText(a,"Cannot read the library.",Toast.LENGTH_LONG).show());}
    }
    public void onCreate(Bundle state){
        super.onCreate(state);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setFitsSystemWindows(true);
        FrameLayout screen=new FrameLayout(this);video=new VideoView(this);
        screen.addView(video,new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER));
        caption=new TextView(this);caption.setGravity(Gravity.CENTER);caption.setTextSize(19);caption.setTextColor(-1);caption.setBackgroundColor(0xaa000000);
        FrameLayout.LayoutParams cp=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM);
        cp.bottomMargin=(int)(getResources().getDisplayMetrics().density*90);
        screen.addView(caption,cp);
        root.addView(screen,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout controls=new LinearLayout(this);
        Button audio=new Button(this),subs=new Button(this);
        audio.setText("Audio track");subs.setText("Subtitles");
        audio.setOnClickListener(v->tracks(true));subs.setOnClickListener(v->tracks(false));
        controls.addView(audio,new LinearLayout.LayoutParams(0,-2,1));controls.addView(subs,new LinearLayout.LayoutParams(0,-2,1));
        root.addView(controls);setContentView(root);
        if(getIntent().getBooleanExtra("test",false)){
            int fixture=getResources().getIdentifier("dual","raw",getPackageName());
            if(fixture==0){caption.setText("Playback test media is not installed.");return;}
            controls.setVisibility(View.GONE);
            long started=SystemClock.elapsedRealtime();
            playbackResult="Muted playback test · 21 seconds";
            displayReport();
            new Thread(()->{
                String result=Checks.run(getApplicationContext());
                runOnUiThread(()->{libraryResult=result;displayReport();});
            },"SampleCheck").start();
            video.setOnPreparedListener(p->{p.setVolume(0,0);video.start();});
            video.setOnInfoListener((p,what,extra)->{
                if(what==MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START)
                    android.util.Log.i("AfoPlayback","first frame ms="+(SystemClock.elapsedRealtime()-started));
                return false;
            });
            video.setOnCompletionListener(p->{
                PersistableBundle stats=p.getMetrics();
                String result="Playback complete · "+(SystemClock.elapsedRealtime()-started)+" ms";
                if(stats!=null){
                    long frames=metric(stats,MediaPlayer.MetricsConstants.FRAMES);
                    long dropped=metric(stats,MediaPlayer.MetricsConstants.FRAMES_DROPPED);
                    if(frames>=0)result+=" · "+frames+" frames";
                    if(dropped>=0)result+=" · "+dropped+" dropped";
                }
                android.util.Log.i("AfoPlayback",result);
                playbackResult=result;displayReport();
            });
            video.setVideoURI(Uri.parse("android.resource://"+getPackageName()+"/"+fixture));
            return;
        }
        try{
            String id=getIntent().getStringExtra("id");Engine engine=Engine.get(this);
            JSONObject row=engine.get("media",id);
            JSONArray catalog=engine.catalog();
            for(int i=0;i<catalog.length();i++)if(id.equals(catalog.getJSONObject(i).getString("id")))media=catalog.getJSONObject(i);
            if(media==null)throw new Exception();
            video.setMediaController(new MediaController(this));
            video.setOnPreparedListener(p->{player=p;if(position>0)video.seekTo(position);if(resume)video.start();});
            video.setVideoURI(Uri.parse(row.getString("uri")));
            if(state!=null)position=state.getInt("position");
            video.start();
        }catch(Exception e){Toast.makeText(this,"Video unavailable",Toast.LENGTH_LONG).show();finish();}
    }
    void tracks(boolean audio){
        if(player==null)return;
        try{
            TrackInfo[] tracks=player.getTrackInfo();
            List<String> names=new ArrayList<>();List<Integer> indexes=new ArrayList<>();
            if(!audio){names.add("Off");indexes.add(-1);}
            for(int i=0;i<tracks.length;i++){
                int type=tracks[i].getTrackType();
                if(audio?type==2:type==3||type==4){
                    names.add((audio?"Audio ":"Embedded ")+(names.size()+1)+" · "+tracks[i].getLanguage());
                    indexes.add(i);
                }
            }
            JSONArray sidecars=media.getJSONArray("subtitles");
            if(!audio)for(int i=0;i<sidecars.length();i++){names.add(sidecars.getJSONObject(i).getString("name"));indexes.add(-2-i);}
            new AlertDialog.Builder(this).setTitle(audio?"Audio track":"Subtitles").setItems(names.toArray(new String[0]),(d,k)->{
                try{
                    if(!audio){
                        texts.clear();from.clear();to.clear();caption.setText("");
                        for(int type:new int[]{3,4}){
                            int old=player.getSelectedTrack(type);
                            if(old>=0)player.deselectTrack(old);
                        }
                    }
                    int pick=indexes.get(k);
                    if(pick>=0)player.selectTrack(pick);
                    if(pick<=-2){
                        String src=sidecars.getJSONObject(-2-pick).getString("src");
                        Engine engine=Engine.get(this);
                        parse(engine.captions(engine.get("media",src.substring(9))));
                    }
                }catch(Exception e){Toast.makeText(this,"Track unavailable for this format.",Toast.LENGTH_LONG).show();}
            }).show();
        }catch(Exception ignored){Toast.makeText(this,"Wait for playback to begin.",Toast.LENGTH_SHORT).show();}
    }
    int timestamp(String time){
        double seconds=0;
        for(String part:time.trim().split("\\s+")[0].split(":"))seconds=60*seconds+Double.parseDouble(part);
        return (int)(seconds*1000);
    }
    void parse(String vtt){
        handler.removeCallbacks(tick);handler.post(tick);
        for(String block:vtt.split("\\n\\s*\\n")){
            int arrow=block.indexOf("-->");if(arrow<0)continue;
            try{
                int end=block.indexOf('\n',arrow);if(end<0)continue;
                int a=timestamp(block.substring(block.lastIndexOf('\n',arrow)+1,arrow)),b=timestamp(block.substring(arrow+3,end));
                from.add(a);to.add(b);texts.add(block.substring(end+1).replaceAll("<[^>]+>",""));
            }catch(Exception ignored){}
        }
    }
    Runnable tick=new Runnable(){public void run(){
        if(!texts.isEmpty()){
            int time=video.getCurrentPosition(),i=Collections.binarySearch(from,time);if(i<0)i=-i-2;
            String next=i>=0&&time<to.get(i)?texts.get(i):"";
            if(!next.contentEquals(caption.getText()))caption.setText(next);
        }
        if(!texts.isEmpty())handler.postDelayed(this,180);
    }};
    protected void onPause(){handler.removeCallbacks(tick);position=video.getCurrentPosition();resume=video.isPlaying();video.pause();super.onPause();}
    protected void onResume(){super.onResume();if(resume)video.start();handler.post(tick);}
    protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);out.putInt("position",position);}
}
