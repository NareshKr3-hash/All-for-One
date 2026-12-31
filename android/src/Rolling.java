package app.allforone.host;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
/** Byte-addressable sources. Only immutable, complete blocks enter the shared LRU. */
final class Rolling {
    static final int BLOCK=128*1024, MIB=1024*1024;
    interface Reader { byte[] load(long offset,int length) throws Exception; }
    private final LinkedHashMap<String,byte[]> blocks=new LinkedHashMap<>(32,.75f,true);
    private final Map<String,FutureTask<byte[]>> pending=new HashMap<>();
    private final Semaphore slots=new Semaphore(4,true);
    private final ThreadPoolExecutor ahead=new ThreadPoolExecutor(0,1,5,TimeUnit.SECONDS,
        new ArrayBlockingQueue<Runnable>(4),new ThreadPoolExecutor.DiscardOldestPolicy());
    private int epoch,limit,used;
    private long hits,misses,evictions,loaded;
    Rolling(int mib){resize(mib);}
    synchronized boolean fits(long size){return size>0&&size<=limit;}
    synchronized void resize(int mib){
        if(mib<1||mib>32)throw new IllegalArgumentException();
        limit=mib*MIB;
        trim();
    }
    private void trim(){
        Iterator<byte[]> iterator=blocks.values().iterator();
        while(used>limit){
            used-=iterator.next().length;
            iterator.remove();
            evictions++;
        }
    }
    synchronized void clear(){
        epoch++;
        ahead.getQueue().clear();
        pending.clear();
        blocks.clear();
        used=0;
        hits=misses=evictions=loaded=0;
    }
    synchronized long[] stats(){return new long[]{used,limit,hits,misses,evictions,loaded};}
    // Capture complete aligned blocks during a continuous archive transfer.
    // A cache miss keeps the single upstream connection, avoiding per-block requests.
    synchronized InputStream capture(InputStream source,String id,long start,long total){
        int generation=epoch;String account=Spool.user.get();
        return new FilterInputStream(source){
            long at=start;
            byte[] part;
            public int read(byte[] out,int off,int count)throws IOException{
                int n=super.read(out,off,count);
                for(int j=0;j<n;){
                    int offset=(int)(at%BLOCK);
                    if(offset==0&&Thermal.level()<2)part=new byte[(int)Math.min(BLOCK,total-at)];
                    int chunk=Math.min(n-j,BLOCK-offset);
                    if(part!=null){
                        System.arraycopy(out,off+j,part,offset,chunk);
                        if(offset+chunk==part.length){
                            synchronized(Rolling.this){
                                String key=id+":"+(at-offset);
                                if(generation==epoch&&!blocks.containsKey(key)){
                                    Spool.put(key,part,account);blocks.put(key,part);used+=part.length;loaded+=part.length;trim();
                                }
                            }
                            part=null;
                        }
                    }
                    j+=chunk;at+=chunk;
                }
                return n;
            }
        };
    }
    static final class Prefix extends SequenceInputStream {
        final int length;
        Prefix(Vector<InputStream> blocks){super(blocks.elements());length=blocks.size()*BLOCK;}
    }
    // Read each opening block once. Stop at a gap, even if later blocks are present.
    Prefix prefix(String id,long size){
        int generation,count;
        synchronized(this){
            generation=epoch;
            count=(int)Math.min(Math.min(8,limit/BLOCK),(size-1)/BLOCK);
        }
        Vector<InputStream> parts=new Vector<>();
        for(int i=0;i<count;i++){
            String key=id+":"+(i*BLOCK);
            byte[] data;
            synchronized(this){data=blocks.get(key);}
            // A disk read can involve the keystore. Leave the memory cache available.
            if(data==null)data=Spool.get(key);
            if(data==null||data.length!=BLOCK)break;
            parts.add(new ByteArrayInputStream(data));
        }
        synchronized(this){
            if(generation!=epoch)return null;
            hits+=parts.size();
            if(parts.size()<count)misses++;
        }
        return parts.isEmpty()?null:new Prefix(parts);
    }
    synchronized InputStream replay(String id,long first,long last){
        if(first<0||last<first||last-first>=limit)return null;
        Vector<InputStream> parts=new Vector<>();
        for(long at=first;at<=last;){
            int offset=(int)(at%BLOCK);
            byte[] data=blocks.get(id+":"+(at-offset));if(data==null)data=Spool.get(id+":"+(at-offset));
            if(data==null||offset>=data.length){misses++;return null;}
            int n=(int)Math.min(data.length-offset,last-at+1);
            parts.add(new ByteArrayInputStream(data,offset,n));
            at+=n;
        }
        hits+=parts.size();
        return new SequenceInputStream(parts.elements());
    }
    private byte[] get(String id,long offset,long size,Reader reader,int expected)throws IOException {
        String key=id+":"+offset;
        FutureTask<byte[]> task;
        boolean owner=false;
        synchronized(this){
            if(expected!=epoch)throw new IOException("Expired read");
            byte[] cached=blocks.get(key);
            if(cached!=null){hits++;return cached;}
            task=pending.get(key);
            if(task==null){
                owner=true;
                misses++;
                task=new FutureTask<>(()->{
                    slots.acquire();
                    try{
                        synchronized(this){if(expected!=epoch)throw new IOException("Expired read");}
                        int length=(int)Math.min(size-offset,BLOCK);
                        byte[] data=reader.load(offset,length);
                        if(data.length!=length)throw new EOFException();
                        synchronized(this){
                            if(expected==epoch){
                                blocks.put(key,data);
                                used+=length;
                                loaded+=length;
                                trim();
                            }
                        }
                        return data;
                    }finally{slots.release();}
                });
                pending.put(key,task);
            }
        }
        if(owner){
            try{task.run();}
            finally{synchronized(this){pending.remove(key,task);}}
        }
        try{return task.get();}
        catch(InterruptedException e){Thread.currentThread().interrupt();throw new InterruptedIOException();}
        catch(ExecutionException e){throw new IOException("Block unavailable",e.getCause());}
    }
    final class Window extends InputStream {
        final String id;
        final long size;
        final Reader reader;
        final boolean predictive;
        volatile long pos;
        volatile boolean closed;
        long end,base=-1,previousStart;
        int depth=1;
        byte[] data;
        Window(String id,long size,Reader reader,boolean predictive){
            this.id=id;this.size=this.end=size;this.reader=reader;this.predictive=predictive;
        }
        public long skip(long count){
            long n=Math.max(0,Math.min(count,end-pos));
            pos+=n;
            return n;
        }
        public int read()throws IOException{
            byte[] b=new byte[1];
            return read(b,0,1)<0?-1:b[0]&255;
        }
        public int read(byte[] out,int off,int len)throws IOException{
            if(closed)throw new IOException("Closed");
            if(len==0)return 0;
            if(pos>=end)return -1;
            long block=pos-pos%BLOCK;
            if(block!=base){
                int generation;
                synchronized(Rolling.this){generation=epoch;}
                data=get(id,block,size,reader,generation);
                long now=System.nanoTime();
                if(base<0||base+BLOCK!=block)depth=1;
                else{
                    // A slow demand read means the current lead did not cover network latency.
                    long elapsed=now-previousStart;
                    if(elapsed>0&&elapsed<300000000L)depth=Math.min(4,depth+1);
                    else if(elapsed>1500000000L)depth=1;
                    else depth=2;
                }
                previousStart=now;
                base=block;
                int lead=predictive?Math.min(depth,Thermal.ahead()):0;
                for(int i=1;i<=lead;i++){
                    final long next=block+(long)i*BLOCK;
                    if(next>=end)break;
                    ahead.execute(()->{
                        if(!closed&&pos<next&&next-pos<=(long)Thermal.ahead()*BLOCK)
                            try{get(id,next,size,reader,generation);}catch(IOException ignored){}
                    });
                }
            }
            int at=(int)(pos-base);
            int n=(int)Math.min(end-pos,Math.min(len,data.length-at));
            System.arraycopy(data,at,out,off,n);
            pos+=n;
            return n;
        }
        public void close(){closed=true;data=null;}
    }
    interface Opener { InputStream open() throws Exception; }
    static Reader local(Opener opener){
        return (start,n)->{
            try(InputStream in=opener.open()){
                if(in instanceof FileInputStream)((FileInputStream)in).getChannel().position(start);
                else while(start>0){
                    long step=in.skip(start);
                    if(step<=0)throw new EOFException();
                    start-=step;
                }
                return exact(in,n);
            }
        };
    }
    static byte[] exact(InputStream in,int n)throws IOException{
        byte[] data=new byte[n];
        new DataInputStream(in).readFully(data);
        return data;
    }
}
