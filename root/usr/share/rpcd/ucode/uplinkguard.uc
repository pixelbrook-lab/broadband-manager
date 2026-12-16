'use strict';
import { readfile, popen } from 'fs';
function request(method, body) {
    if (length(body || '') > 4500)
        return { ok: false, error: '设置内容过长' };
    let encoded = b64enc(sprintf('%J', { method: method, body: body || '{}' }));
    if (!match(encoded, /^[a-zA-Z0-9+=\/]+$/))
        return { ok: false, error: '输入格式错误' };
    let pipe = popen('/usr/libexec/uplinkguard rpc ' + encoded, 'r');
    if (!pipe) return { ok: false, error: '服务暂不可用' };
    let text = pipe.read('all');
    pipe.close();
    try { return json(text); } catch(e) { return {ok:false, error:'服务没有返回结果'}; }
}
const methods = {
    meter: { call: function() {
        let body = readfile('/tmp/uplinkguard/meter.json');
        if (!body) return {ok:true,data:null};
        try { return {ok:true,data:json(body)}; } catch(e) {return {ok:false,error:'进度暂未就绪'};}
    } },
    status: { call: function() {
        let body = readfile('/tmp/uplinkguard/status.json');
        if (!body) return {ok:false,error:'采集器正在启动或已停止'};
        try { return {ok:true,data:json(body)}; } catch(e) {return {ok:false,error:'暂时无法读取数据'};}
    } },
    history: { args:{body:''}, call: function(req){ return request('history',req.args.body); } },
    control: { args:{action:'',body:''}, call: function(req) {
        let name=req.args.action;
        if (index(['config','pass','release','device','test','cancel','pair','unpair-pending','forget','baseline','sqm-start','sqm-confirm','sqm-cancel','directory'], name) < 0)
            return {ok:false,error:'操作无效'};
        return request(name,req.args.body);
    } }
};
return {'luci.uplinkguard':methods};
