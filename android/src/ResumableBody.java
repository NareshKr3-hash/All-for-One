package app.allforone.host;

import java.io.*;

/** Reopen a dropped range only when the representation is unchanged. */
final class ResumableBody extends InputStream {
    interface Reopen {
        InputStream remaining(long first,long last)throws IOException;
    }
    private final long end;
    private final Reopen reopen;
    private final byte[] single=new byte[1];
    private InputStream active;
    private long position;
    private int retries;
    private boolean closed;
    ResumableBody(InputStream source,long start,long length,Reopen callback) {
        active=source; position=start; end=start+length; reopen=callback;
    }
    public int read()throws IOException{
        return read(single,0,1)<0?-1:single[0]&255;
    }
    public int read(byte[] buffer,int offset,int count)throws IOException {
        if(closed)throw new IOException("Closed");
        if(count==0)return 0;
        if(position==end)return -1;
        while(true){
            try{
                int n=active.read(buffer,offset,(int)Math.min(count,end-position));
                if(n<0)throw new EOFException("Incomplete media response");
                position+=n;
                return n;
            }catch(IOException failure){
                if(closed||Thread.currentThread().isInterrupted()||retries++>=2)throw failure;
                try{active.close();}catch(IOException ignored){}
                active=reopen.remaining(position,end-1);
            }
        }
    }
    public void close()throws IOException {
        if(!closed){closed=true;active.close();}
    }
}
