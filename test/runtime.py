import os,tempfile,pathlib,sys,subprocess,threading,time,json,copy,base64,sqlite3,shutil
import core as C
import service as G
import speed as T
import shaper as S
def mock_setup():
    base=pathlib.Path(tempfile.mkdtemp(dir=pathlib.Path(__file__).parent,prefix='smoke'))
    for m in (G,C,S):
        m.RUN=base/'run';m.DATA=base/'data'
    S.LEASE=S.RUN/'qdisc.json';S.LOCK=S.RUN/'filter.lock'
    G.SOCK=G.RUN/'control.sock'
    C.config=lambda:dict(C.DEFAULTS,enabled=0)
    C.save_config=lambda c:C.parse_config(c)
    G.bootstrap()
    def guard(plan):
        if plan:raise AssertionError('nonempty plan in shadow run')
        return False
    S.apply=guard
    return base
def main():
    b=mock_setup()
    daemon=G.Daemon();daemon.tick()
    def rpc(method,**args):return daemon.action(method,args)
    snap=C.load(G.RUN/'status.json')
    assert len(snap['mirrors'])==len(T.M.LOOKUP)>=20
    for query in [dict(kind='small',mirror='x'),dict(kind='small',direction='all'),dict(kind='full',mirror='sau'),dict(kind='probe',direction='up'),dict(kind='small',direction='down',mirror='sau',confirm=False)]:
        try:rpc('test',**dict({'confirm':True},**query))
        except ValueError:pass
        else:raise AssertionError('invalid test accepted')
    assert not daemon.running.current
    assert snap['online'] and len(snap['devices'])>0 and not snap['plan']
    print('shadow dashboard size', (G.RUN/'status.json').stat().st_size,'coverage',snap['coverage'],'rate',snap['hardware'],flush=True)
    for what in ('days','hours','pc','events','tests','month'):
        z=rpc('history',tab=what,date=C.day(time.time()),period=snap['months'][0]);print(what,len(z))
    device=next(h for h in snap['devices'] if C.valid_mac(h['mac']))
    for span in (600,3600,21600,86400,259200,604800):
        group=rpc('history',tab='window',span=span)
        assert group['end']-group['begin']==span and isinstance(group['rows'],list)
    assert isinstance(rpc('history',tab='deviceDaily',mac=device['mac'],days=365),list)
    assert rpc('pass',mac=device['mac'],minutes=15)
    assert rpc('device',mac=device['mac'],name='设备',daily=12,exempt=1,cap=2000)
    assert rpc('config',hour=9)
    assert rpc('release')
    assert rpc('pc',days=[dict(day='2026-12-15',parts=[1,2,3,4,5,6,7])])==1
    assert rpc('history',tab='pc')['days'][0]['gb']==28
    old=C.net_bytes()
    assert rpc('test',kind='probe')
    while daemon.running.current:
        time.sleep(.2);daemon.finish()
    print('probe',daemon.previous[0]['state'],len(daemon.previous[0].get('probes',[])))
    daemon.tick();daemon.close()
    daemon=G.Daemon();daemon.tick()
    assert daemon.db.read('passes') and daemon.db.read('prefs')
    assert daemon.previous and len(daemon.db.history(time.time()))>0
    print('restart ok',daemon.db.totals(time.time()),flush=True)
    quitready=threading.Event()
    def check():
        for _ in range(30):
            if G.SOCK.exists():break
            time.sleep(.1)
        assert G.send('history',dict(tab='events'))['ok']
        assert not G.send('invalid',{})['ok']
        assert not G.send('config',{'hour':6000})['ok']
        quitready.set();G.stopping=True
    t=threading.Thread(target=check,daemon=True);t.start()
    daemon.serve();t.join(timeout=5)
    assert quitready.is_set()
    daemon.close();print('socket ok, closed gracefully')
if __name__=='__main__':main()

