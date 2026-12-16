"""Invented local-only UI data. Never installs anything or contacts a router."""
import json,time,datetime as dt
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'root/usr/lib/uplinkguard'))
import mirrors as M,core as C,endpoints as Ep
def fixtures():
 now=int(time.time())
 devices=[dict(mac='02:00:00:00:01:%02x'%i,name='测试设备 '+str(i),ip='192.0.2.'+str(124+i),tx=int(42e9/i),rx=int(18e9/i),day=int(8e9/i),recent=int(50e6/i),pref={},until=0,warn=False) for i in range(1,9)]
 def snap(a,b):return dict(up=a,down=b)
 hrs=[[time.strftime('%m-%d %H',time.localtime(now-(23-i)*3600)),i*40000000,i*90000000,3600] for i in range(24)]
 cfg=dict(enabled=1,strict=0,hour=8,six=18,day=35,budget=40,week=150,
     rate1=12000,rate2=4000,rate3=2000,group=4000,emergency=2000,cooldown=10,plan_down=500,plan_up=100)
 st=dict(now=now,version=C.VERSION+' 测试',mirrors=list(M.LOOKUP.values()),ts_text='本地测试',origin=now-86400,online=True,cfg=cfg,
     hardware=dict(upload=90000,download=450000,wan=1000,lan=[['eth1',2500]]),system=dict(free=11000000000),
     cpu=10,up=.9,down=2,rateGraph=[[now-5,1,1],[now,.9,2]],amount=[9e8,3e9,12e9,60e9],coverage=[60,360,1440,10080],
     stage=0,warning=False,plan={},target='',targetName='',until=0,restoreBelow=0,problem='',deviceError='',graph=hrs,devices=devices,months=['2026-12-01','2026-11-01'],daily=[['2026-12-15',10**9,20**8,86000]],events=[dict(ts=now,kind='启动',detail='测试服务')],testing=None,calibrating=False,last=[
        dict(kind='small',state='ok',started=now-10,server='沈阳航空航天大学下载',down_name='沈阳航空航天大学',down_id='sau',mirror='auto',direction='down',down=123.456,down_bytes=7*M.MIB,down_total_bytes=8*M.MIB,mirror_failures=[dict(name='腾讯云',id='tencent',bytes=M.MIB,reason='连接或下载超时')],idle=dict(mean=21.3,jitter=2.5)),
        dict(kind='small',state='partial',started=now-120,server='下载未完成 · 昆山杜克上传',up=1.41,detail='下载未完成',mirror='pku',direction='both',up_bytes=845120),
        dict(kind='small',state='ok',started=now-360,server='昆山杜克上传',up_name='昆山杜克大学',up=6.72,direction='up',up_bytes=845120),
        dict(kind='small',state='ok',started=now-650,server='旧版下载 · 昆山杜克上传',down=62.5,up=1.20),
        dict(kind='probe',state='ok',started=now-950,probes=[dict(target='国内 IPv4',size=56,sent=4,received=4,mean=18.32)]),
        dict(kind='small',state='ok',started=now-1010,server='腾讯云下载',down_name='腾讯云',down_id='tencent',direction='down',down=95.41,down_bytes=7*M.MIB,mirror='tencent'),
        dict(kind='small',state='ok',started=now-1110,server='腾讯云下载',down_name='腾讯云',down_id='tencent',direction='down',down=135.42,down_bytes=8*M.MIB,mirror='tencent')
     ],helper={},watchdog=True)
 testdays=[]
 for i in range(45):
  date=str(dt.date(2026,11,1)+dt.timedelta(days=i))
  sent=10**9*(101 if i==17 else 9 if i%3==2 else 1)
  testdays.append(dict(day=date,hours=[sent]+[0]*23,parts=[sent,0,0,0,0,0,0]))
 st.update(uploads=list(Ep.UPLOADS.values()),node_times={'up':{'at':now-30,'rows':{k:14.2+i*33 for i,k in enumerate(Ep.UPLOADS)}},'down':{'at':now-30,'rows':{k:18.4+i*2.5 for i,k in enumerate(M.LOOKUP)}}},computers=[],helper=dict(updated=now-60,count=len(testdays)),last_upload=st['last'][2],sample_ok=True,trial=None,
    rateGraph=[[now-i*5,round((9+5*__import__('math').sin(i/6)+i%4)*.1,3),4] for i in range(119,-1,-1)],
    diagnostic={},baselines=[],timezone=800,device_time=now-1,device_span=300,
    diagnosis=dict(title='单站短测 · 等待复核',detail='当前没有额外限速，需在空闲时复测。',state='warn'),
    sqm=dict(algorithm='CAKE',device='pppoe-wan',upload=90000,download=450000))
 st['last'].extend([dict(kind='small',direction='up',up=val,up_name='昆山杜克大学',profile='normal',state='ok',started=now-1260-i*3780,up_bytes=512*1024) for i,val in enumerate([3.2,8.9,5.6,4.5,7.4,10,6.8,5,5.6,16,2.8,8.4])])
 rows=[dict(id=30852,name='昆山杜克大学',region='中国大陆 · 昆山',local=True),dict(id=45678,name='示范网络',region='日本 · 东京',local=False),dict(id=54321,name='Example speed network with a rather long title',region='韩国 · 首尔',local=False)]
 st['directory']=dict(installed=True,loading='',wan=dict(rows=rows,at=now-12,count=len(rows)),system=dict(rows=rows,at=now-15,count=len(rows)))
 st['last']+=[
     dict(kind='small',state='ok',started=now-290,direction='up',profile='normal',upload='cmhk',up_name='中国移动香港',up=4.586),
     dict(kind='full',state='failed',started=now-470,ended=now-440,source='wan',node=30852,detail='Ookla 配置读取超时，请切换路径或刷新目录'),
     dict(kind='full',state='ok',started=now-500,ended=now-482,source='system',node=30852,actual_node=30852,server='示范网络',idle=dict(mean=28.76,jitter=.24),down=429.8,up=75.6,trace=dict(down=[320,400,415,421,420,428,429],up=[30,66,78,72,74,73,76]))]
 return st,dict(days=testdays)


