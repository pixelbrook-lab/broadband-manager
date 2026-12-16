"""Per-test progress from curl's own stream, never from unrelated household traffic."""
import collections,os,re,subprocess,threading,tempfile,time

def curl_number(s):
    # curl's human progress text uses base 1024. Final figures always use validated byte counts.
    m=re.fullmatch(rb'(\d+(?:\.\d+)?)([kKmMgGtT]?)',s)
    if not m:return None
    return int(float(m[1])*1024**(b' kmgt'.find(m[2].lower()) if m[2] else 0))

def transferred(block,side):
    for row in reversed(re.split(b'[\r\n]+',block)):
        cols=row.split()
        if len(cols)>=8 and cols[0].isdigit() and cols[2].isdigit() and cols[4].isdigit():
            n=curl_number(cols[5 if side=='up' else 3])
            if n is not None:return n
    return 0

class Meter:
    def __init__(self):
        self.lock=threading.RLock()
        self.traces={'down':collections.deque(maxlen=36),'up':collections.deque(maxlen=36)}
        self.values={};self.phase('准备')
    def phase(self,text):
        with self.lock:
            self.label=text
            self.values.pop('fraction',None)
            self.side='down' if text.startswith('下载') else 'up' if text.startswith(('上传','对比上传')) else 'probe'
            self.streams={};self.begin=time.monotonic();self.latest=0;self.current=None
    def metrics(self,values):
        with self.lock:
            for k in ('idle','down','up','down_bytes','up_bytes','loss','warmup_bytes','server','down_name','up_name','samples','node_times','actual_node','dns_ok','dns_ms','probes'):
                if k in values:self.values[k]=values[k]
            for side in ('up','down'):
                if side in values and values[side] is not None:
                    self.traces[side].append(round(values[side],3));self.current=values[side]
    def progress(self,side,rate,nbytes,percent):
        with self.lock:
            if side not in self.traces:return
            self.current=round(rate,3)
            self.traces[side].append(self.current)
            if nbytes is not None:self.values[side+'_bytes']=int(nbytes)
            self.values['fraction']=min(1,percent) if percent is not None else None
    def result(self):
        with self.lock:return {k:list(v) for k,v in self.traces.items() if v}
    def sample(self):
        with self.lock:
            if not self.streams:return
            for ident,a in self.streams.items():
                f,path,limit,seen=a
                if f is None:continue
                try:
                    if path:
                        got=os.stat(path).st_size
                    else:
                        n=os.fstat(f.fileno()).st_size
                        got=transferred(os.pread(f.fileno(),768,max(0,n-768)),self.side) if n else 0
                    a[3]=min(limit,max(seen,got))
                except (OSError,ValueError):pass
            elapsed=max(.001,time.monotonic()-self.begin)
            total=sum(v[3] for v in self.streams.values())
            if total and self.side in self.traces and (time.monotonic()-self.latest>=.15 or not self.latest):
                self.latest=time.monotonic()
                self.current=round(total*8e-6/elapsed,3)
                self.traces[self.side].append(self.current)
    def public(self,active):
        with self.lock:
            self.sample()
            return dict(self.values,phase=active['phase'],started=active['started'],kind=active['kind'],
                    at=int(time.time()),trace=self.result(),side=self.side,rate=self.current,
                    transferred=sum(v[3] for v in self.streams.values()),
                    expected=sum(v[2] for v in self.streams.values()))
    def transfer(self,job,args,timeout,data):
        job.cancelled()
        path=args[args.index('-o')+1] if '-o' in args else None
        expected=len(data) if data is not None else int(args[args.index('--max-filesize')+1])
        cmd=[q for q in args if q!='-sS'];cmd[2:2]=['--show-error','--progress-meter']
        with tempfile.TemporaryFile(dir='/tmp') as progress:
            with job.lock:
                job.cancelled()
                proc=subprocess.Popen(cmd,stdin=subprocess.PIPE if data is not None else subprocess.DEVNULL,
                    stdout=subprocess.PIPE,stderr=progress,start_new_session=True,
                    env=dict(os.environ,LC_ALL='C',NO_PROXY='*',no_proxy='*'))
                job.procs.add(proc)
            with self.lock:
                if not self.streams:self.begin=time.monotonic()
                self.streams[proc.pid]=[progress,path,expected,0]
            try:
                try:out,_=proc.communicate(input=data,timeout=timeout)
                except subprocess.TimeoutExpired:
                    proc.kill();proc.communicate();raise ValueError('测试超时')
                job.cancelled()
                self.sample()
                return proc.returncode,out,b''
            finally:
                with self.lock:
                    if proc.pid in self.streams:self.streams[proc.pid][0]=None
                with job.lock:job.procs.discard(proc)
