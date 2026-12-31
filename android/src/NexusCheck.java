package app.allforone.host;

import android.app.*;
import android.graphics.*;
import android.media.*;
import android.util.Log;
import java.io.*;
import java.nio.ByteBuffer;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;


/** User-initiated muted diagnostic. Decode a sample from bounded ranges, one request per title. */
final class NexusCheck {
    static final AtomicBoolean running=new AtomicBoolean();
    static void start(Activity activity){
        if(!running.compareAndSet(false,true))return;
        AtomicBoolean cancelled=new AtomicBoolean();
        AlertDialog box=new AlertDialog.Builder(activity).setTitle("Internet playback check")
            .setMessage("Checking five archive titles…").setNegativeButton("Close",null).show();
        box.setOnDismissListener(d->cancelled.set(true));
        new Thread(()->{
            try{
                Nexus n=new Nexus(activity.getApplicationContext());
                StringBuilder report=new StringBuilder();
                for(int i=0;i<5;i++){
                    String key=KINDS[i];
                    if(cancelled.get())break;
                    String result;
                    try{
                        long start=android.os.SystemClock.elapsedRealtime();
                        String info=liveCheck(activity,n,i);
                        result=key+" OK · "+info+" · "+(android.os.SystemClock.elapsedRealtime()-start)+" ms";
                    }catch(Exception e){result=key+" failed · "+e.getClass().getSimpleName()+" "+e.getMessage();}
                    Log.i("AfoNexus",result);
                    report.append(result).append("\n\n");
                    final String progress=report.toString();
                    activity.runOnUiThread(()->{if(!cancelled.get())box.setMessage(progress);});
                    if(i<4)Thread.sleep(12000);
                }
            }catch(Exception e){Log.w("AfoNexus","Check interrupted",e);}
            finally{running.set(false);Log.i("AfoNexus","Check finished");}
        },"NexusCheck").start();
    }
    static final String[] KINDS={"Movie","Series","Music","Anime","Manga"};
    static final String[] TERMS={"Chaplin","Lucy Show","1902","Murata","Hokusai"};
    static String liveCheck(Activity app,Nexus n,int i)throws Exception{
        JSONArray rows=Live.search(n,KINDS[i],TERMS[i]).getJSONArray("rows");
        for(int j=0;j<rows.length();j++){
            Live.Pick pick=n.lookup(rows.getJSONObject(j).getString("key"));
            if(pick==null||!pick.provider.equals(Live.WM))continue;
            String first=pick.resolve()[0];
            if(i==2&&!first.endsWith(".mp3"))continue;
            if(i!=2&&i!=4&&!first.endsWith(".vp9.webm"))continue;
            if(i==4&&pick.pages<8)continue;
            return pick.title+" · "+check(app,n,pick.key);
        }
        throw new IOException("No matching live diagnostic format");
    }
    static String check(Activity app,Nexus n,String key)throws Exception{
        String kind=n.lookup(key).kind;
        if(kind.equals("Manga")){
            try(Nexus.Origin in=n.open(key,8,null)){
                Bitmap b=BitmapFactory.decodeStream(in);
                if(b==null)throw new IOException("Unreadable scan");
                String size=b.getWidth()+"×"+b.getHeight();b.recycle();return size;
            }
        }
        byte[] prefix;
        try(Nexus.Origin in=n.open(key,1,"bytes=0-131071")){
            prefix=Rolling.exact(in,131072);
        }
        if(!kind.equals("Music"))return decodeVP9(prefix);
        MediaExtractor ex=new MediaExtractor();
        MediaCodec decoder=null;
        try(MediaDataSource source=new MediaDataSource(){
            public long getSize(){return prefix.length;}
            public int readAt(long offset,byte[] out,int start,int length){
                if(offset<0||offset>=prefix.length)return -1;
                int n=Math.min(length,prefix.length-(int)offset);
                System.arraycopy(prefix,(int)offset,out,start,n);return n;
            }
            public void close(){}
        }){
            ex.setDataSource(source);
            for(int i=0;i<ex.getTrackCount();i++){
                MediaFormat format=ex.getTrackFormat(i);
                String mime=format.getString(MediaFormat.KEY_MIME);
                if(!mime.startsWith(kind.equals("Music")?"audio/":"video/"))continue;
                ex.selectTrack(i);
                decoder=MediaCodec.createDecoderByType(mime);
                decoder.configure(format,null,null,0);decoder.start();
                MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
                boolean ended=false;
                for(int j=0;j<100;j++){
                    int input=ended?-1:decoder.dequeueInputBuffer(15000);
                    if(input>=0){
                        ByteBuffer buf=decoder.getInputBuffer(input);buf.clear();
                        int count=ex.readSampleData(buf,0);
                        ended=count<0;
                        decoder.queueInputBuffer(input,0,Math.max(count,0),ended?0:ex.getSampleTime(),ended?MediaCodec.BUFFER_FLAG_END_OF_STREAM:0);
                        if(!ended)ex.advance();
                    }
                    int output=decoder.dequeueOutputBuffer(info,15000);
                    if(output>=0){
                        decoder.releaseOutputBuffer(output,false);
                        if(info.size>0)return mime+" · "+info.size+" decoded bytes";
                        if((info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0)break;
                    }
                }
            }
            throw new IOException("No decoded sample");
        }finally{
            if(decoder!=null)decoder.release();
            ex.release();
        }
    }

    // The three diagnostic videos are WebM / VP9 profile 0. A full extractor can
    // require an index at EOF. Read a complete, unlaced keyframe from the prefix.
    static String decodeVP9(byte[] b)throws Exception{
        for(int i=0;i+20<b.length;i++){
            int id=b[i]&255;
            if(id!=0xa3&&id!=0xa1)continue;
            int lead=b[i+1]&255;
            if(lead<16)continue;
            int width=Integer.numberOfLeadingZeros(lead)-23;
            int size=lead&(127>>>(width-1));
            for(int k=2;k<=width;k++)size=(size<<8)|(b[i+k]&255);
            int block=i+1+width,frame=block+4;
            if(size<14||size>b.length-block||(b[block]&128)==0||(b[block+3]&6)!=0)continue;
            // Profile 0 keyframe, followed by the VP9 uncompressed-header sync code.
            if(((b[frame]&255)&0xfc)!=0x80||(b[frame+1]&255)!=0x49||
               (b[frame+2]&255)!=0x83||(b[frame+3]&255)!=0x42)continue;
            // Skip four bits for color space and color range before the 16-bit dimensions.
            int w=((b[frame+4]&15)<<12)+((b[frame+5]&255)<<4)+((b[frame+6]&255)>>>4)+1;
            int h=((b[frame+6]&15)<<12)+((b[frame+7]&255)<<4)+((b[frame+8]&255)>>>4)+1;
            if(w>1920||h>1080||w<32||h<32)continue;
            MediaCodec codec=MediaCodec.createDecoderByType("video/x-vnd.on2.vp9");
            try{
                codec.configure(MediaFormat.createVideoFormat("video/x-vnd.on2.vp9",w,h),null,null,0);
                codec.start();
                int input=codec.dequeueInputBuffer(1000000);
                if(input<0)throw new IOException("Decoder unavailable");
                codec.getInputBuffer(input).put(b,frame,size-4);
                codec.queueInputBuffer(input,0,size-4,0,MediaCodec.BUFFER_FLAG_KEY_FRAME|MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
                for(int j=0;j<25;j++){
                    int index=codec.dequeueOutputBuffer(info,100000);
                    if(index>=0){
                        codec.releaseOutputBuffer(index,false);
                        if(info.size>0)return w+"×"+h+" VP9 · "+info.size+" decoded bytes";
                        break;
                    }
                }
                throw new IOException("No decoded frame");
            }finally{codec.release();}
        }
        throw new IOException("No complete keyframe in first 128 KiB");
    }
}
