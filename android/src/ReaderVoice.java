package app.allforone.host;
import android.net.Uri;
import android.webkit.*;
import android.speech.tts.*;
import android.os.*;
import java.util.Locale;
import org.json.JSONObject;

/** Only a trusted top-level AFO page receives this speech-only port. */
public final class ReaderVoice {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private WebMessagePort port;
    private boolean ready;
    private JSONObject pending;
    private int generation;

    public void attach(WebView web,String origin){
        close();
        int current=generation;
        WebMessagePort[] channel=web.createWebMessageChannel();
        port=channel[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort p,WebMessage msg){
                if(p!=port||current!=generation)return;
                if("stop".equals(msg.getData())){
                    pending=null;if(engine!=null)engine.stop();return;
                }
                try{
                    JSONObject data=new JSONObject(msg.getData());
                    if(data.getString("text").length()>500)return;
                    pending=data;
                    if(engine==null){
                        engine=new TextToSpeech(web.getContext().getApplicationContext(),status->ui.post(()->{
                            if(current!=generation)return;
                            if(status==TextToSpeech.SUCCESS){
                                engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                                    public void onStart(String id){}
                                    public void onDone(String id){answer(current,id,"done");}
                                    public void onError(String id){answer(current,id,"error");}
                                });
                                engine.setLanguage(Locale.US);
                                if(engine.getVoices()!=null)for(Voice voice:engine.getVoices()){
                                    if(!voice.isNetworkConnectionRequired()&&"en".equals(voice.getLocale().getLanguage())
                                       &&engine.setVoice(voice)==TextToSpeech.SUCCESS){ready=true;break;}
                                }
                            }
                            speak();
                        }));
                    }else speak();
                }catch(Exception ignored){}
            }
        });
        web.postWebMessage(new WebMessage("afo-reader-440",new WebMessagePort[]{channel[1]}),Uri.parse(origin));
    }
    private void speak(){
        if(pending==null)return;
        JSONObject data=pending;pending=null;
        String id=String.valueOf(data.optInt("id"));
        if(ready)engine.setSpeechRate(Math.max(.65f,Math.min(1.6f,(float)data.optDouble("rate",1))));
        if(!ready||engine.speak(data.optString("text"),TextToSpeech.QUEUE_FLUSH,null,id)==TextToSpeech.ERROR)
            answer(generation,id,"error");
    }
    private void answer(int gen,String id,String result){
        ui.post(()->{if(gen==generation&&port!=null)port.postMessage(new WebMessage(id+":"+result));});
    }
    public void close(){
        generation++;pending=null;ready=false;
        if(port!=null){port.close();port=null;}
        if(engine!=null){engine.stop();engine.shutdown();engine=null;}
    }
}
