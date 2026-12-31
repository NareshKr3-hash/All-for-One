package app.allforone.host;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.regex.*;

final class Progressive implements Rolling.Reader {
    interface Transport {
        HttpURLConnection request(String url,String range,String validator)throws Exception;
    }
    static final Pattern RANGE=Pattern.compile("bytes (\\d+)-(\\d+)/(\\d+)",Pattern.CASE_INSENSITIVE);
    final String url,owner,id=UUID.randomUUID().toString();
    final Transport transport;
    final long size;
    final String mime,header,validator;
    volatile long touched=System.nanoTime();

    Progressive(String owner,String url,Transport transport)throws Exception{
        this.owner=owner;this.url=url;this.transport=transport;
        HttpURLConnection c=transport.request(url,"bytes=0-0",null);
        try{
            size=verify(c,0,0);
            String type=c.getContentType();
            mime=type==null?"":type.split(";")[0].trim().toLowerCase(Locale.ROOT);
            if(!mime.matches("(video|audio)/[a-z0-9.+-]+"))throw new IOException();
            String tag=c.getHeaderField("ETag");
            header=tag!=null&&tag.startsWith("\"")?"ETag":"Last-Modified";
            validator=c.getHeaderField(header);
            if(validator==null||validator.trim().isEmpty())throw new IOException();
            try(InputStream in=TransferMeter.provider(c.getInputStream())){Rolling.exact(in,1);}
        }finally{c.disconnect();}
    }
    static long verify(HttpURLConnection c,long start,long end)throws IOException{
        String encoding=c.getContentEncoding();
        Matcher m=RANGE.matcher(String.valueOf(c.getHeaderField("Content-Range")));
        if(c.getResponseCode()!=206||(encoding!=null&&!encoding.equalsIgnoreCase("identity"))||
            !m.matches()||Long.parseLong(m.group(1))!=start||Long.parseLong(m.group(2))!=end||
            Long.parseLong(m.group(3))<=end||
            (c.getContentLengthLong()>=0&&c.getContentLengthLong()!=end-start+1))throw new IOException("Invalid range");
        return Long.parseLong(m.group(3));
    }
    public byte[] load(long start,int count)throws Exception{
        long end=start+count-1;
        for(int attempt=0;;attempt++){
            try{
                HttpURLConnection c=transport.request(url,"bytes="+start+"-"+end,validator);
                try{
                    if(verify(c,start,end)!=size||!validator.equals(c.getHeaderField(header))||
                        !mime.equalsIgnoreCase(String.valueOf(c.getContentType()).split(";")[0].trim()))
                        throw new IOException("Source changed");
                    try(InputStream in=TransferMeter.provider(c.getInputStream())){
                        byte[] result=Rolling.exact(in,count);
                        touched=System.nanoTime();
                        return result;
                    }
                }finally{c.disconnect();}
            }catch(SocketTimeoutException|EOFException|SocketException e){
                if(attempt>=2)throw e;
                Thread.sleep(250L<<attempt);
            }
        }
    }
}
