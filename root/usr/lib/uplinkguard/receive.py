"""Thin LAN-only CGI. No user-supplied method or shell command reaches rpcd."""
import os,sys,json,ipaddress
from pcsync import lan_info,source_allowed
from service import send

def gateway(env,source,relay,interfaces):
    if env.get('REQUEST_METHOD')!='POST' or env.get('HTTPS')!='on' or env.get('QUERY_STRING') or env.get('HTTP_ORIGIN'):
        return '403 Forbidden',{}
    if env.get('CONTENT_TYPE','').split(';')[0].strip().lower()!='application/json':
        return '415 Unsupported Media Type',{}
    try:
        n=int(env.get('CONTENT_LENGTH','0'))
        if not 0<n<=64000:return '413 Content Too Large',{}
        ip=ipaddress.ip_address(env.get('REMOTE_ADDR',''))
        peer=str(getattr(ip,'ipv4_mapped',None) or ip)
        if not source_allowed(peer,interfaces()):return '403 Forbidden',{}
        raw=source.read(n)
        if len(raw)!=n:raise ValueError()
        x=json.loads(raw)
        if type(x)!=dict or x.get('op') not in ('pair','status','push','leave'):raise ValueError()
        y=relay('receive',x)
        if y.get('ok') and y.get('data',{}).get('ok') is True:return '200 OK',y['data']
        if y.get('error')=='busy':return '429 Too Many Requests',{}
        return '403 Forbidden',{}
    except (ValueError,TypeError,KeyError,RecursionError,OverflowError):return '400 Bad Request',{}
    except Exception:return '503 Service Unavailable',{}

if __name__=='__main__':
    status,info=gateway(os.environ,sys.stdin.buffer,send,lan_info)
    print('Status: '+status+'\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\r\n'+json.dumps(info or {'ok':False},separators=(',',':')))

