package app.allforone.host;

import android.util.Xml;
import org.xmlpull.v1.XmlPullParser;
import java.net.*;
import java.io.*;
import java.util.*;
import org.json.*;

// Phone-only indexer. Keys and release links are never written to the catalogue.
final class ReleaseIndex {
    static JSONObject search(Nexus n,JSONObject d)throws Exception{
        String protocol=d.getString("protocol"), term=d.optString("term").trim();
        if(protocol.equals("archive")){
            Live.Pick p=n.lookup(d.getString("key"));
            if(p==null||!p.source.equals("https://archive.org/details/"+p.archiveId)||
               !AfoIndex.get(n.app).source(p.provider).enabled)throw new IOException();
            p.resolve();
            JSONArray out=new JSONArray();
            if(p.torrent!=null)out.put(new JSONObject().put("title",p.title).put("url",p.torrent).put("type","Torrent"));
            return new JSONObject().put("rows",out);
        }
        boolean tor=protocol.equals("Torznab");
        if(!tor&&!protocol.equals("Newznab"))throw new IOException();
        byte[] xml;
        if(d.has("xml"))xml=d.getString("xml").getBytes("UTF-8");
        else {
            URL api=FeedIndex.publicFeed(d.getString("url"));
            String key=d.optString("apiKey");
            if(term.isEmpty()||term.length()>80||key.length()>256||api.toString().contains("\\"))throw new IOException();
            for(InetAddress ip:InetAddress.getAllByName(api.getHost())){
                if(ip.isAnyLocalAddress()||ip.isLinkLocalAddress()||ip.isLoopbackAddress()||ip.isSiteLocalAddress()||
                   ip.isMulticastAddress()||(ip instanceof Inet6Address&&(ip.getAddress()[0]&254)==252))throw new IOException();
            }
            String query="?t=search&o=xml&limit=50&q="+Live.esc(term)+(key.isEmpty()?"":"&apikey="+Live.esc(key));
            HttpURLConnection c=(HttpURLConnection)new URL(api.toString()+query).openConnection();
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(7000);c.setReadTimeout(11000);
            try{
                if(c.getResponseCode()!=200)throw new IOException();
                try(InputStream in=TransferMeter.provider(c.getInputStream());ByteArrayOutputStream b=new ByteArrayOutputStream()){
                    byte[] buf=new byte[8192];
                    for(int count;(count=in.read(buf))!=-1;){
                        if(b.size()+count>1500000)throw new IOException();
                        b.write(buf,0,count);
                    }
                    xml=b.toByteArray();
                }
            }finally{c.disconnect();}
        }
        return new JSONObject().put("rows",parse(xml,tor));
    }
    static String attr(XmlPullParser x,String name){String v=x.getAttributeValue(null,name);return v==null?"":v;}
    static boolean valid(String link,boolean tor){
        if(link.length()>4096||link.contains("\\")||link.matches("(?s).*\\p{Cntrl}.*"))return false;
        if(tor&&link.startsWith("magnet:?"))
            return link.matches("(?i)magnet:\\?(?:[^#]*&)?xt=urn:(btih:([a-f0-9]{40}|[a-z2-7]{32})|btmh:1220[a-f0-9]{64})(&[^#]*)?");
        try{
            URL u=Sources.validate(link);
            return u.getRef()==null&&(u.getPort()==443||u.getPort()==-1);
        }catch(Exception e){return false;}
    }
    static JSONArray parse(byte[] xml,boolean tor)throws Exception{
        XmlPullParser x=Xml.newPullParser();
        x.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false);
        x.setInput(new ByteArrayInputStream(xml),"UTF-8");
        JSONArray rows=new JSONArray();
        Set<String> seen=new HashSet<>();
        boolean rss=false;
        int item=0;
        String title="",link="",enc="",size="",seed="",mag="",category="";
        for(int ev=x.nextToken();ev!=XmlPullParser.END_DOCUMENT;ev=x.nextToken()){
            if(ev==XmlPullParser.DOCDECL||x.getDepth()>25)throw new IOException();
            String tag=x.getName();
            if(ev==XmlPullParser.START_TAG){
                if("error".equals(tag))throw new IOException();
                if(x.getDepth()==1&&"rss".equals(tag))rss=true;
                if("item".equals(tag)&&item==0){item=x.getDepth();title=link=enc=size=seed=mag=category="";}
                else if(item>0&&x.getDepth()==item+1){
                    if("title".equals(tag))title=x.nextText().trim();
                    else if("link".equals(tag))link=x.nextText().trim();
                    else if("enclosure".equals(tag)){
                        String type=attr(x,"type").toLowerCase(Locale.ROOT);
                        if(type.contains(tor?"nzb":"torrent")||type.startsWith("audio/")||type.startsWith("video/")){link="";enc="!";continue;}
                        enc=attr(x,"url");if(size.isEmpty())size=attr(x,"length");
                    }else if("attr".equals(tag)){
                        String v=attr(x,"value");
                        switch(attr(x,"name")){
                            case "magneturl":mag=v;break;
                            case "size":size=v;break;
                            case "seeders":seed=v;break;
                            case "category":category=v;break;
                        }
                    }
                }
            }else if(ev==XmlPullParser.END_TAG&&item>0&&x.getDepth()==item&&"item".equals(tag)){
                item=0;
                String url=tor&&mag.startsWith("magnet:")&&valid(mag,true)?mag:enc.isEmpty()?link:enc;
                if(rows.length()>=50||title.isEmpty()||!valid(url,tor)||!seen.add(url))continue;
                JSONObject r=new JSONObject().put("title",title.substring(0,Math.min(title.length(),260))).put("url",url)
                    .put("type",tor?(url.startsWith("magnet:")?"Magnet":"Torrent"):"NZB");
                if(size.matches("[0-9]{1,15}"))r.put("bytes",Long.parseLong(size));
                if(tor&&seed.matches("[0-9]{1,9}"))r.put("seeders",Integer.parseInt(seed));
                if(category.matches("[0-9]{1,6}"))r.put("category",category);
                rows.put(r);
            }
        }
        if(!rss)throw new IOException();
        return rows;
    }
}
