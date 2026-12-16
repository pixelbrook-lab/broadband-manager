"""Bounded chart rollups over recorded minutes only. Keep sampled peaks separate from bucket means."""
import math
from core import ensure

# seconds of requested window -> minutes per point. The live 10-min view uses the service's ring buffer.
INTERVALS={3600:1,21600:3,86400:10,259200:30,604800:60}
def series(db,ts,span):
    ensure(type(span)==int and span in INTERVALS,'不支持的时间范围')
    step=INTERVALS[span];end=int(ts)//60;n=span//60;start=end-n+1
    minutes={r[0]:[r[1],r[2]] for r in db.db.execute('SELECT m,tx,seconds FROM traffic WHERE m>=? AND m<=?',(start,end))}
    for m,(sent,_,elapsed) in db.buf.items():
        if start<=m<=end:
            row=minutes.setdefault(m,[0,0]);row[0]+=sent;row[1]+=elapsed
    peaks={r[0]:(r[1],r[2]) for r in db.db.execute('SELECT m,value,at FROM uplink_peaks WHERE m>=? AND m<=?',(start,end))}
    for m,v in db.peaks.items():
        if start<=m<=end and (m not in peaks or peaks[m][0]<v[0]):peaks[m]=v
    points=[];total=duration=covered=known=0
    highest=None;highest_at=None;minute_max=None
    for left in range(start,end+1,step):
        b=t=count=0;top=None;when=None;max_minute=None
        for k in range(left,left+step):
            if k not in minutes:continue
            x,sec=minutes[k]
            if sec<=0:continue
            b+=x;t+=sec;count+=1
            val=x*8e-6/sec
            if max_minute is None or val>max_minute:max_minute=val
            if k in peaks:
                known+=1;v,at=peaks[k]
                if top is None or v>top:top,when=v,at
        if top is not None and (highest is None or top>highest):highest,highest_at=top,when
        if max_minute is not None and (minute_max is None or max_minute>minute_max):minute_max=max_minute
        total+=b;duration+=t;covered+=count
        points.append([left*60,round(b*8e-6/t,4) if t else None,top,b if t else None,count,when,round(max_minute,4) if max_minute is not None else None])
    return dict(span=span,step=step,now=ts,begin=start*60,points=points,bytes=total,seconds=duration,
        covered=covered,peakMinutes=known,peak=highest,peakAt=highest_at,minuteMax=minute_max,mean=total*8e-6/duration if duration else None)
