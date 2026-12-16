"""Verify the rpcd HTTP endpoint locally using a temporary read-only session, not an administrator cookie."""
import subprocess,json,ssl,http.client
def call(method,data):
    r=subprocess.check_output(['ubus','call','session',method,json.dumps(data,separators=(',',':'))],timeout=5)
    return json.loads(r or b'{}')
def http_rpc(sess,method,args):
    c=http.client.HTTPSConnection('127.0.0.1',timeout=8,context=ssl._create_unverified_context())
    try:
        c.request('POST','/ubus/',json.dumps(dict(jsonrpc='2.0',id=1,method='call',params=[sess,'luci.uplinkguard',method,args])),{'Content-Type':'application/json'})
        r=c.getresponse();body=r.read()
        assert r.status==200,r.status
        return json.loads(body)
    finally:c.close()
def reject(reply):
    return reply.get('error') is not None or reply.get('result',[0])[0]!=0
null='0'*32
assert reject(http_rpc(null,'status',{}))
assert reject(http_rpc(null,'control',{'action':'invalid','body':'{}'}))
print('Unauthenticated status and control denied')
sess=call('create',{'timeout':35})['ubus_rpc_session']
try:
    grants=json.load(open('/usr/share/rpcd/acl.d/luci-app-uplinkguard.json'))['luci-app-uplinkguard']['read']['ubus']
    call('grant',dict(ubus_rpc_session=sess,scope='ubus',objects=[[o,f] for o in grants for f in grants[o]]))
    s=http_rpc(sess,'status',{})['result'][1]
    assert s['ok'] and s['data']['version']
    h=http_rpc(sess,'history',dict(body=json.dumps(dict(tab='pc'))))['result'][1]
    assert h['ok']
    assert reject(http_rpc(sess,'control',dict(action='invalid',body='{}')))
    print('Read-only status via HTTP',s['data']['version'],'history',len(h['data']['days']),'control access denied')
finally:call('destroy',{'ubus_rpc_session':sess})
assert reject(http_rpc(sess,'status',{}))
print('Test session destroyed')


