package app.allforone.host;

/** App workload policy. Values are not hardware safety limits. Time is elapsed milliseconds. */
final class HeatPolicy {
    private int level;
    private long lastHigh;
    int update(int status,int batteryTenths,long now){
        // Android's status and the battery are independent signals.
        int next=Math.max(0,Math.min(3,status));
        if(batteryTenths>=440)next=3;
        else if(batteryTenths>=410)next=Math.max(2,next);
        else if(batteryTenths>=380)next=Math.max(1,next);
        if(next>=level||now-lastHigh>=30000){
            lastHigh=now;
            level=next;
        }
        return level;
    }
    static int ahead(int level){return level>=2?0:level==1?1:4;}
}
