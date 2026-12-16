"""Device accounting, independent of the five-minute protection decision.
All counters are deltas at the end of the nlbwmon sampling interval. Missing
time is never apportioned to a device. Only the web history API reads these tables.
"""
import collections
import time

WINDOWS=(600,3600,21600,86400,259200,604800)
KEEP=14*1440

def day(stamp):
    return time.strftime('%Y-%m-%d',time.localtime(stamp))

def limits(params,now):
    end=int(now)//60+1
    if 'begin' in params or 'end' in params:
        left=params.get('begin')
        right=params.get('end')
        if ('span' in params or type(left)!=int or type(right)!=int or
            left%60 or right%60 or not (end-KEEP<=left//60<right//60<=end)):
            raise ValueError('请在最近 14 天内选择完整的分钟范围')
        return left//60,right//60
    span=params.get('span')
    if type(span)!=int or span not in WINDOWS:raise ValueError('无效的设备时间范围')
    return end-span//60,end

class Rollup:
    def __init__(self,conn):
        self.conn=conn
        self.buf={}
        self.cover=collections.Counter()
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS device_minutes(
            m INTEGER,mac TEXT,tx INTEGER,rx INTEGER,peak REAL,at INTEGER,
            PRIMARY KEY(m,mac)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS device_cover(m INTEGER PRIMARY KEY,sec INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS device_daily(
            d TEXT,mac TEXT,tx INTEGER,rx INTEGER,PRIMARY KEY(d,mac)) WITHOUT ROWID;
        """)
        # Migrate once, inside the same transaction as the migration marker.
        if not conn.execute("SELECT 1 FROM info WHERE k='device_daily_v1'").fetchone():
            with conn:
                conn.execute("""INSERT INTO device_daily
                    SELECT date(h*3600,'unixepoch','localtime'),mac,sum(tx),sum(rx)
                    FROM devices GROUP BY 1,2""")
                conn.execute("INSERT INTO info VALUES('device_daily_v1','1')")
    def sample(self,ts,elapsed,deltas):
        if not deltas or not 0<elapsed<=75:return
        m=int(ts)//60
        self.cover[m]+=int(elapsed)
        for mac,(tx,rx) in deltas.items():
            if not tx and not rx:continue
            row=self.buf.setdefault((m,mac),[0,0,0.,int(ts)])
            row[0]+=tx;row[1]+=rx
            value=tx*8e-6/elapsed
            if value>row[2]:row[2:]=[value,int(ts)]
    def write(self,hours):
        # Owner commits with the WAN checkpoint and hostlast. Keep buffers on transaction failure.
        self.conn.executemany("""INSERT INTO device_minutes VALUES(?,?,?,?,?,?)
            ON CONFLICT(m,mac) DO UPDATE SET tx=tx+excluded.tx,rx=rx+excluded.rx,
            at=CASE WHEN excluded.peak>peak THEN excluded.at ELSE at END,peak=max(peak,excluded.peak)""",
            ((m,mac,*v) for (m,mac),v in self.buf.items()))
        self.conn.executemany("""INSERT INTO device_cover VALUES(?,?)
            ON CONFLICT(m) DO UPDATE SET sec=sec+excluded.sec""",self.cover.items())
        self.conn.executemany("""INSERT INTO device_daily VALUES(?,?,?,?)
            ON CONFLICT(d,mac) DO UPDATE SET tx=tx+excluded.tx,rx=rx+excluded.rx""",
            ((day(h*3600),mac,*v) for (h,mac),v in hours.items()))
    def clear(self):
        self.buf.clear();self.cover.clear()
    def prune(self,ts):
        cut=int(ts)//60+1-KEEP
        self.conn.execute('DELETE FROM device_minutes WHERE m<?',(cut,))
        self.conn.execute('DELETE FROM device_cover WHERE m<?',(cut,))
        self.conn.execute('DELETE FROM device_daily WHERE d<?',(day(ts-365*86400),))
    def days(self,mac,ts,count,hours):
        if type(count)!=int or count not in (7,30,90,365):raise ValueError('无效的天数')
        start=day(ts-(count-1)*86400)
        out={d:[tx,rx] for d,tx,rx in self.conn.execute('SELECT d,tx,rx FROM device_daily WHERE d>=? AND d<=? AND mac=?',(start,day(ts),mac))}
        for (h,k),(tx,rx) in hours.items():
            date=day(h*3600)
            if mac==k and start<=date<=day(ts):
                row=out.setdefault(date,[0,0]);row[0]+=tx;row[1]+=rx
        return [[d,*out[d]] for d in sorted(out)]
    def read(self,params,now,hours):
        left,right=limits(params,now)
        # For an old chart point only, explicitly offer the containing hour as a
        # reference. Never silently expand a ranking or an arbitrary user range.
        at=params.get('point')
        if at is not None and (type(at)!=int or 'begin' not in params or
             not left<=at//60<right or at>now or right-left>60):
            raise ValueError('所选时间点无效')
        sql=self.conn.execute
        def covers(a,b):
            rec=sql('SELECT count(*),coalesce(sum(sec),0) FROM device_cover WHERE m>=? AND m<?',(a,b)).fetchone()
            return rec[0]+sum(1 for m in self.cover if a<=m<b and not sql('SELECT 1 FROM device_cover WHERE m=?',(m,)).fetchone()),rec[1]+sum(v for m,v in self.cover.items() if a<=m<b)
        count,duration=covers(left,right)
        expanded=False
        if at is not None and not count:
            h=at//3600
            if (h+1)*60<=int(now)//60+1 and not covers(60*h,60*h+60)[0] and sql('SELECT 1 FROM devices WHERE h=? LIMIT 1',(h,)).fetchone():
                left,right=h*60,h*60+60;expanded=True
        # A complete hour includes the minute entries and, during migration, an
        # unresolvable older portion. Only add the residual; never divide it into minutes.
        first,last=(left+59)//60,right//60
        bins={}
        for h,mac,tx,rx,peak in sql("""SELECT m/60,mac,sum(tx),sum(rx),max(peak)
                FROM device_minutes WHERE m>=? AND m<? GROUP BY 1,2""",(left,right)):
            bins[h,mac]=[tx,rx,peak]
        for (m,mac),(tx,rx,peak,_) in self.buf.items():
            if left<=m<right:
                row=bins.setdefault((m//60,mac),[0,0,0])
                row[0]+=tx;row[1]+=rx;row[2]=max(row[2],peak)
        coarse=set();residual=0
        if first<last:
            totals={(h,k):[tx,rx] for h,k,tx,rx in sql('SELECT h,mac,tx,rx FROM devices WHERE h>=? AND h<?',(first,last))}
            for key,(tx,rx) in hours.items():
                if first<=key[0]<last:
                    row=totals.setdefault(key,[0,0]);row[0]+=tx;row[1]+=rx
            for (h,k),(tx,rx) in totals.items():
                row=bins.setdefault((h,k),[0,0,None])
                if tx>row[0] or rx>row[1]:
                    coarse.add(h);residual+=max(0,tx-row[0])
                    row[0]=max(row[0],tx);row[1]=max(row[1],rx)
        items={}
        for (h,k),(tx,rx,peak) in bins.items():
            r=items.setdefault(k,dict(mac=k,tx=0,rx=0,peak=None))
            r['tx']+=tx;r['rx']+=rx
            if peak is not None:r['peak']=round(max(peak,r['peak'] or 0),4)
        rows=sorted(items.values(),key=lambda r:(-r['tx'],-r['rx'],r['mac']))
        return dict(begin=left*60,end=right*60,now=int(now),minutes=count,seconds=duration,
            coarse=len(coarse),coarse_tx=residual,expanded=expanded,point=at,
            tx=sum(r['tx'] for r in rows),rx=sum(r['rx'] for r in rows),devices=len(rows),rows=rows[:300])
