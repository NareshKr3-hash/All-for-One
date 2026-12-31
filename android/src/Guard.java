package app.allforone.host;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.*;
import java.net.IDN;
import java.util.Locale;

/** Exact domain and subdomain rules from the bundled AdGuard DNS filter snapshot. */
public final class Guard {
    private static SharedPreferences prefs;
    private static volatile Rules rules;

    public static synchronized void init(Context c) {
        prefs=c.getSharedPreferences("afo",0);
        if(rules==null)try(DataInputStream in=new DataInputStream(
                new BufferedInputStream(c.getAssets().open("adguard.bin")))){
            rules=new Rules(in);
        }catch(IOException e){android.util.Log.w("AfoGuard","Domain list unavailable",e);}
    }
    static boolean enabled(){return rules!=null && prefs.getBoolean("adguard",true);}
    static void enable(boolean value){prefs.edit().putBoolean("adguard",value).apply();}
    static int count(){return rules==null?0:rules.offsets.length-1;}
    public static boolean blocked(String host){
        return enabled() && rules.matches(host);
    }
    static final class Rules {
        final byte[] data;
        final int[] offsets;
        Rules(DataInputStream in)throws IOException{
            offsets=new int[in.readInt()+1];
            data=new byte[in.readInt()];
            in.readFully(data);
            int n=1;
            for(int i=0;i<data.length;i++)if(data[i]==0)offsets[n++]=i+1;
            if(n!=offsets.length)throw new IOException("Invalid domain list");
        }
        int rule(String s){
            int lo=0,hi=offsets.length-2;
            while(lo<=hi){
                int mid=(lo+hi)>>>1,base=offsets[mid],length=offsets[mid+1]-base-2;
                int cmp=0;
                for(int i=0;i<Math.min(length,s.length());i++){
                    cmp=s.charAt(i)-data[base+1+i];
                    if(cmp!=0)break;
                }
                if(cmp==0)cmp=s.length()-length;
                if(cmp==0)return data[base];
                if(cmp<0)hi=mid-1;else lo=mid+1;
            }
            return 0;
        }
        boolean matches(String host){
            if(host==null||host.length()>254||host.indexOf(':')>=0)return false;
            String d;
            try{d=IDN.toASCII(host).toLowerCase(Locale.ROOT);}catch(IllegalArgumentException invalid){return true;}
            if(d.endsWith("."))d=d.substring(0,d.length()-1);
            boolean deny=false;
            for(int dot=d.indexOf('.');dot>=0;dot=d.indexOf('.')){
                int flag=rule(d);
                if(flag==2)return false;
                if(flag==1)deny=true;
                d=d.substring(dot+1);
            }
            return deny;
        }
    }
}
