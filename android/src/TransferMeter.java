package app.allforone.host;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;

// Shared by the phone host and its Wi-Fi portal. Count payload reads, never range skips.
final class TransferMeter {
    private static final long[] ticks=new long[100], received=new long[100], sent=new long[100];
    private static long rx,tx,peak,since=System.currentTimeMillis();
    private static final java.util.Map<String,Lane> lanes=new java.util.LinkedHashMap<>();
    static final class Lane {
        final String profile,device;
        final long[] seconds=new long[30],stamps=new long[30],ticks=new long[20],rates=new long[20];
        long total;
        Lane(String p,String d){profile=p;device=d;}
        void add(long tick,long bytes){
            total+=bytes;
            int slot=(int)Math.floorMod(tick,20L);
            if(ticks[slot]!=tick){rates[slot]=0;ticks[slot]=tick;}
            rates[slot]+=bytes;
            long s=tick/10;
            int i=(int)Math.floorMod(s,30L);
            if(stamps[i]!=s){seconds[i]=0;stamps[i]=s;}
            seconds[i]+=bytes;
        }
        long[] read(long tick){
            long[] result=new long[32];result[0]=total;
            for(int i=0;i<20;i++)if(ticks[i]>tick-20&&ticks[i]<=tick)result[1]+=rates[i];
            for(int i=0;i<30;i++){
                long age=tick/10-stamps[i];
                if(age>=0&&age<30)result[31-(int)age]=seconds[i];
            }
            return result;
        }
    }
    static synchronized java.util.Map<Lane,long[]> players(long tick){
        java.util.Map<Lane,long[]> out=new java.util.LinkedHashMap<>();
        for(Lane row:lanes.values())out.put(row,row.read(tick));
        return out;
    }
    static synchronized void reset(){
        lanes.clear();
        rx=tx=peak=0;
        since=Math.max(since+1,System.currentTimeMillis());
        java.util.Arrays.fill(ticks,0);
        java.util.Arrays.fill(received,0);
        java.util.Arrays.fill(sent,0);
    }
    static synchronized void count(boolean incoming,int bytes,long tick){
        if(bytes<=0)return;
        int slot=(int)Math.floorMod(tick,100L);
        if(ticks[slot]!=tick){
            ticks[slot]=tick;
            sent[slot]=received[slot]=0;
        }
        if(incoming){
            rx+=bytes;received[slot]+=bytes;
            long bytes10=0;
            for(int i=0;i<100;i++)if(ticks[i]>tick-100&&ticks[i]<=tick)bytes10+=received[i];
            peak=Math.max(peak,bytes10);
        }else{
            tx+=bytes;sent[slot]+=bytes;
        }
    }
    static synchronized long[] sample(long tick,boolean commit){
        long down=0,out=0;
        for(int i=0;i<100;i++)if(ticks[i]>tick-20&&ticks[i]<=tick){
            down+=received[i];out+=sent[i];
        }
        long[] values={since,rx,tx,down,out,peak};
        if(commit)peak=0;
        return values;
    }
    static InputStream wrap(InputStream raw,boolean incoming){return track(raw,incoming,"Guest","This phone");}
    static InputStream deliver(InputStream raw,String profile,String device){return track(raw,false,profile,device);}
    static InputStream track(InputStream raw,boolean incoming,String profile,String device){
        final String id=profile+"\n"+device;
        if(raw==null)return null;
        return new FilterInputStream(raw){
            private void add(int n){
                if(n<=0)return;
                synchronized(TransferMeter.class){
                    long tick=System.nanoTime()/100000000L;
                    count(incoming,n,tick);
                    if(!incoming){
                        Lane lane=lanes.get(id);
                        if(lane==null){
                            boolean other=lanes.size()>=127;
                            String key=other?"*":id;
                            lane=lanes.get(key);
                            if(lane==null)lanes.put(key,lane=other?new Lane("Other","Other"):new Lane(profile,device));
                        }
                        lane.add(tick,n);
                    }
                }
            }
            public int read()throws IOException{
                int b=in.read();
                if(b!=-1)add(1);
                return b;
            }
            public int read(byte[] b,int start,int n)throws IOException{
                int bytes=in.read(b,start,n);add(bytes);return bytes;
            }
            public int read(byte[] b)throws IOException{return read(b,0,b.length);}
        };
    }
    static InputStream provider(InputStream raw){return wrap(raw,true);}
}

