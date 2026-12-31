package app.allforone.host;

import android.content.Context;
import java.io.*;
import java.util.*;
import org.libtorrent4j.*;
import org.libtorrent4j.swig.settings_pack;

final class PeerMedia extends NativeMedia {
    SessionManager manager;
    TorrentHandle handle;
    TorrentInfo info;
    File dir,file;
    long base;
    int pieceLength;
    RandomAccessFile reader;
    String selection="";
    int lastRequested=-1;
    void start(Context context,byte[] bytes,String magnet,List<TcpEndpoint> testPeers)throws Exception{
        dir=new File(context.getCacheDir(),"afo-torrent-stream");
        wipe(dir);
        if(!dir.mkdirs())throw new IOException();
        SettingsPack sp=new SettingsPack();
        sp.setEnableDht(testPeers==null);sp.setEnableLsd(false);
        sp.setBoolean(settings_pack.bool_types.enable_upnp.swigValue(),false);
        sp.setBoolean(settings_pack.bool_types.enable_natpmp.swigValue(),false);
        sp.setBoolean(settings_pack.bool_types.ssrf_mitigation.swigValue(),true);
        sp.setBoolean(settings_pack.bool_types.validate_https_trackers.swigValue(),true);
        sp.connectionsLimit(32);
        if(testPeers!=null){sp.listenInterfaces("127.0.0.1:0");sp.setDhtBootstrapNodes("");}
        manager=new SessionManager(false);
        manager.start(new SessionParams(sp));
        if(magnet!=null)bytes=manager.fetchMagnet(magnet,45,dir);
        if(bytes==null||bytes.length>4194304)throw new IOException();
        info=new TorrentInfo(bytes);
        if(!info.isValid()||info.numFiles()>4096||info.numPieces()>300000||info.pieceLength()>16777216)throw new IOException();
        FileStorage fs=info.files();
        int index=-1;
        for(int i=0;i<info.numFiles();i++){
            File candidate=new File(dir,fs.filePath(i));
            if(fs.fileAbsolutePath(i)||fs.fileFlags(i).and_(FileStorage.FLAG_SYMLINK).non_zero()||
               !candidate.getCanonicalPath().startsWith(dir.getCanonicalPath()+File.separator))throw new IOException();
            if(!selection.isEmpty()&&!fs.filePath(i).equals(selection)&&!fs.filePath(i).endsWith("/"+selection))continue;
            String kind=type(fs.fileName(i));
            if(kind!=null&&fs.fileSize(i)>size){
                size=fs.fileSize(i);name=fs.fileName(i);mime=kind;index=i;file=candidate;base=fs.fileOffset(i);
            }
        }
        pieceLength=info.pieceLength();
        if(index<0||size>dir.getUsableSpace()-134217728L-2L*pieceLength)throw new IOException();
        Priority[] pri=Priority.array(Priority.IGNORE,info.numFiles());pri[index]=Priority.DEFAULT;
        manager.download(info,dir,null,pri,testPeers,TorrentFlags.SEQUENTIAL_DOWNLOAD);
        long until=now()+12000;
        while((handle=manager.find(info.infoHash()))==null&&now()<until)Thread.sleep(80);
        if(handle==null||!handle.isValid())throw new IOException();
        handle.resume();
        request((int)(base/pieceLength));
    }
    synchronized void request(int piece)throws IOException{
        if(stopped)throw new IOException();
        if(piece==lastRequested)return;
        if(lastRequested>=0&&(piece<lastRequested||piece>lastRequested+3))handle.clearPieceDeadlines();
        lastRequested=piece;
        int max=(int)((base+size-1)/pieceLength);
        for(int i=piece;i<=Math.min(max,piece+3);i++)if(!handle.havePiece(i))handle.setPieceDeadline(i,100+(i-piece)*600);
    }
    int readAt(long pos,byte[] b,int off,int n)throws Exception{
        int piece=(int)((base+pos)/pieceLength);
        request(piece);
        long end=now()+65000;
        while(now()<end){
            synchronized(this){
                if(stopped)throw new IOException();
                if(handle.havePiece(piece)&&file.isFile()){
                    if(reader==null)reader=new RandomAccessFile(file,"r");
                    reader.seek(pos);
                    int count=reader.read(b,off,(int)Math.min(n,pieceLength-(base+pos)%pieceLength));
                    if(count>0)return count;
                }
            }
            Thread.sleep(80);
        }
        throw new IOException();
    }
    static void wipe(File f){
        if(f==null)return;
        if(!java.nio.file.Files.isSymbolicLink(f.toPath())&&f.isDirectory()){
            File[] children=f.listFiles();if(children!=null)for(File c:children)wipe(c);
        }
        f.delete();
    }
    public synchronized void close(){
        stopped=true;
        if(reader!=null)try{reader.close();}catch(IOException ignored){}
        if(manager!=null)manager.stop();
        wipe(dir);
    }
}
