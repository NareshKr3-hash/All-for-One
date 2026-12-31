package app.allforone.host;

import android.util.Xml;
import java.io.*;
import java.net.*;
import javax.net.ssl.*;
import java.util.*;
import java.util.regex.*;
import java.util.zip.CRC32;
import org.json.*;
import org.xmlpull.v1.XmlPullParser;

final class NewsMedia extends NativeMedia {
    private final List<String> ids=new ArrayList<>();
    private final LinkedHashMap<Integer,Part> window=new LinkedHashMap<Integer,Part>(4,.75f,true){
        protected boolean removeEldestEntry(Map.Entry<Integer,Part> e){return size()>3;}
    };
    String host,user,password;
    Socket socket;
    InputStream in;
    OutputStream out;
    long stride;
    static final class Part {
        long start,total;
        byte[] data;
        String filename;
    }
    void start(byte[] xml,JSONObject d)throws Exception{
        host=d.getString("host").trim();user=d.optString("user");password=d.optString("password");
        if(!host.matches("[a-zA-Z0-9.-]{3,253}")||!host.contains(".")||Guard.blocked(host)||
           user.length()>256||password.length()>512||Pattern.compile("\\p{Cntrl}").matcher(user+password).find())throw new IOException();
        parse(xml);
        connect();
        first();
    }
    void parse(byte[] xml)throws Exception{
        XmlPullParser x=Xml.newPullParser();
        x.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false);
        x.setInput(new ByteArrayInputStream(xml),"UTF-8");
        TreeMap<Integer,String> parts=null;
        int best=0;
        for(int ev=x.nextToken();ev!=XmlPullParser.END_DOCUMENT;ev=x.nextToken()){
            if(x.getDepth()>20)throw new IOException();
            if(ev==XmlPullParser.DOCDECL&&x.getText().contains("["))throw new IOException();
            if(ev==XmlPullParser.START_TAG&&"file".equals(x.getName())){
                String sub=ReleaseIndex.attr(x,"subject");
                parts=Pattern.compile("(?i)\\.(mp4|webm|m4v|m4a|mp3|ogg)(?:[\"\\s]|$)").matcher(sub).find()?new TreeMap<>():null;
            }else if(parts!=null&&ev==XmlPullParser.START_TAG&&"segment".equals(x.getName())){
                int number=Integer.parseInt(ReleaseIndex.attr(x,"number"));
                String id=x.nextText().trim();
                if(!id.matches("[!-;=?-~]{1,450}")||!id.contains("@")||number<1||number>20000||parts.put(number,id)!=null)throw new IOException();
            }else if(ev==XmlPullParser.END_TAG&&"file".equals(x.getName())&&parts!=null){
                if(parts.size()>best&&parts.lastKey()==parts.size()){
                    ids.clear();ids.addAll(parts.values());best=parts.size();
                }
                parts=null;
            }
        }
        if(ids.isEmpty())throw new IOException();
    }
    void connect()throws Exception{
        InetAddress ip=InetAddress.getByName(host);
        if(ip.isAnyLocalAddress()||ip.isLinkLocalAddress()||ip.isLoopbackAddress()||ip.isSiteLocalAddress()||
           ip.isMulticastAddress()||(ip instanceof Inet6Address&&(ip.getAddress()[0]&254)==252))throw new IOException();
        Socket raw=new Socket();socket=raw;raw.connect(new InetSocketAddress(ip,563),9000);raw.setSoTimeout(18000);
        SSLSocket tls=(SSLSocket)((SSLSocketFactory)SSLSocketFactory.getDefault()).createSocket(raw,host,563,true);
        socket=tls;
        SSLParameters params=tls.getSSLParameters();params.setEndpointIdentificationAlgorithm("HTTPS");
        tls.setSSLParameters(params);tls.startHandshake();
        in=new BufferedInputStream(tls.getInputStream());out=tls.getOutputStream();
        login();
    }
    void login()throws Exception{
        String greeting=line();
        if(!greeting.startsWith("200 ")&&!greeting.startsWith("201 "))throw new IOException();
        if(!user.isEmpty()){
            String reply=cmd("AUTHINFO USER "+user);
            if(reply.startsWith("381 "))reply=cmd("AUTHINFO PASS "+password);
            if(!reply.startsWith("281 "))throw new IOException();
        }
    }
    String line()throws IOException{
        StringBuilder b=new StringBuilder();
        while(b.length()<8192){
            int c=in.read();if(c==-1)throw new EOFException();
            if(c==10)return b.toString();
            if(c!=13)b.append((char)c);
        }
        throw new IOException();
    }
    String cmd(String s)throws IOException{
        out.write((s+"\r\n").getBytes("UTF-8"));out.flush();return line();
    }
    static String field(String s,String k)throws IOException{
        Matcher m=Pattern.compile(" "+k+"=([^ ]+)").matcher(s);
        if(!m.find())throw new IOException();
        return m.group(1);
    }
    Part fetch(int index)throws Exception{
        if(!cmd("BODY <"+ids.get(index)+">").startsWith("222 "))throw new IOException();
        Part p=new Part();
        ByteArrayOutputStream decoded=new ByteArrayOutputStream();
        boolean began=false,ended=false,multi=ids.size()>1,offset=false;
        int count=0;
        while(!stopped){
            String s=line();if(s.equals("."))break;
            if((count+=s.length()+1)>4000000)throw new IOException();
            if(s.startsWith(".."))s=s.substring(1);
            if(ended)continue;
            if(!began){
                if(!s.startsWith("=ybegin "))continue;
                p.total=Long.parseLong(field(s,"size"));
                if(!s.contains(" name=")||p.total<=0||p.total>50000000000L)throw new IOException();
                p.filename=s.substring(s.indexOf(" name=")+6).trim();
                began=true;continue;
            }
            if(s.startsWith("=ypart ")){
                p.start=Long.parseLong(field(s,"begin"))-1;offset=true;continue;
            }
            if(s.startsWith("=yend ")){
                p.data=decoded.toByteArray();
                if(multi&&!offset||p.start<0||p.data.length==0||p.data.length!=Long.parseLong(field(s,"size"))||
                   p.start+p.data.length>p.total)throw new IOException();
                CRC32 crc=new CRC32();crc.update(p.data);
                if(crc.getValue()!=Long.parseLong(field(s,multi?"pcrc32":"crc32"),16))throw new IOException();
                ended=true;continue;
            }
            for(int j=0;j<s.length();j++){
                int c=s.charAt(j);
                if(c=='='){if(++j==s.length())throw new IOException();c=s.charAt(j)-64;}
                decoded.write(c-42);
            }
            if(decoded.size()>2097152)throw new IOException();
        }
        if(!ended||stopped)throw new IOException();
        return p;
    }
    void first()throws Exception{
        Part p=fetch(0);
        size=p.total;stride=p.data.length;name=p.filename;mime=type(name);
        if(p.start!=0||mime==null||(size+stride-1)/stride!=ids.size())throw new IOException();
        window.put(0,p);
    }
    synchronized int readAt(long pos,byte[] data,int off,int n)throws Exception{
        if(stopped)throw new IOException();
        int i=(int)(pos/stride);
        Part p=window.get(i);
        if(p==null){
            try{p=fetch(i);}catch(IOException e){
                if(stopped||socket==null)throw e;
                socket.close();connect();p=fetch(i);
            }
            if(p.start!=i*stride||p.total!=size||!p.filename.equals(name)||p.data.length!=Math.min(size-p.start,stride))throw new IOException();
            window.put(i,p);
        }
        int at=(int)(pos-p.start),len=Math.min(n,p.data.length-at);
        System.arraycopy(p.data,at,data,off,len);return len;
    }
    public void close(){
        stopped=true;
        try{if(socket!=null)socket.close();}catch(Exception ignored){}
        synchronized(this){
            try{if(socket!=null)socket.close();}catch(Exception ignored){}
            user=password=null;window.clear();ids.clear();
        }
    }
}
