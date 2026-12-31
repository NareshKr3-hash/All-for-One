"""Lazy host load sampling. Windows CPU load is not a temperature estimate."""
import threading
import time
try:
    import psutil
except ImportError:
    psutil=None

class Performance:
    def __init__(self):
        self.lock=threading.Lock()
        self.pressure=0
        self.last_high=0
        self.economy=False
        self.due=0
        self.prev=None
        self.cpu=None
        self.temp=None

    def _update(self,now,cpu,sensor_level):
        # A busy CPU only reduces speculative work. Only a critical sensor
        # reading can pause admission. Current streams retain their slots.
        level=max(sensor_level,2 if cpu is not None and cpu>=93 else
                  1 if cpu is not None and cpu>=80 else 0)
        if level>=self.pressure or now-self.last_high>=30:
            self.pressure=level
            self.last_high=now

    def _sample(self,now):
        self.due=now+3
        self.cpu=self.temp=None
        if not psutil:return
        try:
            t=psutil.cpu_times()
            # psutil includes interrupt and DPC time in Windows kernel time.
            total=t.user+t.system+t.idle
            if self.prev and total>self.prev[0]:
                busy=1-(t.idle-self.prev[1])/(total-self.prev[0])
                self.cpu=round(min(100,max(0,100*busy)),1)
            self.prev=(total,t.idle)
        except (AttributeError,OSError,psutil.Error):pass
        level=0
        try:
            sensors=getattr(psutil,'sensors_temperatures',lambda:{})()
            for name,rows in sensors.items():
                if name.lower() not in ('coretemp','k10temp','cpu_thermal','zenpower'):continue
                for row in rows:
                    c=row.current
                    if c is None or not 0<c<150:continue
                    self.temp=max(self.temp or 0,c)
                    if row.critical and c>=row.critical:level=3
                    elif row.high and c>=row.high:level=max(level,2)
        except (AttributeError,OSError,psutil.Error,NotImplementedError):pass
        self._update(now,self.cpu,level)

    def level(self):
        now=time.monotonic()
        if now>=self.due:
            with self.lock:
                if now>=self.due:self._sample(now)
        return max(self.pressure,int(self.economy))

    def ahead(self):
        return (2,1,0,0)[self.level()]

    def snapshot(self):
        level=self.level()
        return dict(level=level,economy=self.economy,readAhead=(2,1,0,0)[level],
                    cpu=self.cpu,cpuC=self.temp,cooling=self.pressure>0)

