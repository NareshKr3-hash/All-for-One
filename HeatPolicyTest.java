package app.allforone.host;

/** Deterministic host-JVM tests. Never override the phone's sensors or OS safeguards. */
public final class HeatPolicyTest {
    private static void equal(int want,int actual){
        if(want!=actual)throw new AssertionError("Expected "+want+" but got "+actual);
    }
    public static void main(String[] args){
        HeatPolicy p=new HeatPolicy();
        equal(0,p.update(-1,-1,0));
        equal(0,p.update(0,379,1000));
        equal(1,p.update(-1,380,2000));
        equal(2,p.update(-1,410,3000));
        equal(3,p.update(-1,440,4000));
        equal(3,p.update(0,300,33999));
        equal(0,p.update(0,300,34000));
        equal(1,p.update(1,300,35000));
        equal(2,p.update(2,-1,36000));
        equal(3,p.update(3,300,37000));
        equal(3,p.update(6,300,39000));
        equal(3,p.update(1,300,67000));
        equal(1,p.update(1,300,69000));
        equal(0,p.update(0,300,99000));
        equal(4,HeatPolicy.ahead(0));
        equal(1,HeatPolicy.ahead(1));
        equal(0,HeatPolicy.ahead(2));
        equal(0,HeatPolicy.ahead(3));
        System.out.println("PASS Android battery fallback, system pressure, read-ahead and timed recovery");
    }
}
