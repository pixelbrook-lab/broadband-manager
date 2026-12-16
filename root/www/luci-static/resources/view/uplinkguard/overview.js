'use strict';
'require view';
'require rpc';
'require poll';

const UGstatus=rpc.declare({object:'luci.uplinkguard',method:'status',params:[],nobatch:true,reject:true});
const UGmeter=rpc.declare({object:'luci.uplinkguard',method:'meter',params:[],nobatch:true,reject:true});
const UGhistory=rpc.declare({object:'luci.uplinkguard',method:'history',params:['body'],reject:true});
const UGcontrol=rpc.declare({object:'luci.uplinkguard',method:'control',params:['action','body'],reject:true});
const UGcss="\n*{box-sizing:border-box}.ugshell{margin:0;font:15px/1.58 \"Segoe UI\",\"Microsoft YaHei UI\",\"PingFang SC\",sans-serif;color:#182e42;background:#f2f5f8;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}button,select,input{font:inherit;color:inherit}button{cursor:pointer;background:none;border:0}button,select{transition:background .16s,color .16s,transform .16s}button:active{transform:scale(.985)}:focus-visible{outline:3px solid #008672;outline-offset:3px}[hidden]{display:none!important}h1,h2,h3,p,figure{margin:0}h1{font-size:24px;line-height:1.25;letter-spacing:.01em}h2{font-size:18px;line-height:1.45}h3{font-size:16px;line-height:1.5}small,.small{font-size:13px;color:#526879}b,strong{font-weight:650}.ico{display:inline-block;vertical-align:-.2em;width:1.3em;height:1.3em;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;fill:none;flex:none}.wrap{width:min(1152px,93%);margin:auto}\nheader{background:#fff;border-bottom:1px solid #dbe3ea}header .wrap{display:flex;justify-content:space-between;align-items:center;gap:30px;min-height:84px}.brand,nav,.row,.cluster,.meterArea,.tabBtn,.action,.listname,.links,.statusLed,.legend,.srow{display:flex;align-items:center;gap:10px}.brand{gap:13px}.logo{width:43px;height:46px;display:grid;place-items:center;color:white;border-radius:13px;background:#067969}.logo svg{height:29px;width:29px}.brand small{font-size:12px;letter-spacing:.035em}.brand div{display:grid;gap:2px}nav{align-self:stretch;gap:20px}.tabBtn{font-size:15px;gap:7px;position:relative;align-self:stretch;color:#50697d;font-weight:600;padding:0 7px;white-space:nowrap}.tabBtn[aria-current=\"page\"],.tabBtn:hover{color:#007768}.tabBtn[aria-current=\"page\"]:after{position:absolute;content:\"\";border-radius:3px 3px 0 0;background:currentColor;bottom:0;left:0;right:0;height:3px}\n.chip{display:inline-flex;align-items:center;gap:6px;background:#e6f3f0;color:#006c60;padding:6px 11px;border-radius:7px;white-space:nowrap;font-size:13px;font-weight:550}.offline{background:#edf2f6;color:#415b70}.chip.amber{color:#935115;background:#fff1dc}main{padding:24px 0 10px}.row{justify-content:space-between;flex-wrap:wrap}.eyebrow{font-size:12px;color:#4b6777;font-weight:550;letter-spacing:.02em}.barhead{min-height:42px;margin-bottom:17px}.barhead h2{font-size:21px}.seg{display:inline-flex;gap:3px;padding:4px;border-radius:10px;background:#e3eaf0}.seg button{border-radius:7px;padding:6px 13px;color:#455f75;font-weight:550;font-size:13px;white-space:nowrap}.seg button[aria-pressed=true]{background:white;color:#0a494b;box-shadow:0 1px 4px #1329401c}.seg button:hover{color:#007360}.action{display:inline-flex;justify-content:center;padding:10px 17px;font-size:14px;border-radius:9px;background:#007667;color:#fff;font-weight:600;box-shadow:0 2px 4px #1833490e;gap:8px}.action:hover{background:#005f55}.action.secondary{background:white;color:#335065;border:1px solid #d3dfe6}.action.secondary:hover{background:#f2f7f8}.textbtn{padding:5px 0;color:#007264;font-size:14px;font-weight:550}.textbtn:hover{text-decoration:underline;text-underline-offset:4px}\n.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.66fr);gap:18px}.two.bottom{grid-template-columns:minmax(0,1.14fr) minmax(0,1fr);margin-top:18px}.two.reverse{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}.two.equal{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.box{min-width:0;background:#fff;border:1px solid #dfe7ed;border-radius:15px;padding:22px 24px;box-shadow:0 3px 10px #20324205}.dark{background:#11343d;color:#fff;border-color:#173943;position:relative;overflow:hidden}.dark small{color:#bfdad8}.dark h2{font-size:16px}.dark .chip{color:#a6f5dc;background:#20534f;font-weight:600}.dark .chip.amber{color:#ffddab;background:#6b492a}.meterArea{margin:21px 0 16px;gap:21px;justify-content:space-between}.ring{width:min(50%,184px);position:relative;aspect-ratio:1;flex:none}.ring svg{width:100%;height:100%;display:block;transform:rotate(-90deg)}.ring .inside{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}.inside b{font-size:clamp(28px,2.7vw,38px);line-height:1.19;letter-spacing:-.04em}.inside small{font-size:13px}.pct{font-size:13px;color:#80dbc5}.stats{display:grid;gap:20px;min-width:115px;flex:1}.stats div{display:grid;gap:1px}.stats b{font-size:21px}.stats em{font-size:13px;font-style:normal;font-weight:450;color:#bfdad8}.meterNote{border-top:1px solid #34555d;font-size:14px;line-height:1.7;padding-top:13px;color:#d1e6e7}.legend{font-size:13px;color:#536e80;flex-wrap:wrap;gap:16px}.legend i{display:inline-block;width:9px;height:9px;border-radius:3px;background:var(--color,#087f70);margin-right:6px}.chart{position:relative;touch-action:pan-y;cursor:crosshair;min-width:0;width:100%;height:187px;margin:11px 0 1px}.chart svg{width:100%;height:100%;display:block}.chart svg text{font-size:11.5px;fill:#607686;font-family:inherit}.chart .pt{pointer-events:none}.caption{padding-top:11px;border-top:1px solid #e5ebf0;display:flex;align-items:center;gap:8px 18px;font-size:14px;flex-wrap:wrap}.caption b{font-weight:650}.teal{color:#007462}.blue{color:#365fb7}.time{font-size:13px;color:#657987}.line{height:1px;background:#e0e8ed;margin:16px 0}.subhead{font-size:13px;color:#587080;margin:3px 0 0}.rank{display:grid;gap:15px;margin:18px 0 5px}.rankRow{display:grid;grid-template-columns:119px 1fr 95px;align-items:center;gap:10px;font-size:14px}.listname{gap:9px}.listname .ico{color:#61798a}.rankRow b{text-align:right}.track{height:8px;background:#eaf0f3;border-radius:6px;overflow:hidden}.track i{display:block;min-width:2px;height:100%;background:var(--color,#087a6b);border-radius:4px}.kpis{display:grid;grid-template-columns:1fr 1fr;gap:14px 24px;margin:18px 0}.kpis>div{display:grid;gap:1px}.kpis b{font-size:19px;line-height:1.45}.tip{padding:11px 14px;border-radius:8px;background:#eef7f5;color:#225e58;line-height:1.65;font-size:14px;margin-top:15px}.tip.caution{color:#815019;background:#fdf5e9}.tip .ico{margin-right:4px}.spaced{margin-top:18px}footer{color:#576f80;font-size:13px;padding:16px 0 28px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:15px}.cards button{position:relative;min-width:0;display:flex;align-items:flex-start;flex-direction:column;gap:8px;text-align:left;padding:18px;background:#fff;border:1px solid #d5e0e8;border-radius:12px}.cards button[aria-pressed=true]{border-color:#0b8271;box-shadow:inset 0 0 0 1px #0b8271;background:#f6fcfa}.cards button:hover{background:#f8fafb}.cards .ico{color:#007968;font-size:21px}.cards b{font-size:18px}.cards small{line-height:1.65}.cards button[aria-pressed=true]:after{content:\"✓\";position:absolute;right:17px;top:16px;width:21px;height:21px;line-height:20px;text-align:center;background:#007767;color:#fff;border-radius:100%;font-size:14px}\n.tiny{font-size:12px}.plain{margin-top:13px;color:#3e586d;font-size:14px;line-height:1.8}.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.metric{display:grid;gap:3px}.metric b{font-size:25px;font-weight:650;line-height:1.35}.rule{display:grid;grid-template-columns:1.4fr 1fr 1fr;align-items:center;padding:13px 3px;gap:12px;border-bottom:1px solid #e4ebef;font-size:14px}.rule.head{font-size:13px;color:#4e6678}.rule:last-child{border:0}.rule b{font-weight:600}.rule strong{font-weight:650;color:#006c5b}.srow{justify-content:space-between;flex-wrap:wrap;gap:14px;margin-top:18px}.range{accent-color:#007768;width:100%;margin:13px 0 0;cursor:pointer}.lab{font-size:14px;color:#355169;display:block}.lab output{float:right;font-weight:650;color:#006656}.gauge{margin-top:6px;padding:7px 0 3px}.gauge svg{display:block;width:100%;height:144px}.gauge text{font-size:13px;fill:#526a7b}.gauge .big{font-size:27px;fill:#17304a;font-weight:650}.testresult{margin:20px 0 0}.dash{background:#f3f7f9;padding:16px;border-radius:10px}.probe{margin-top:22px;display:grid;gap:9px}.probe>div{display:grid;grid-template-columns:22px 1fr;gap:7px;align-items:start;font-size:14px}.probe b{font-size:13px;color:#066a5c;line-height:22px;text-align:center;background:#dbf0eb;border-radius:30px}.budget{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:15px}.budget>div{padding:12px;background:#f0f5f7;border-radius:9px;display:grid;gap:1px}.budget b{font-size:20px}.budget small{font-size:13px}.offscreen{position:absolute;width:0;height:0;overflow:hidden;clip:rect(0,0,0,0)}.spaced-sm{margin-top:10px}.limit{font-weight:600}.dark .textbtn{color:#80ead5}\n@media(max-width:980px){header .wrap{gap:9px}.wrap{width:95%}.tabBtn{font-size:14px;padding:0 4px}nav{gap:8px}h1{font-size:21px}.box{padding:18px 17px}.two,.two.bottom,.two.reverse{gap:12px}.two{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}.gauge svg{height:126px}.meterArea{gap:13px}.rankRow{grid-template-columns:108px 1fr 86px;font-size:13px}.cards button{padding:15px}.stats{min-width:93px}.stats b{font-size:18px}.stats em{font-size:12px}.budget{grid-template-columns:1fr 1fr}.chart{height:184px}}\n@media(max-width:820px){header .wrap{flex-wrap:wrap;min-height:unset;padding-top:15px}.brand{order:1}.offline{order:2}nav{order:3;width:100%;justify-content:space-between}.tabBtn{padding:12px 10px}.two,.two.bottom,.two.reverse,.two.equal{grid-template-columns:1fr}.two.bottom{margin-top:12px}.meterArea{max-width:510px;margin:16px 0;gap:28px;justify-content:flex-start}.ring{width:146px}.stats{display:flex;flex-wrap:wrap;justify-content:space-around;gap:12px}.meterNote{padding-top:9px}.inside b{font-size:30px}.rankRow{grid-template-columns:120px 1fr 93px}.spaced{margin-top:12px}.barhead{gap:11px;margin-bottom:12px}.chart{height:187px}.gauge svg{height:155px}.wrap{width:93%}main{padding-top:17px}}\n@media(max-width:590px){.wrap{width:92%}.brand{gap:8px}.brand small{font-size:11px}.logo{width:36px;height:38px;border-radius:10px}.logo svg{width:26px;height:26px}.tabBtn{font-size:14px;padding:10px 3px;gap:5px}nav{gap:0}.tabBtn .ico{display:none}h1{font-size:20px}.barhead h2{font-size:19px}.chip{font-size:12px;padding:5px 9px}.box{padding:16px;border-radius:13px}header .wrap{gap:6px}.barhead .seg{width:100%}.seg button{padding:6px 9px;flex:1}h2{font-size:17px}.meterArea{gap:18px;margin:12px 0}.ring{width:47%;max-width:153px}.stats{display:grid;justify-content:start;gap:11px}.meterNote{font-size:13px}.inside b{font-size:29px}.stats b{font-size:18px}.pct,small,.stats small,.inside small,.small,.subhead,.time{font-size:12px}.chart{height:174px;margin:6px 0 3px}.chart svg text{font-size:10px}.caption{gap:3px 12px;font-size:13px}.legend{gap:10px;font-size:12px}.rankRow{grid-template-columns:103px 1fr 86px;gap:7px}.kpis{gap:11px 15px;margin:14px 0}.kpis b{font-size:17px}.srow{gap:9px}.cards{grid-template-columns:1fr;gap:9px}.cards button{display:grid;grid-template-columns:26px 1fr;grid-template-rows:auto auto;gap:3px 9px;padding-right:40px}.cards button .ico{grid-row:1/3;font-size:18px}.cards small{grid-column:2}.cards b{font-size:16px}.rule{font-size:13px;gap:5px;grid-template-columns:1.2fr 1fr .95fr}.rule.head{font-size:12px}.grid3{grid-template-columns:1fr 1fr;gap:15px}.metric b{font-size:21px}.action{font-size:13px;padding:9px 12px}.tip{font-size:13px}.barhead .small{width:100%}.budget b{font-size:17px}.budget small{font-size:12px}footer{font-size:12px}.cluster{gap:6px;flex-wrap:wrap}.textbtn{font-size:13px}.srow .seg{width:100%}.rightflags{width:100%}}\n.totals{display:flex;gap:6px 16px;justify-content:space-between;margin-top:13px;padding:10px 14px;border-radius:9px;background:#f3f7f9;color:#496479;font-size:13px;align-items:center;flex-wrap:wrap}.totals b{color:#153a42;font-size:14px;margin-left:5px}.totals small{font-size:12px}@media(max-width:1024px){.totals{gap:3px 9px;padding:9px}.totals b{font-size:13px}}@media(max-width:590px){.totals{display:grid;grid-template-columns:1fr 1fr;gap:7px}.totals span{font-size:12px}.totals b{font-size:14px;display:block;margin:0}.totals small{grid-column:1/-1}}\n\n:host{display:block;min-width:0;width:100%;color-scheme:light;isolation:isolate}.ugshell{border-radius:15px;overflow:clip;box-shadow:0 2px 14px #10212a09}.ugshell .wrap{width:95%;max-width:1210px}\nselect,input[type=\"number\"],input[type=\"text\"]{min-height:35px;margin:0;padding:6px 10px;border-radius:8px;border:1px solid #c9d7df;background:#fff;font-size:14px;min-width:0;max-width:100%}\ninput[type=\"checkbox\"]{accent-color:#007767;width:18px;height:18px;margin:0}\ninput[type=\"number\"]{max-width:105px}label.lab:not(:has(input[type=\"range\"])){display:flex;align-items:center;gap:8px;flex-wrap:wrap}\nbutton:disabled{opacity:.48;cursor:wait}.checkline{display:flex;gap:9px;align-items:center;margin:12px 0;font-weight:500}.numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:17px;margin:18px 0}.numbers label{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}\n.ugshell .rankRow{grid-template-columns:minmax(95px,135px) 1fr 92px}.rankRow .listname{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:block}.rankRow .ico{margin-right:6px}\n#why,#restore,.small,.item,.lab,.tip{overflow-wrap:anywhere}.meterDetail{font-size:12px;color:#b9d6d6;margin-top:4px}\n.item,.logline{display:grid;grid-template-columns:1.4fr 1fr 1fr minmax(80px,.75fr);align-items:center;gap:12px;padding:13px 3px;border-bottom:1px solid #e2eaef}\n.item>div{display:grid;min-width:0}.item>button{justify-self:end}.item:last-child,.logline:last-child{border:0}.logline{grid-template-columns:148px 78px 1fr;font-size:14px}.notice{color:#914915}.muted{color:#607588}.liveValue{font-size:18px;letter-spacing:-.02em;font-weight:650}\ndialog{background:white;color:#142e40;max-width:min(94vw,530px);width:100%;border:1px solid #cedbdc;box-shadow:0 22px 65px #121d3136;padding:23px;border-radius:16px;margin:auto;max-height:90dvh;overflow:auto}dialog::backdrop{background:#10273667}\ndialog .lab{margin:15px 0;justify-content:space-between}#body{margin-top:13px;font-size:15px}.action.danger{background:#944222}.subhead{overflow-wrap:anywhere}.item details{grid-column:1/-1}.item strong{color:#0c675b}summary{cursor:pointer;color:#046b62;padding:6px 0}.tip.error{background:#fff0e7;color:#813b1a}#alert,#toast{margin:0 0 13px}.inset{padding:11px 14px;background:#f2f6f8;border-radius:10px}.probe .status{font-weight:600;color:#036b60}.stack{display:grid;gap:10px}.chart svg{min-width:0}.chart [data-hit]{cursor:pointer}.appbox{display:grid;gap:9px}.chip.gray{background:#ebeff3;color:#41586e}.badge{background:#e7f4ef;border-radius:6px;padding:3px 7px;color:#096b59;white-space:nowrap}.pillbar{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.dash details{margin:5px 0}\ntd,th{padding:8px 5px;text-align:right;font-size:13px;border-bottom:1px solid #d9e3ea}td:first-child,th:first-child{text-align:left}table{border-collapse:collapse;width:100%}td{font-weight:450}th{font-weight:650;color:#405e72}\n.ugshell .chart{min-width:0}.ugshell footer{line-height:1.6}.ugshell .caption,.ugshell .rankRow{overflow-wrap:anywhere}.chart svg text{font-size:11.5px}.scrollbox{overflow:auto;max-height:460px}.spinner{height:5px;background:#e8efef;position:relative;overflow:hidden;border-radius:6px;margin:13px 0}.spinner:after{content:\"\";position:absolute;inset:0;width:33%;background:#00786b;animation:ugspin 2s ease-in-out infinite alternate}@keyframes ugspin{from{transform:translateX(0)}to{transform:translateX(200%)}}@media(prefers-reduced-motion:reduce){.spinner:after{animation:none}}\n.ugshell section:not([hidden]){display:block}.ugshell nav i{display:flex}.ugshell header .wrap{gap:12px} .ugshell .statusLed i{display:flex}.rule{min-height:47px}.ugshell header .chip{max-width:220px}\n@media(max-width:1240px){.ugshell nav{gap:7px}.ugshell .wrap{width:96%}.ugshell .tabBtn{padding:0 5px}.ugshell .meterArea{gap:12px}.ugshell .box{padding:17px}.stats{min-width:94px}.ugshell .rankRow{grid-template-columns:minmax(81px,103px) 1fr 89px}}\n@media(max-width:1050px){.ugshell header .wrap{min-height:unset;flex-wrap:wrap;padding-top:14px}.ugshell nav{order:3;width:100%;justify-content:space-between;gap:5px}.ugshell .tabBtn{padding:11px 5px}.ugshell .two,.ugshell .two.bottom,.ugshell .two.equal{grid-template-columns:minmax(0,1fr)}.ugshell .meterArea{max-width:450px;justify-content:space-around;gap:28px}.ugshell .ring{max-width:153px}.ugshell .stats{display:flex;justify-content:space-around;gap:15px;flex-wrap:wrap}}\n@media(max-width:720px){.ugshell .wrap{width:94%}.ugshell .box{padding:14px}.item{grid-template-columns:minmax(78px,1fr) minmax(65px,1fr);gap:10px}.item>button{justify-self:start}.logline{grid-template-columns:1fr 1fr;gap:5px}.logline>span:last-child{grid-column:1/-1}.ugshell .stats{display:grid;gap:9px}.ugshell .meterArea{gap:12px}.chart svg text{font-size:10px}.ugshell .rankRow{grid-template-columns:minmax(64px,95px) 1fr 78px;font-size:12px}.ugshell h2{font-size:16px}.ugshell .tabBtn{padding:9px 0}.ugshell .brand small{font-size:10px}.ugshell .stats b{font-size:17px}.ugshell .meterArea{margin:14px 0}.ugshell .seg{max-width:100%;gap:2px;flex-wrap:wrap}.ugshell .seg button{font-size:12px;padding:7px}.ugshell .cards button{padding:12px 35px 12px 12px}.ugshell .inside b{font-size:25px}.ugshell .ring{min-width:116px}.ugshell .brand{gap:7px}.ugshell .meterNote{font-size:13px}.ugshell .kpis b{font-size:16px}.ugshell header .chip{font-size:11px}.ugshell .totals{gap:4px 7px}.ugshell .barhead h2{font-size:18px}.ugshell .offline i{display:none}.ugshell .action{padding:9px 11px}.ugshell .kpis{gap:10px 12px}dialog{padding:16px}.ugshell .rule{font-size:12px}.ugshell main{padding-top:15px}}\n\n#smallOptions{font-size:14px;margin-top:15px}\n#testDirection{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;background:#edf2f5;width:100%}\n.ugshell #testDirection button{min-width:0;font-size:14px;padding:8px 2px;min-height:40px}\n#testDirection button[aria-pressed=\"true\"]{box-shadow:0 1px 3px #182e4214;background:#fff;color:#006457}\n#downloadOptions{margin-top:16px}#downloadOptions label,#uploadOptions span:first-child{color:#355169;font-weight:600}\n#mirror{display:block;width:100%;min-height:45px;color:#173749;font-weight:550;font-size:16px;cursor:pointer;margin:7px 0;background:#fbfdfd;border-color:#acc2ce}\n#mirror:focus-visible{outline-width:2px}#mirror:disabled{cursor:default}\n#uploadOptions{margin-top:14px}#smallBudget{color:#006b60;font-weight:550;margin-top:12px}\n#result{border-top:1px solid #e1e8ed;padding-top:16px}#result .eyebrow{margin-bottom:6px}\n.sample{margin-top:5px}#testLog details{border-bottom:1px solid #e3ebef}#testLog details:last-child{border:0}\n#testLog summary{font-size:14px;line-height:1.65;padding:12px 0;overflow-wrap:anywhere}\n#testLog summary span:last-child{font-weight:600;display:inline-block;margin-left:14px;color:#254056}\n#testLog details[open]{padding-bottom:12px}#testLog .dash,#result{overflow-wrap:anywhere}\n@media(max-width:590px){.ugshell #testDirection button{font-size:13px;min-height:42px}#testLog summary span:last-child{display:block;margin-left:16px}#smallBudget,#mirrorHelp{font-size:13px}#test .srow .action{min-height:44px}#testLog summary{font-size:13px}#smallOptions{margin-top:12px}}\n@media(max-width:370px){.ugshell #testDirection button{font-size:12px}#testLog .dash{padding:11px}.ugshell #test .kpis{column-gap:9px}.ugshell #test .kpis b{font-size:15px}}\n#recentSites{display:grid;gap:14px;margin:17px 0 14px}.recSite .row{gap:4px 14px}.recSite b{font-size:15px}.recSite strong{font-size:16px;color:#006c60}.recSite .track{margin:6px 0 0;height:6px}.recSite .track i{background:#118474}#run:disabled{cursor:default}\n@media(max-width:590px){.recSite b,.recSite strong{font-size:14px}#recentSites{gap:12px}}\n\n.ugshell{color-scheme:light;--paper:#f1f5f6;--bg:#fff;--ink:#172f3e;--muted:#516878;--faint:#637681;--teal:#006c60;--accent:#067a6b;--sea:#5ce1bf;--line:#dce5e8;--soft:#eaf4f1;--softText:#09695b;--warning:#95510c;--amber:#fff1dc;--stale:#e9eef1;--rad:18px;--s:20px;--pad:26px}\n.ugshell .mm button,.ugshell .mm input,.ugshell .mm select{font-family:\"Segoe UI\",\"Microsoft YaHei UI\",\"PingFang SC\",system-ui,sans-serif}\n.ugshell .mm h1,.ugshell .mm h2,.ugshell .mm h3,.ugshell .mm p,.ugshell .mm ul,.ugshell .mm figure{margin:0}\n.ugshell .mm button,.ugshell .mm select{cursor:pointer;border:0;font-size:inherit;line-height:inherit;color:inherit;background:none;padding:0;min-width:0}\n.ugshell .mm button,.ugshell .mm select,.ugshell .mm summary{touch-action:manipulation}\n.ugshell .mm button{transition:background .16s,border-color .16s,color .16s,transform .16s}\n.ugshell .mm button:active{transform:scale(.982)}\n.ugshell .mm :focus-visible{outline:3px solid #379dcb;outline-offset:3px}\n.ugshell .mm button:disabled{opacity:.6;cursor:default;transform:none}\n.ugshell .mm [hidden]{display:none!important}\n.ugshell .mm b,.ugshell .mm strong{font-weight:640}\n.ugshell .mm small,.ugshell .mm .meta,.ugshell .mm .sub{font-size:13px;color:var(--muted)}\n.ugshell .mm .num{font-family:\"Segoe UI Variable Display\",\"Segoe UI\",Arial,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.022em}\n.ugshell .mm h1{font-size:22px;font-weight:680;letter-spacing:.015em;line-height:1.25}\n.ugshell .mm h2,.ugshell .mm h3{font-size:18px;line-height:1.42;font-weight:650;letter-spacing:.01em}\n.ugshell .mm h3{font-size:16px}\n.ugshell .mm .ico{width:1.28em;height:1.28em;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.8;flex:none}\n.ugshell .mm .wrap{max-width:1180px;width:93%;margin-inline:auto}\n.ugshell .mm .head{background:var(--bg);border-bottom:1px solid var(--line)}\n.ugshell .mm .row,.ugshell .mm .brand,.ugshell .mm .headinner,.ugshell .mm nav,.ugshell .mm nav button,.ugshell .mm .link,.ugshell .mm .action,.ugshell .mm .combo,.ugshell .mm .seg,.ugshell .mm .ctrl,.ugshell .mm .sides,.ugshell .mm .case,.ugshell .mm .metric,.ugshell .mm .op,.ugshell .mm .badge,.ugshell .mm .ibox,.ugshell .mm .timeRow,.ugshell .mm .prof,.ugshell .mm .key,.ugshell .mm .stat,.ugshell .mm .note,.ugshell .mm .choice,.ugshell .mm .group,.ugshell .mm .tags{display:flex;align-items:center}\n.ugshell .mm .row,.ugshell .mm .headinner,.ugshell .mm .sides,.ugshell .mm .timeRow,.ugshell .mm .prof,.ugshell .mm .choice,.ugshell .mm .stat{justify-content:space-between;gap:12px}\n.ugshell .mm .headinner{min-height:78px}\n.ugshell .mm .brand{gap:11px;flex-shrink:0}\n.ugshell .mm .mark{width:40px;height:42px;background:var(--accent);color:white;display:grid;place-items:center;border-radius:12px}\n.ugshell .mm .mark .ico{width:27px;height:27px}\n.ugshell .mm .brand small{font-size:11px;letter-spacing:.04em}\n.ugshell .mm nav{align-self:stretch;gap:26px}\n.ugshell .mm nav button{position:relative;align-self:stretch;gap:7px;color:var(--muted);font-weight:590;padding:0 5px;min-height:46px;white-space:nowrap}\n.ugshell .mm nav button[aria-current=page],.ugshell .mm nav button:hover,.ugshell .mm .link:hover{color:var(--teal)}\n.ugshell .mm nav button[aria-current=page]:after{content:\"\";height:3px;position:absolute;bottom:0;inset-inline:0;border-radius:5px 5px 0 0;background:var(--teal)}\n.ugshell .mm .case{gap:10px}\n.ugshell .mm select{padding:9px 12px;border-radius:10px;font-size:14px;background:var(--paper);color:var(--ink);border:1px solid var(--line);min-height:44px;font-weight:550}\n.ugshell .mm option{background:var(--bg);color:var(--ink)}\n.ugshell .mm .timeRow{padding:17px 1px;flex-wrap:wrap;gap:4px 12px}\n.ugshell .mm .timeRow .sub,.ugshell .mm .timeRow small{font-size:13px}\n.ugshell .mm .key{gap:8px}\n.ugshell .mm .key .ico{color:var(--teal)}\n.ugshell .mm .timeRow b{font-weight:620;color:var(--ink)}\n.ugshell .mm .sep{color:#99aab3;margin-inline:3px}\n.ugshell .mm .top,.ugshell .mm .lower{display:grid;gap:var(--s);align-items:stretch}\n.ugshell .mm .top{grid-template-columns:minmax(0,1.75fr) minmax(340px,1fr)}\n.ugshell .mm .lower{grid-template-columns:1.15fr 1fr;margin-top:var(--s)}\n.ugshell .mm article,.ugshell .mm aside,.ugshell .mm .strip{min-width:0;border:1px solid var(--line);border-radius:var(--rad);background:var(--bg);padding:var(--pad);box-shadow:0 2px 6px #17374703}\n.ugshell .mm .hero{background:#0d343b;color:#f8fffd;border-color:#0d343b;display:flex;flex-direction:column;padding-bottom:19px}\n.ugshell .mm .hero small{color:#bfd9d9}\n.ugshell .mm .hero h2{color:#d6eeeb;font-size:16px;font-weight:550}\n.ugshell .mm .hero .key{gap:7px}\n.ugshell .mm .hero .key .ico{color:var(--sea);width:18px;height:18px}\n.ugshell .mm .hero .metric{gap:12px;align-items:baseline;flex-wrap:wrap;margin:3px 0 6px}\n.ugshell .mm .metric .score{font-size:66px;letter-spacing:-.05em;line-height:1.1;font-weight:620}\n.ugshell .mm .unit{font-size:19px;font-weight:450;color:#c1dfde}\n.ugshell .mm .alt{font-size:14px;color:#b9dcd8;margin-left:5px}\n.ugshell .mm .metric .alt{margin-inline-start:auto}\n.ugshell .mm .seg{gap:3px;padding:3px;border-radius:10px;background:var(--paper)}\n.ugshell .mm .seg button{border-radius:7px;font-size:13px;min-height:34px;color:var(--muted);font-weight:580;white-space:nowrap;padding-inline:13px}\n.ugshell .mm .seg button[aria-pressed=true]{background:var(--bg);color:var(--teal);box-shadow:0 1px 4px #092a3514}\n.ugshell .mm .hero .seg{background:#18474e}\n.ugshell .mm .hero .seg button{color:#c1dddb}\n.ugshell .mm .hero .seg button[aria-pressed=true]{color:#103f39;background:#dbf6ef;box-shadow:none}\n.ugshell .mm .hero .seg button:hover{color:white;background:#266069}\n.ugshell .mm .graph{position:relative;flex:1;min-height:150px;margin:5px 0 10px;cursor:crosshair;touch-action:pan-y}\n.ugshell .mm .graph canvas{position:absolute;inset:0;width:100%;height:100%;display:block}\n.ugshell .mm .tooltip{pointer-events:none;position:absolute;background:#f0fffc;color:#0b443e;padding:6px 10px;line-height:1.45;font-size:13px;border-radius:7px;box-shadow:0 3px 12px #0001;white-space:nowrap;font-weight:600;top:3px}\n.ugshell .mm .stat{border-top:1px solid #ffffff28;justify-content:flex-start;padding-top:15px;gap:16px 25px;flex-wrap:wrap}\n.ugshell .mm .stat>span{display:flex;align-items:center;gap:9px}\n.ugshell .mm .stat b{color:#effffa;font-size:15px;font-weight:600}\n.ugshell .mm .stat>span:last-child{margin-left:auto}\n.ugshell .mm .stat .limit{color:#b7d6d6}\n.ugshell .mm aside{display:flex;flex-direction:column;justify-content:space-between}\n.ugshell .mm .badge{gap:6px;color:var(--softText);background:var(--soft);padding:4px 9px;border-radius:7px;font-size:13px;font-weight:610;width:max-content}\n.ugshell .mm .badge.caution{background:var(--amber);color:var(--warning)}\n.ugshell .mm .badge.off{background:var(--stale);color:var(--muted)}\n.ugshell .mm .badge .ico{width:16px;height:16px}\n.ugshell .mm .measured{margin:14px 0 2px;gap:8px;align-items:baseline}\n.ugshell .mm .measured .score{font-size:43px;font-weight:660;line-height:1.25}\n.ugshell .mm .measured .unit{color:var(--muted);font-size:16px}\n.ugshell .mm .sub{line-height:1.6}\n.ugshell .mm .reason{color:var(--muted);font-size:14px;line-height:1.7;margin-top:15px;padding-block:13px 0;border-top:1px solid var(--line)}\n.ugshell .mm .reason b{color:var(--ink);font-size:15px;display:block;margin-bottom:3px}\n.ugshell .mm .action,.ugshell .mm .secondary{border-radius:10px;min-height:46px;padding:10px 17px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:630}\n.ugshell .mm .action{background:var(--accent);color:#fff;width:100%}\n.ugshell .mm .secondary{border:1px solid var(--line);background:var(--bg);color:var(--teal);white-space:nowrap}\n.ugshell .mm .action:enabled:hover{background:#005d51}\n.ugshell .mm .secondary:hover,.ugshell .mm .seg button:hover{background:var(--soft)}\n.ugshell .mm .op{gap:10px;margin-top:20px}\n.ugshell .mm .op .action{flex:1}\n.ugshell .mm .strip{margin-top:var(--s);display:grid;grid-template-columns:1.05fr 1fr 1.4fr auto;gap:0;padding:20px var(--pad);align-items:center;border-left:4px solid var(--accent)}\n.ugshell .mm .strip.warn{border-left-color:var(--warning)}\n.ugshell .mm .strip.neutral{border-left-color:var(--faint)}\n.ugshell .mm .strip .block{display:grid;gap:4px;padding:0 23px;border-left:1px solid var(--line)}\n.ugshell .mm .strip .block:first-child{padding-left:0;border:0}\n.ugshell .mm .strip .block strong{font-size:17px;line-height:1.45}\n.ugshell .mm .strip .block small{display:flex;gap:6px;align-items:center}\n.ugshell .mm .link{color:var(--teal);min-height:40px;font-size:14px;font-weight:600;gap:7px;justify-content:center}\n.ugshell .mm .link:hover{text-decoration:underline;text-underline-offset:4px}\n.ugshell .mm .link .ico{width:16px;height:16px}\n.ugshell .mm .strip .link{margin-left:15px}\n.ugshell .mm .block strong.teal{color:var(--teal)}\n.ugshell .mm .block strong.amber{color:var(--warning)}\n.ugshell .mm .lower article{display:flex;flex-direction:column}\n.ugshell .mm .lower h2{font-size:18px}\n.ugshell .mm .group{gap:8px;min-width:0}\n.ugshell .mm .rank{display:grid;grid-template-columns:minmax(125px,1.05fr) minmax(40px,1.24fr) minmax(78px,auto) 55px;gap:12px;align-items:center;min-height:46px}\n.ugshell .mm .rank .ico{color:#5d7987}\n.ugshell .mm .rank>b,.ugshell .mm .rank>small{text-align:right}\n.ugshell .mm .rank b{font-size:14px}\n.ugshell .mm .rank:first-child .ico,.ugshell .mm .rank:first-child b{color:var(--teal)}\n.ugshell .mm .track{background:var(--paper);height:7px;border-radius:10px;position:relative}\n.ugshell .mm .track i{display:block;background:#89aaa9;height:100%;border-radius:10px;max-width:100%}\n.ugshell .mm .rank:first-child .track i,.ugshell .mm .spanline .track i{background:#0b8676}\n.ugshell .mm .track em{position:absolute;top:-3px;bottom:-3px;width:2px;background:#b37829;border-radius:2px}\n.ugshell .mm .lower .foot{border-top:1px solid var(--line);margin-top:auto;padding-top:13px;line-height:1.7}\n.ugshell .mm .ranklist{margin:12px 0}\n.ugshell .mm .bars{display:grid;gap:17px;margin:15px 0 20px}\n.ugshell .mm .spanline .labels{display:flex;gap:10px;justify-content:space-between;font-size:14px;align-items:baseline;margin-bottom:7px}\n.ugshell .mm .labels small{font-size:14px}\n.ugshell .mm .labels b{font-size:16px}\n.ugshell .mm .labels b.over{color:var(--warning)}\n.ugshell .mm .spanline.hot .track i{background:#bf802f}\n.ugshell .mm .rank .group{font-size:14px}\n.ugshell .mm .empty{font-size:15px;color:var(--muted);align-self:center;padding:38px 0}\n.ugshell .mm .hero .empty{color:#d8e8e6;text-align:center;max-width:100%}\n.ugshell .mm .notice{margin-top:var(--s);border-radius:12px;background:var(--amber);color:var(--warning);padding:12px 18px;font-size:14px}\n.ugshell .mm .foot{color:var(--muted);font-size:13px}\n.ugshell .mm .shell{max-width:100%}\n.ugshell .mm .close{color:var(--teal);min-height:44px;min-width:44px;font-size:14px;font-weight:600}\n.ugshell .mm .call{padding:13px 15px;background:var(--soft);color:var(--softText);border-radius:10px;margin-top:16px;font-size:14px}\n.ugshell .mm .split{height:1px;background:var(--line);margin:15px 0}\n.ugshell .mm button,.ugshell .mm summary{ -webkit-tap-highlight-color:transparent}\n.ugshell .mm .block strong,.ugshell .mm .sub,.ugshell .mm .foot{overflow-wrap:anywhere}\n@media (max-width:1100px){.ugshell{--pad:21px;--s:16px}\n.ugshell .mm nav{gap:16px}\n.ugshell .mm nav button{font-size:14px}\n.ugshell .mm .top{grid-template-columns:minmax(0,1.58fr) minmax(315px,1fr)}\n.ugshell .mm .stat{gap:9px 16px}\n.ugshell .mm .stat>span{gap:5px}\n.ugshell .mm .stat b{font-size:14px}\n.ugshell .mm .rank{grid-template-columns:118px 1fr 76px 46px;gap:8px}\n.ugshell .mm .strip .block{padding-inline:15px}\n.ugshell .mm .strip .block strong{font-size:16px}\n.ugshell .mm .strip{grid-template-columns:1fr 1fr 1.3fr auto}\n.ugshell .mm .strip .link{margin-left:8px}\n.ugshell .mm .metric .score{font-size:57px}\n.ugshell .mm .measured .score{font-size:39px}\n}\n@media (max-width:960px){.ugshell .mm nav .ico{display:none}\n.ugshell .mm .brand small{display:none}\n.ugshell .mm .headinner{min-height:69px}\n.ugshell .mm .brand{gap:8px}\n.ugshell .mm nav{gap:13px}\n.ugshell .mm h1{font-size:20px}\n.ugshell .mm .metric .alt{margin:0}\n.ugshell .mm .stat>span:last-child{margin:0}\n.ugshell .mm .stat{justify-content:space-between}\n.ugshell .mm .stat>span{align-items:flex-start;flex-direction:column;gap:1px}\n.ugshell .mm .lower{grid-template-columns:repeat(2,minmax(0,1fr))}\n.ugshell .mm .rank{grid-template-columns:107px 1fr 74px 48px;gap:7px}\n.ugshell .mm .seg button{padding-inline:9px}\n.ugshell .mm .strip .link{font-size:13px}\n.ugshell .mm .strip .block{padding-inline:14px}\n.ugshell .mm .strip .block strong{font-size:15px}\n.ugshell .mm .strip{grid-template-columns:1fr 1fr 1.2fr auto}\n}\n@media (max-width:825px){.ugshell .mm .headinner{padding-top:12px;gap:4px 12px;flex-wrap:wrap}\n.ugshell .mm .brand small{display:block;letter-spacing:0}\n.ugshell .mm nav{order:3;width:100%;justify-content:space-between;gap:6px}\n.ugshell .mm nav button{padding:0 3px;justify-content:center}\n.ugshell .mm .top{grid-template-columns:minmax(0,1fr)}\n.ugshell .mm .lower{grid-template-columns:minmax(0,1fr)}\n.ugshell .mm .hero .graph{min-height:146px}\n.ugshell .mm aside{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:15px 18px;align-items:center}\n.ugshell .mm aside>.row{grid-column:1/-1}\n.ugshell .mm .measured{margin:0 0 4px}\n.ugshell .mm .reason{margin:0;padding:0 0 0 16px;border:0;border-left:1px solid var(--line)}\n.ugshell .mm .op{margin:0;grid-column:1/-1}\n.ugshell .mm .hero .stat>span{flex-direction:row;align-items:center;gap:7px}\n.ugshell .mm .strip{grid-template-columns:1fr 1fr 1fr}\n.ugshell .mm .strip .block:nth-child(3){padding-right:0}\n.ugshell .mm .strip .link{display:none}\n.ugshell .mm .strip .block{padding-inline:12px}\n.ugshell .mm .rank{grid-template-columns:130px 1fr 90px 58px;gap:12px}\n.ugshell .mm .seg button,.ugshell .mm .link{min-height:42px}\n.ugshell .mm .seg button{padding-inline:12px}\n.ugshell .mm .timeRow{padding:13px 1px}\n.ugshell .mm .hero{padding-bottom:17px}\n.ugshell .mm .stat{padding-top:12px}\n}\n@media (max-width:590px){.ugshell{--pad:17px;--s:12px;--rad:15px}\n.ugshell .mm .wrap{width:93.5%}\n.ugshell .mm .brand .mark{width:35px;height:37px;border-radius:10px}\n.ugshell .mm .mark .ico{width:24px;height:24px}\n.ugshell .mm .brand small{font-size:10px}\n.ugshell .mm .brand h1{font-size:19px}\n.ugshell .mm select{font-size:13px;max-width:174px;padding:6px 8px}\n.ugshell .mm .case .meta{display:none}\n.ugshell .mm nav button{padding:0 1px;font-size:14px}\n.ugshell .mm nav{gap:4px}\n.ugshell .mm .timeRow{padding:11px 0;gap:3px 6px}\n.ugshell .mm .timeRow .sub,.ugshell .mm .timeRow small{font-size:12px}\n.ugshell .mm .timeRow .key{gap:5px}\n.ugshell .mm .timeRow b{font-size:12px}\n.ugshell .mm .timeRow .ico{display:none}\n.ugshell .mm .timeRow .sep{display:none}\n.ugshell .mm .hero{padding-top:12px;padding-bottom:13px}\n.ugshell .mm .hero h2{font-size:15px}\n.ugshell .mm .seg{gap:1px;padding:2px}\n.ugshell .mm .seg button{padding-inline:10px;font-size:13px;min-height:41px}\n.ugshell .mm .hero .seg button{padding-inline:11px}\n.ugshell .mm .hero .metric{gap:6px 9px;margin-top:4px}\n.ugshell .mm .metric .score{font-size:54px}\n.ugshell .mm .metric .unit{font-size:16px}\n.ugshell .mm .hero .metric .alt{margin-left:auto;font-size:13px}\n.ugshell .mm .hero .graph{min-height:120px;margin:5px 0}\n.ugshell .mm .stat{padding-top:10px;gap:6px}\n.ugshell .mm .hero .stat>span{flex-direction:column;align-items:start;gap:1px}\n.ugshell .mm .stat b{font-size:14px}\n.ugshell .mm .stat small{font-size:12px}\n.ugshell .mm aside{display:block}\n.ugshell .mm .row{gap:7px}\n.ugshell .mm .measured .score{font-size:36px}\n.ugshell .mm .measured{margin:8px 0 0}\n.ugshell .mm .reason{font-size:13px;line-height:1.7;margin:10px 0;padding:9px 0 0;border-left:0;border-top:1px solid var(--line)}\n.ugshell .mm .reason b{font-size:14px;margin-bottom:2px}\n.ugshell .mm .op{margin-top:13px;gap:8px}\n.ugshell .mm .op button{min-height:46px;padding:9px 11px;font-size:14px}\n.ugshell .mm .op .secondary{min-width:86px}\n.ugshell .mm h2,.ugshell .mm .lower h2{font-size:16px}\n.ugshell .mm .strip{padding:13px var(--pad);grid-template-columns:1fr 1fr;gap:10px 8px}\n.ugshell .mm .strip .block{padding-inline:0;gap:3px}\n.ugshell .mm .strip .block:nth-child(2){padding-left:14px}\n.ugshell .mm .strip .block:nth-child(3){padding-top:10px;display:flex;justify-content:space-between;align-items:baseline;border:0;border-top:1px solid var(--line);grid-column:1/-1}\n.ugshell .mm .strip .block:nth-child(3) strong{font-size:14px}\n.ugshell .mm .strip .block .ico{display:none}\n.ugshell .mm .rank{grid-template-columns:minmax(94px,1fr) minmax(27px,.7fr) minmax(68px,auto) 46px;gap:6px}\n.ugshell .mm .rank .group{font-size:14px;gap:7px}\n.ugshell .mm .rank .group .ico{width:16px}\n.ugshell .mm .rank .num{font-size:13px}\n.ugshell .mm .lower .foot,.ugshell .mm .sub{font-size:13px}\n.ugshell .mm .ranklist{margin-top:7px}\n.ugshell .mm .rank small{font-size:12px}\n.ugshell .mm .foot{padding-top:12px}\n.ugshell .mm .bars{gap:15px}\n.ugshell .mm .badge{font-size:12px}\n.ugshell .mm .timeRow .long{display:none}\n.ugshell .mm .map{padding:12px}\n.ugshell .mm .link{min-height:44px}\n.ugshell .mm .graph{touch-action:pan-y}\n}\n@media (max-width:370px){.ugshell{--pad:14px}\n.ugshell .mm .hero .seg button{padding-inline:8px;font-size:12px}\n.ugshell .mm .hero .metric .alt{font-size:12px}\n.ugshell .mm .hero .metric .score{font-size:46px}\n.ugshell .mm .stat b{font-size:13px}\n.ugshell .mm .stat small,.ugshell .mm .timeRow .sub{font-size:12px}\n.ugshell .mm .hero h2{font-size:14px}\n.ugshell .mm .hero .key .ico{display:none}\n.ugshell .mm .rank .group .ico{display:none}\n.ugshell .mm .rank{grid-template-columns:83px 1fr 65px 44px}\n.ugshell .mm .row h2{font-size:15px}\n.ugshell .mm .seg button{font-size:12px;padding-inline:8px}\n.ugshell .mm .timeRow .extra{display:none}\n.ugshell .mm .brand small{display:none}\n.ugshell .mm .op button{font-size:14px}\n.ugshell .mm .op{gap:6px}\n.ugshell .mm nav button{font-size:13px}\n.ugshell .mm .strip .block strong{font-size:14px}\n}\n@media (prefers-color-scheme:dark){.ugshell{--paper:#0f1c24;--bg:#192b36;--ink:#eeffff;--muted:#b2c5ce;--faint:#a9bec6;--teal:#76e1c8;--line:#2d424e;--soft:#1a403d;--softText:#97ead5;--warning:#ffd099;--amber:#4c3723;--stale:#29424f}\n.ugshell .mm .hero{border-color:#2b5258}\n.ugshell .mm .track{background:#364c57}\n.ugshell .mm .rank .ico{color:#a1bac3}\n.ugshell .mm .rank:first-child .track i,.ugshell .mm .spanline .track i{background:#59c9b0}\n.ugshell .mm .spanline.hot .track i{background:#efb55e}\n.ugshell .mm .track em{background:#efb55e}\n}\n@media (prefers-reduced-motion:reduce){.ugshell .mm button{transition:none}\n}\n.ugshell .mm .stat #guard5.teal{color:#8af2d5}\n.ugshell .mm .stat #guard5.amber{color:#ffcb80}\n@media (max-width:1100px) and (min-width:961px){.ugshell .mm .stat{gap:7px}\n.ugshell .mm .stat>span{gap:4px}\n.ugshell .mm .stat b{font-size:13px}\n}\n@media (max-width:590px){.ugshell .mm .timeRow{padding:8px 0}\n.ugshell .mm .headinner{padding-top:9px}\n.ugshell .mm .hero .graph{min-height:112px;margin:4px 0 6px}\n.ugshell .mm .hero .metric .score{font-size:51px}\n.ugshell .mm .hero{padding-top:10px;padding-bottom:12px}\n.ugshell .mm .hero .seg button,.ugshell .mm .seg button{min-height:44px}\n.ugshell .mm .brand small{font-size:11px}\n.ugshell .mm .measured{margin:5px 0 0}\n.ugshell .mm .reason{margin:9px 0 10px;padding-top:8px}\n.ugshell .mm .reason b{margin:0}\n.ugshell .mm .op{margin-top:10px}\n.ugshell .mm .op button{min-height:46px}\n.ugshell .mm .strip{gap:7px;padding:11px 16px}\n.ugshell .mm .strip .block:nth-child(3){padding-top:8px}\n.ugshell .mm .strip .block:nth-child(3) strong{font-size:14px}\n.ugshell .mm .hero .key{gap:5px}\n.ugshell .mm .hero .seg button{padding-inline:10px}\n.ugshell .mm .measured .score{font-size:35px}\n.ugshell .mm .hero .stat b{font-size:14px}\n.ugshell .mm .hero .stat>span:last-child{align-items:flex-end}\n}\n@media (max-width:371px){.ugshell .mm .hero .metric .score{font-size:46px}\n.ugshell .mm .hero .stat b{font-size:13px}\n.ugshell .mm .hero .seg button{padding-inline:8px}\n.ugshell .mm .strip{padding-inline:13px}\n.ugshell .mm .strip .block:nth-child(3) strong{font-size:13px}\n.ugshell .mm .strip small{font-size:12px}\n.ugshell .mm .timeRow .key{gap:2px}\n.ugshell .mm .hero .graph{min-height:100px}\n.ugshell .mm .op .secondary{min-width:78px}\n}\n@media (max-width:365px) and (max-height:735px){.ugshell .mm .hero .graph{min-height:87px}\n.ugshell .mm .headinner{padding-top:6px}\n.ugshell .mm .hero .metric{margin:0}\n.ugshell .mm .hero .metric .score{font-size:43px}\n.ugshell .mm .hero .stat{padding-top:7px}\n.ugshell .mm nav button{min-height:43px}\n.ugshell .mm .headinner{row-gap:1px}\n.ugshell .mm .reason{margin-top:6px;padding-top:5px}\n.ugshell .mm .measured .score{font-size:32px}\n.ugshell .mm aside{padding:12px 14px}\n.ugshell .mm .timeRow{padding:6px 0}\n}\n\n/* Keep the LuCI host and the styles of adjacent apps intact. */\n:host{display:block;min-width:0}\n.ugshell{background:var(--paper);color:var(--ink);line-height:1.58;box-shadow:none}.ugshell main.wrap{padding-top:0;width:94%;max-width:1180px}\n.ugshell .mm header .wrap{width:94%;max-width:1180px}.ugshell .mm .headinner{gap:10px}\n.ugshell .mm nav button[aria-current=page]{color:var(--teal)}\n.ugshell .mm .metric{display:flex}.ugshell .mm .rank{margin:0}.ugshell .mm .rank .group span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ugshell .mm .strip{display:grid}.ugshell .mm .strip .block{min-width:0}.ugshell .mm .rankLink{color:var(--ink);font-size:18px;font-weight:650;text-decoration:none}.ugshell .mm .rankLink:hover{color:var(--teal)}\n.ugshell .mm .notice{margin:0 0 14px}.ugshell .mm .mark{color:white}\n.ugshell .mm .unit{font-weight:450}.ugshell .mm .viewMore{display:flex;gap:8px 18px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-top:10px}\n.ugshell .mm .hero .metric .num{font-weight:620}.ugshell .mm .hero{display:flex;min-width:0}.ugshell .mm .graph{margin-top:6px}.ugshell .mm .graph:focus-visible{outline-color:#84eaca}\n.ugshell .mm .hero small{color:#bfd9d9}.ugshell .mm #guard5.teal{color:#8af2d5}.ugshell .mm #guard5.amber{color:#ffc88e}\n.ugshell .mm .graph .tooltip{color:#133637}.ugshell .mm .timeRow .key{flex-wrap:wrap}\n.ugshell .mm aside{min-width:0}.ugshell .mm .measured .num{font-size:43px}.ugshell .mm #who{overflow-wrap:anywhere}.ugshell .mm .rank:first-child .track i{background:#0b8676}\n.ugshell .mm .track i{min-width:0}\n.ugshell .mm .strip #today,.ugshell .mm .strip #cap{font-size:17px}\n.ugshell .mm .stat>span{min-width:0}.ugshell .mm #spanNote{overflow-wrap:anywhere}\n.ugshell :is(#test,#rules,#usage){padding-top:20px}.ugshell .statsBox{margin-bottom:20px}\n.ugshell .measureRows{margin:16px 0}.measureLine{display:grid;align-items:center;grid-template-columns:minmax(110px,1.1fr) minmax(65px,1fr) 103px;gap:15px;padding:9px 0}.measureLine>div{display:grid;gap:2px;overflow-wrap:anywhere}.measureLine b{font-size:14px}.measureLine>b{text-align:right}\n.ugshell .measureLine .track i{background:#0b8676}.ugshell #upHistory{max-height:320px;overflow:auto}.ugshell .fact{padding:11px 0;border-bottom:1px solid var(--line);font-size:14px}.ugshell .fact b{overflow-wrap:anywhere}\n.ugshell #alert:not([hidden]),.ugshell #toast:not([hidden]),.ugshell #trialBox:not([hidden]){margin:15px 0 0}.ugshell #trialHelp{padding-top:6px}\n.ugshell a{color:var(--teal);text-decoration:none}.ugshell a:hover{text-decoration:underline}.ugshell .textbtn{color:var(--teal)}\n.ugshell .deviceActions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:3px 11px}.ugshell .deviceActions button{font-size:13px}\n.ugshell .codeLab{display:block;margin:16px 0 10px;font-weight:600}.ugshell textarea{display:block;resize:none;width:100%;min-height:108px;font:14px/1.5 Consolas,monospace;padding:11px;overflow-wrap:anywhere;margin:8px 0;background:var(--paper);border:1px solid var(--line);color:var(--ink);border-radius:9px}\n.ugshell .box,.ugshell dialog{color:var(--ink);background:var(--bg);border-color:var(--line);border-radius:var(--rad)}\n.ugshell #usubs{max-width:100%;flex-wrap:wrap}.ugshell #usubs button{min-height:37px;padding-inline:12px}\n.ugshell #protocolRows{margin-top:12px;overflow-wrap:anywhere}.ugshell .item>div{overflow-wrap:anywhere}.ugshell #upNode,.ugshell #profile,.ugshell #quickProfile{min-height:42px}\n.ugshell .seg button[aria-pressed=true]{font-weight:630}.ugshell #uploadOptions .lab{width:100%}.ugshell #quickProfile{width:100%}\n.ugshell #sqmRead{margin-top:9px}.ugshell .action:disabled{cursor:default}\n.ugshell :is(#test,#usage,#rules) .box h2{font-size:18px}.ugshell #pcDevice{font-size:15px}\n@media(max-width:1050px) and (min-width:826px){.ugshell .mm nav{width:auto;order:initial;align-self:stretch}.ugshell .mm .headinner{padding-top:0;min-height:72px}.ugshell .mm nav button{padding:0 3px}.ugshell .mm .top{grid-template-columns:minmax(0,1.4fr) minmax(298px,1fr)}}\n@media(max-width:825px){.ugshell .mm .headinner{gap:4px 12px}.ugshell .mm nav{gap:6px;flex-wrap:nowrap}.ugshell .mm .row{gap:7px}.ugshell .mm .stat{flex-wrap:wrap}.ugshell .mm .action{min-height:45px}.ugshell .mm .seg{flex-wrap:nowrap}.ugshell .mm .lower .foot{font-size:13px}.ugshell #usubs button{min-height:42px}.ugshell .measureLine{gap:10px}.ugshell .measureLine>div small{font-size:12px}.ugshell #uploadOptions .lab{display:flex;gap:6px 10px}}\n@media(max-width:720px){.ugshell .seg#usubs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}.ugshell .seg#usubs button{font-size:13px;padding:5px}.ugshell .deviceActions{justify-content:flex-start}.ugshell .measureLine{grid-template-columns:minmax(105px,1.3fr) minmax(20px,.5fr) minmax(76px,auto);gap:6px}.ugshell .measureLine b{font-size:13px}.ugshell .numbers{gap:12px}.ugshell select,.ugshell input:not([type=range]):not([type=checkbox]),.ugshell .textbtn{min-height:42px}.ugshell .mm .headinner .chip{font-size:12px}.ugshell .mm #cap,.ugshell .mm #today{font-size:15px}.ugshell .mm .timeRow .key{gap:5px}.ugshell .mm #whoLink{font-size:16px}.ugshell .mm h1{font-size:20px}.ugshell :is(#test,#usage,#rules) .box h2{font-size:16px}.ugshell #protocolRows td,.ugshell #protocolRows th{font-size:12px;padding:7px 3px}}\n@media(max-width:590px){.ugshell main.wrap{width:94%}.ugshell .mm .strip .block:nth-child(3){display:flex}.ugshell .mm .stat>span{gap:1px}.ugshell .mm .measured .num{font-size:35px}.ugshell .mm .viewMore{gap:0 12px}.ugshell .mm #who{max-width:62%}.ugshell .mm .hero .seg button{min-height:44px}.ugshell .mm .stamp{font-size:12px}.ugshell .mm .timeRow{padding-block:9px}.ugshell .mm .secondary{min-height:46px}.ugshell .mm .metric .score{letter-spacing:-.035em}.ugshell .mm #rate{font-size:clamp(38px,13vw,51px)}.ugshell .mm .alt{font-size:12px}.ugshell #trialBox .action{font-size:13px;min-height:42px}.ugshell .logline{overflow-wrap:anywhere}}\n@media(max-width:370px){.ugshell .mm #origin{display:none}.ugshell .mm nav button{padding:0;font-size:13px}.ugshell .mm .stat small{font-size:11px}.ugshell .mm #who{max-width:60%}.ugshell .mm .stat>span b{font-size:12px}.ugshell .mm .timeRow .sub{font-size:12px}.ugshell .mm .hero .metric{gap:7px}.ugshell .mm #rate{font-size:42px}.ugshell .mm .hero .seg button{padding-inline:7px}.ugshell .mm .stat{gap:2px}.ugshell .mm .measureLine{overflow-wrap:anywhere}.ugshell .mm .rank .group{font-size:13px}.ugshell .mm .rank .group .ico{display:none}}\n@media(prefers-color-scheme:dark){\n :host,.ugshell{color-scheme:dark}.ugshell .chip.offline,.ugshell .seg,.ugshell #testDirection,.ugshell .dash,.ugshell .inset,.ugshell .budget>div,.ugshell .track{background:#223946;color:#c0d8de}\n .ugshell .textbtn,.ugshell .teal,.ugshell .rule strong,.ugshell .lab output,.ugshell .item strong,.ugshell .cards .ico,.ugshell summary{color:var(--teal)}\n .ugshell .tip{background:var(--soft);color:var(--softText)}.ugshell .tip.caution,.ugshell .tip.error,.ugshell .notice,.ugshell .chip.amber{color:var(--warning);background:var(--amber)}\n .ugshell .plain,.ugshell .small,.ugshell .lab,.ugshell th,.ugshell .subhead,.ugshell .rule.head,.ugshell .time,.ugshell .legend,.ugshell #testLog summary span:last-child,.ugshell .eyebrow,.ugshell footer{color:var(--muted)}\n .ugshell select,.ugshell input[type=number],.ugshell input[type=text],.ugshell .action.secondary,.ugshell #mirror,.ugshell .cards button,.ugshell .seg button{background:var(--bg);color:var(--ink);border-color:#425964}\n .ugshell .seg button[aria-pressed=true],.ugshell #testDirection button[aria-pressed=true],.ugshell .cards button[aria-pressed=true]{background:#185349;color:#99f6d7;border-color:#27bc9b}\n .ugshell .chart svg text{fill:#c3d5da}.ugshell #smallBudget,.ugshell .recSite strong{color:var(--teal)}.ugshell .logline,.ugshell .item,.ugshell td,.ugshell th,.ugshell .rule,.ugshell #result,.ugshell #testLog details,.ugshell .caption{border-color:var(--line)}\n .ugshell .mm .hero .seg button{background:transparent;color:#d9e6eb}.ugshell .mm .hero .seg button[aria-pressed=true]{background:#a9ebdc;color:#0d343b}.ugshell .mm .seg button[aria-pressed=true]{background:#225449;color:#aaf3e2}\n}\n@media(prefers-color-scheme:dark){\n .ugshell small,.ugshell #mirrorCount,.ugshell #downloadOptions label,.ugshell #uploadOptions span:first-child,.ugshell .budget small,.ugshell .measureRows small,.ugshell .cards small,.ugshell #test .kpis small,.ugshell #testLog .kpis small,.ugshell .muted{color:#b8ced9}\n .ugshell .chip:not(.offline):not(.amber),.ugshell .probe b{background:#214741;color:#a5eddc}\n .ugshell .measureLine .track i,.ugshell .recSite .track i{background:#68d6b8}\n .ugshell .line{background:#415862}.ugshell .cards button:hover,.ugshell .action.secondary:hover{background:#27424d}\n .ugshell .textbtn:hover{color:#a1f9e2}.ugshell .range{accent-color:#5bcbb0}\n .ugshell .mm .hero small{color:#c8dddf}.ugshell .chart svg rect[id]{fill:#325858}\n}\n.ugshell .mm #whoLink{min-height:43px}\n.ugshell #deviceRows .item .deviceActions{flex-direction:column;align-items:flex-end}\n@media(max-width:720px){.ugshell #deviceRows .item .deviceActions{align-items:flex-start;justify-content:flex-start;gap:0}.ugshell .logline>span:last-child{grid-column:1/-1}}\n\n/* The graph keeps the familiar teal look. Only the speed dial switches colour with test direction. */\n.ugshell .mm #range5{margin:9px 0 7px;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));width:100%;min-width:0;max-width:100%;gap:3px}\n.ugshell .mm #range5 button{padding:6px 2px;min-height:37px;font-size:13px}\n.ugshell .mm #range5 button:hover{color:#fff;background:#23565e}.ugshell .mm #range5 button[aria-pressed=true]{background:#dcfbf2;color:#0c473f}\n.ugshell .mm #peakToggle{font-size:12px;min-height:34px;padding:3px 6px;color:#c6dbde;display:flex;align-items:center;gap:7px;border-radius:6px}\n.ugshell .mm #peakToggle:before{content:\"\";width:8px;height:8px;border-radius:100%;background:transparent;border:1px solid #b8cdd0}\n.ugshell .mm #peakToggle[aria-pressed=true]{color:#ffda9a}.ugshell .mm #peakToggle[aria-pressed=true]:before{background:#ffca83;border-color:#ffca83}\n.ugshell .mm .hero .stat{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}\n.ugshell .mm .hero .stat>span{display:grid;gap:2px;justify-items:start;align-content:start;word-break:keep-all}\n.ugshell .mm .hero .stat>span:last-child{margin:0}.ugshell .mm .hero .stat b{font-size:14px}.ugshell .mm .graph{min-height:171px}\n.ugshell .mm .hero .tooltip{white-space:pre-line;font-size:12px;max-width:100%}.ugshell .mm .coverNote{color:#b2ced0;font-size:12px;margin-top:9px}\n.ugshell .mm aside{align-content:start}.ugshell .mm .hero .graph.pending{display:grid;place-items:center}\n.ugshell .mm .hero .graph.pending p{font-size:14px;padding:0}\n#bench{--tone:#0a897a;--tone2:#176e8b;--wash:#c8f5ee;--wash2:#ddf1fa;--glow:#09897522;position:relative;isolation:isolate;padding:0;overflow:clip;margin-bottom:20px;background:var(--bg);border:1px solid var(--line)}\n#bench[data-stage=up]{--tone:#7743d6;--tone2:#bc428c;--wash:#e1d8ff;--wash2:#ffe6f0;--glow:#713bcd20}\n#bench[data-stage=down]{--tone:#057caf;--tone2:#106e9a;--wash:#caf0ff;--wash2:#d9e0ff;--glow:#008fc921}\n.benchHead{padding:13px 23px;display:flex;justify-content:space-between;align-items:center;gap:10px;position:relative;z-index:1;border-bottom:1px solid var(--line)}\n#testModes button{min-height:38px;font-size:14px}\n.benchGrid{position:relative;display:grid;grid-template-columns:minmax(0,1.23fr) minmax(0,1fr);gap:27px;align-items:center;padding:24px 44px;background:radial-gradient(ellipse at 18% 21%,var(--wash),transparent 54%),radial-gradient(ellipse at 51% 75%,var(--wash2),transparent 61%),var(--paper)}\n.benchGrid:before{content:\"\";position:absolute;inset:0;pointer-events:none;opacity:.28;background-size:33px 33px;background-image:linear-gradient(to bottom,#657f9b2b 1px,transparent 1px),linear-gradient(to right,#657f9b2b 1px,transparent 1px);mask-image:linear-gradient(105deg,black,transparent 85%)}\n.dialColumn,.dialMetrics{min-width:0;position:relative;z-index:1}\n.dialColumn{display:flex;flex-direction:column;align-items:center;justify-content:center}\n.phaseSteps{display:flex;justify-content:center;gap:17px;font-size:13px;letter-spacing:.02em;color:var(--muted)}\n.phaseSteps span{padding:5px 4px;border-bottom:2px solid transparent}.phaseSteps .on{color:var(--tone);font-weight:650;border-color:var(--tone)}\n#dialWrap{position:relative;width:min(100%,423px);aspect-ratio:1.4;margin:4px 0 0;container-type:inline-size}\n#dial,#historyCanvas{position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none}\n.dialCenter{position:absolute;inset:36% 8% 0;display:flex;flex-direction:column;align-items:center;text-align:center;pointer-events:none;font-size:15px}\n#dialValue{font:640 clamp(42px,13cqw,59px)/1.03 'Segoe UI',Arial,sans-serif;letter-spacing:-.045em}\n#dialUnit{font-size:14px;letter-spacing:.12em;color:var(--muted);margin-top:5px}\n#dialAlt{font-variant-numeric:tabular-nums;font-size:14px;color:var(--ink);line-height:1.45;min-height:21px;margin-top:4px}\n#dialLabel{font-size:13px;color:var(--tone);margin-top:7px;font-weight:650}\n#dialSource{min-height:22px;font-size:14px;line-height:1.5;font-weight:600;text-align:center;overflow-wrap:anywhere}\n#dialUse{min-height:20px;font-size:13px;margin-top:3px;text-align:center}\n.dialColumn .srow{justify-content:center;flex-direction:column;gap:6px;margin-top:16px}\n.ugshell .dialColumn .action{min-height:46px;border-radius:24px;padding-inline:27px;font-size:15px;background:var(--tone);box-shadow:0 4px 17px var(--glow);min-width:177px}\n.ugshell .dialColumn .action.secondary{background:var(--bg);color:var(--ink);border-color:var(--line)}.ugshell .dialColumn .action:hover{filter:brightness(1.08)}\n#testTime{min-width:146px;text-align:center}\n.dialMetrics{display:grid;grid-template-columns:1fr 1fr;gap:14px}\n.dialCell{min-width:0;border-radius:15px;background:var(--bg);border:1px solid var(--line);padding:17px 20px;box-shadow:0 8px 24px #2d405207;overflow:hidden;position:relative}\n.dialCell b,.dialCell small{font-variant-numeric:tabular-nums}.dialCell b{font-size:26px;font-weight:630;letter-spacing:-.035em;color:var(--ink)}.dialCell small{margin-left:6px}\n.dialCell label,.dialCell p,.dialCell .row span{color:var(--muted);font-size:13px;letter-spacing:.02em}\n.dialCell.rdown,.dialCell.rup{grid-column:1/-1;padding-bottom:9px}\n.dialCell.rdown b{color:#0275af}.dialCell.rup b{color:#7741ca}\n.dialCell canvas{width:100%;height:44px;margin:6px 0 0;display:block}\n.dialCell.current{border-color:var(--tone);box-shadow:0 8px 27px var(--glow)}\n.dialCell.current label,.dialCell.current .row span{color:var(--tone);font-weight:600}\n.benchSetup{padding:20px 24px;border-top:1px solid var(--line)}\n.benchSetup #testDesc{margin-top:6px}\n#smallOptions{display:grid;grid-template-columns:minmax(210px,.85fr) minmax(280px,2fr);align-items:start;column-gap:24px;row-gap:6px}\n#smallOptions #testDirection{grid-row:1;grid-column:1}#smallOptions #smallBudget{grid-row:2;grid-column:1;margin-top:2px}\n.destinations{grid-row:1/3;grid-column:2;display:flex;gap:16px;flex-wrap:wrap;min-width:0}\n#smallOptions #downloadOptions,#smallOptions #uploadOptions{flex:1 1 220px;display:block;min-width:0;margin:0}\n#smallOptions select,.benchSetup #node{min-height:44px;width:100%;max-width:100%;display:block;color:var(--ink);border:1px solid var(--line);margin:5px 0;border-radius:10px;padding:6px 8px;font-size:14px;font-weight:540;background:var(--bg)}\n#smallOptions .nodeSelect,#smallOptions #sampleLine{display:block!important;font-size:14px;font-weight:600;color:var(--ink);margin-top:0}\n#smallOptions .nodeSelect[hidden],#smallOptions #sampleLine[hidden]{display:none!important}\n#smallOptions #upPicker,#smallOptions #downPicker{min-height:30px;font-size:13px}\n.ugshell #test .benchHead .seg button{padding-inline:17px}\n.ugshell #test #result{margin:0;border:0;padding:0}\n#trendCard{scroll-margin-top:30px}\n#upHistory{max-height:none!important;overflow:visible!important}\n.histTools,.stationFilters{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:13px 0}\n.histTools .seg{margin-right:auto}.histTools .seg button{min-height:37px}.histTools select{min-height:42px;background:var(--bg);color:var(--ink)}\n#historyStats{display:grid;grid-template-columns:repeat(4,1fr);gap:11px;margin-top:14px}\n#historyStats>div{display:grid;gap:3px;padding:10px 14px;border-left:1px solid var(--line)}#historyStats>div:first-child{border-left:0;padding-left:0}\n#historyStats b{font-size:19px;letter-spacing:-.01em}#historyStats .plain{grid-column:1/-1}\n#historyVisual{width:100%;height:186px;position:relative;margin:14px 0 5px;cursor:crosshair;touch-action:pan-y}\n#historyFocus{color:var(--muted);font-size:14px;padding:10px 14px;border-radius:9px;background:var(--paper);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px 10px}\n#historyFocus b{color:#7741ca;font-size:16px}#historyHint{margin-top:12px}\n#historyHost{max-width:220px}.stationFilters input{min-width:0;flex:1;cursor:text;min-height:44px;padding:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:9px}\n.stations{max-height:min(46vh,420px);overflow:auto;margin:11px 0 14px;overscroll-behavior:contain;scrollbar-width:thin}\n.stations button{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;border-radius:9px;gap:8px;padding:9px 12px;min-height:56px;line-height:1.55}\n.stations button>span:first-child{display:grid}.stations button:hover{background:var(--paper)}.stations [aria-pressed=true]{background:var(--soft);box-shadow:inset 3px 0 0 var(--accent)}\n.stations button>span:last-child{font-size:13px;flex-shrink:0;color:var(--muted)}.stations button>span.passNode{color:var(--teal);font-weight:600}\n#quickHost,#quickSecond{max-width:100%;width:100%;min-height:43px}\n@media(max-width:1080px){\n .benchGrid{padding:19px 22px;gap:16px;grid-template-columns:1.18fr 1fr}.dialCell{padding:12px 15px}.dialCell b{font-size:23px}\n #smallOptions{display:block}#smallOptions #testDirection{margin-bottom:15px}#smallOptions #smallBudget{margin-top:10px}\n .ugshell .mm .hero .stat b{font-size:13px}.ugshell .mm .hero .stat{gap:6px}\n .ugshell .mm .hero .stat b{white-space:normal}.ugshell .mm .hero .stat small{font-size:12px}\n}\n@media(max-width:850px){\n .benchHead{padding:12px 14px}.benchGrid{grid-template-columns:minmax(260px,1fr) minmax(230px,1fr);gap:16px;padding:16px}\n .histTools .seg{width:100%;display:grid;grid-template-columns:repeat(5,1fr)}.histTools .seg button{min-height:42px;padding:5px;font-size:13px}\n #historyStats b{font-size:17px}.dialCell{padding:11px}.dialCell b{font-size:21px}.dialCell canvas{height:32px}\n .dialMetrics{gap:9px}.dialCenter{inset:35% 5% 0}#dialValue{font-size:12cqw}#dialAlt,#dialLabel,#dialUnit{font-size:12px;margin-top:3px}\n .phaseSteps{gap:9px}.phaseSteps span{font-size:12px}#dialSource{font-size:13px}\n #dialUse{min-height:19px}.benchSetup{padding:16px}.histTools select{max-width:none;flex:1;min-width:0}\n}\n@media(max-width:675px){\n .benchGrid{grid-template-columns:minmax(0,1fr);padding:11px 13px 15px;gap:12px}.benchHead{flex-wrap:wrap;gap:3px;padding:9px 10px}.benchHead #testModes{display:grid;width:100%;grid-template-columns:repeat(3,1fr)}.ugshell #test .benchHead .seg button{font-size:13px;padding:6px 1px;min-height:42px}\n #jumpHistory{display:none}.dialColumn #dialWrap{width:min(100%,355px)}.dialCenter{inset:36% 3% 0}.dialColumn .srow{margin-top:9px;gap:5px}.dialMetrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.dialCell{padding:9px 11px;border-radius:11px}.dialCell label,.dialCell p,.dialCell .row span{font-size:12px}\n .dialCell.rdown,.dialCell.rup{grid-column:auto}.dialCell canvas{height:34px}.dialCell b{font-size:20px}.dialCell small{font-size:12px;margin-left:4px}.dialCell .row{gap:4px}\n .dialCell .row span{font-size:11px}.dialCell>div{font-variant-numeric:tabular-nums}.dialCell .row{min-height:19px}.dialCell label{margin:0}\n .benchSetup{padding:15px 13px}#smallOptions .destinations{gap:8px}#smallOptions #upPicker,#smallOptions #downPicker{min-height:42px}\n #historyStats{grid-template-columns:repeat(2,1fr);gap:11px 7px}\n #historyStats>div{padding:3px 8px 3px 11px}#historyStats>div:nth-child(odd){padding-left:0;border:0}\n #historyVisual{height:163px}.histTools{gap:7px}.histTools .seg{gap:2px;grid-template-columns:1.15fr .8fr .8fr .87fr 1.6fr}.ugshell .histTools .seg button{font-size:12px;padding:5px 1px}.histTools select,#historyHost{width:46%;max-width:49%;font-size:13px;min-height:44px}.ugshell .mm .hero .stat{grid-template-columns:repeat(2,1fr);gap:10px 12px}\n .ugshell .mm .hero .stat>span{display:flex;flex-direction:row;align-items:baseline;gap:6px;flex-wrap:wrap}.ugshell .mm .hero .stat>span:last-child{align-items:baseline}\n .ugshell .mm .hero .stat small,.ugshell .mm .hero .stat b{line-height:1.4}.ugshell .mm .hero .stat b{font-size:13px}.ugshell .mm #range5{gap:2px}.ugshell .mm .hero #range5 button{font-size:12px;padding-inline:0;min-height:42px}\n .ugshell .mm .graph{min-height:131px}.ugshell .mm .coverNote{margin-top:10px;font-size:12px;line-height:1.6}\n}\n@media(max-width:380px){.dialColumn #dialWrap{width:min(100%,297px)}.dialCell b{font-size:18px}.dialCell small{font-size:11px}.phaseSteps{gap:12px}#dialLabel{font-size:11px}.dialCenter{inset:34% 1% 0}#dialUnit,#dialAlt{font-size:11px}.dialCell{padding:8px}.dialCell .row span{font-size:10px}.histTools select{font-size:12px}.ugshell .mm .hero .stat>span{display:grid;gap:3px}.ugshell .mm .hero .stat>span:last-child{justify-items:start}}\n@media(prefers-color-scheme:dark){\n #bench{--tone:#79e6d4;--wash:#103c45;--wash2:#202e48;--glow:#42d6ba25}\n #bench[data-stage=up]{--tone:#cfb7ff;--wash:#352a52;--wash2:#412641;--glow:#936eff36}\n #bench[data-stage=down]{--tone:#66cdff;--wash:#133d54;--wash2:#143343;--glow:#5fc4ee30}\n .dialCell.rdown b{color:#69d2ff}.dialCell.rup b,#historyFocus b{color:#cfb4ff}.ugshell .dialColumn .action:not(.secondary){color:#182938}\n .benchGrid:before{opacity:.12}.ugshell .mm #range5 button[aria-pressed=true]{background:#aeecdb;color:#0f3d38}\n}\n@media(prefers-reduced-motion:reduce){.dialCell,.benchGrid{transition:none}}\n\n.accessOnly{position:absolute;overflow:hidden;width:1px;height:1px;clip-path:inset(50%)}\n#compactNodes{display:flex;align-items:center;justify-content:flex-start;gap:12px;background:var(--bg);padding:12px 23px;border-bottom:1px solid var(--line);flex-wrap:wrap}\n#compactNodes select{min-height:44px;font-size:14px;border-radius:10px;color:var(--ink);border-color:var(--line);background:var(--paper)}\n.stationChoice{display:flex;gap:10px;align-items:center;min-width:0;max-width:385px;min-height:44px;padding:7px 12px;border:1px solid var(--line);color:var(--ink);border-radius:10px;font-weight:600;flex:1 1 210px;text-align:left}\n.stationChoice:hover{border-color:var(--tone);background:var(--paper)}\n.stationChoice span:nth-child(2){flex:1;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}\n.stationChoice span:last-child{color:var(--tone);font-size:19px;line-height:1}\n.stationChoice b{color:var(--teal);font-size:13px;white-space:nowrap;font-weight:580}\n#latencyQuick{padding:6px 15px;border:1px solid var(--line);border-radius:10px;min-height:44px}\n#pingProgress{padding:9px 23px}\n.ugshell .mm .hero .seg:focus-within button:focus-visible{outline-color:#8df7e2}\n.ugshell #test .benchSetup label.nodeSelect{display:block}\n@media(max-width:720px){\n #compactNodes{padding:10px 12px;display:grid;grid-template-columns:1fr 1fr;gap:7px}\n #benchDirection{grid-column:1;grid-row:1;width:100%;padding:6px 10px}\n #latencyQuick{grid-row:1;grid-column:2}\n #compactNodes .stationChoice{grid-column:1/-1;width:100%;max-width:none;padding:5px 10px;min-height:42px;font-size:14px}\n .stationChoice b{font-size:12px}#pingProgress{padding:8px 14px}\n #test .barhead .small{display:none}\n}\n\n\n.ugshell .mm .graph{min-height:188px}\n#compactNodes .selectorInline{min-width:0;display:flex;align-items:center;flex:0 1 auto}\n#compactNodes .selectorInline select{min-width:0;max-width:240px;cursor:pointer}\n#compactNodes .selectorInline[hidden],#smallOptions select[hidden],#smallOptions #mirrorCount[hidden]{display:none!important}\n#smallOptions{display:flex;gap:9px 18px;align-items:center;flex-wrap:wrap;justify-content:space-between;margin:0}.destinations{flex:1;align-items:center;gap:3px 14px;min-width:min(250px,100%)}\n#smallOptions #smallBudget{font-size:13px;margin:0}#smallOptions #regionHint,#smallOptions #mirrorHelp{margin-top:0;line-height:1.6}\n#test .benchSetup{padding-block:14px}\n@media(max-width:720px){\n #compactNodes .selectorInline{grid-column:1/3}\n #compactNodes .selectorInline select{width:100%;max-width:100%;font-size:14px}\n .ugshell .mm .graph{min-height:158px}\n #smallOptions #smallBudget{font-size:12px}\n .ugshell .mm .hero .stat b{font-size:13px}\n #test .benchSetup{padding-block:11px}\n}\n\n\n/* Paired graph and device controls */\n.ugshell .curveFoot{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;margin-top:8px}\n.ugshell .mm .curveFoot .coverNote{margin:0;line-height:1.55}\n.ugshell #inspectPeak{color:#ffda97;font-weight:600;font-size:13px;flex:none;padding:3px 5px;min-height:36px;border-radius:6px}\n.ugshell #inspectPeak:hover,.ugshell #inspectPeak:focus-visible{background:#ffffff16}\n.ugshell #deviceBucket,.ugshell .deviceTools select,.ugshell #deviceDays{background:var(--paper);color:var(--ink);font-size:14px;min-height:42px;border:1px solid var(--line);padding:6px 8px;border-radius:9px;min-width:0;max-width:100%}\n.ugshell #deviceBucket{max-width:58%}\n.ugshell #windows5{display:grid;gap:2px;margin:9px 0}\n.ugshell .mm #windows5 .spanline{display:grid;width:100%;gap:5px;min-height:51px;padding:7px 0;border-radius:7px;color:var(--ink);position:relative}\n.ugshell #windows5 .spanline .labels{margin:0;line-height:1.5}\n.ugshell #windows5 .track{display:block;position:relative;width:100%;height:7px}\n.ugshell #windows5 .spanline:hover,.ugshell #windows5 .spanline:focus-visible{background:var(--paper)}\n.ugshell #windows5 .spanline[aria-pressed=true] .labels>span:first-child{font-weight:650;color:var(--teal)}\n.ugshell #windows5 .track i,.ugshell .sentCol .track i{min-width:0}\n.ugshell .inspectMeta{display:grid;gap:5px;padding:14px 0;border-bottom:1px solid var(--line)}\n.ugshell .deviceTop>div:first-child{flex:1 1 280px;min-width:0}\n.ugshell .deviceTools{display:flex;align-items:center;flex-wrap:wrap;gap:9px}\n.ugshell #deviceRows{margin-top:12px}\n.ugshell #deviceRows .item{display:grid;grid-template-columns:minmax(125px,1.18fr) minmax(110px,1.3fr) minmax(130px,1fr) minmax(114px,auto);gap:14px 28px;align-items:center;padding:17px 0}\n.ugshell #deviceRows .item>div{min-width:0}\n.ugshell #deviceRows .item small{display:block;line-height:1.6}\n.ugshell #deviceRows .item b{line-height:1.7}\n.ugshell #deviceRows .item .deviceActions{display:flex;flex-direction:row;align-items:center;gap:8px;justify-content:end}\n.ugshell .deviceActions .textbtn{min-height:42px;padding:6px 10px;border-radius:8px}\n.ugshell .deviceActions .textbtn:hover,.ugshell .deviceActions [data-edit]{text-decoration:none;background:var(--soft)}\n.ugshell .sentCol b{color:var(--teal)}\n.ugshell .sentCol .track,.ugshell #dailyItems .track{height:5px;margin:6px 0 1px}\n.ugshell #dailyItems{margin-top:10px}\n.ugshell #dailyItems .fact{padding:12px 0 3px;border:0}\n@media(max-width:840px){\n .ugshell #deviceRows .item{gap:11px}\n}\n@media(max-width:720px){\n .ugshell .deviceTools{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);width:100%}\n .ugshell #deviceRows .item{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 16px;padding-block:13px}\n .ugshell #deviceRows .item .deviceActions{grid-column:2;grid-row:1;gap:4px}\n .ugshell #deviceRows .item .idHead{grid-column:1;grid-row:1}\n .ugshell .deviceActions .textbtn{min-width:44px;padding:4px 6px}\n .ugshell #deviceRows .item b{font-size:14px}\n .ugshell .curveFoot{gap:7px}\n .ugshell .mm #windows5 .spanline{min-height:53px}\n .ugshell #deviceBucket,.ugshell .deviceTools select,.ugshell #deviceDays{font-size:13px;min-height:44px;padding-inline:6px}\n .ugshell .mm #windows5 .spanline .labels{font-size:13px;gap:4px}\n .ugshell .mm .curveFoot .coverNote{font-size:11.5px}\n .ugshell #inspectPeak{padding:2px;min-height:44px}\n}\n@media(max-width:370px){\n .ugshell #deviceBucket{max-width:61%;font-size:12px}\n .ugshell #deviceRows .item{gap:6px}\n .ugshell .mm #windows5 .spanline .labels>span:last-child{white-space:nowrap}\n}\n/* Same positions and dimensions across all three tasks. */\n#bench[data-stage=ready]{--tone:#425f76;--wash:#e3edf5;--wash2:#e4f1f2;--glow:#475e7321}\n#bench[data-stage=warn]{--tone:#a55b0e;--wash:#fff0d3;--wash2:#f7e7dd;--glow:#b0741523}\n#bench[data-stage=error]{--tone:#b83b38;--wash:#ffe4df;--wash2:#fae7ee;--glow:#ba41361c}\n#bench .modeToolbar{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-start;gap:10px 12px;padding:12px 23px;border-bottom:1px solid var(--line);background:var(--bg);min-height:69px}\n#bench .modeToolbar :is(select,button,.checkline){min-height:44px;margin:0;font-size:14px;min-width:0;border:1px solid var(--line);border-radius:10px;padding:6px 12px;line-height:1.45}\n#bench .modeToolbar .stationChoice{max-width:414px;min-width:0;flex:1 1 174px;background:var(--bg)}\n#bench .modeToolbar .stationChoice span:nth-child(2){min-width:0}\n#bench .modeToolbar select,#bench .modeToolbar .checkline{color:var(--ink);background:var(--paper)}\n#bench .modeToolbar .checkline{display:flex;align-items:center;justify-content:center;gap:7px;font-weight:500}\n#bench .modeToolbar .checkline input{margin:0}\n#bench .modeToolbar button:hover{border-color:var(--tone);text-decoration:none;background:var(--paper)}\n#probeScope{flex:1 1 auto;max-width:415px;text-align:center;font-size:14px;color:var(--muted)}\n#bench #setupHeadline{display:flex;align-items:center;justify-content:space-between;gap:12px}\n#bench #testDesc{margin:0}\n#bench #calInfo{margin:0;border-radius:0}\n#directoryState{margin-top:2px}\n#bench .attention{color:#a15d19}\n#bench #cost{color:var(--teal);background:var(--soft)}\n#bench[data-mode=full] #cost{color:#915116;background:#fef1dc}\n#bench #dialValue.longNumber{font-size:10.4cqw}\n#bench #dialUnit{min-height:21px}\n#bench #dialSource{max-width:100%}\n#bench .phaseSteps{min-height:32px;align-items:center}\n#bench .phaseSteps span{white-space:nowrap}\n#bench .dialColumn .srow{margin-top:13px}\n#bench .benchGrid{padding-block:19px 22px;min-height:486px}\n#resultPane{min-width:0;position:relative;z-index:1}\n#resultPane .dialMetrics{grid-template-columns:repeat(2,minmax(0,1fr));min-height:385px;align-content:center;align-items:stretch}\n#resultPane #speedMetrics{grid-template-rows:minmax(97px,auto) repeat(2,minmax(132px,auto))}\n#resultPane #speedMetrics.single{grid-template-rows:minmax(97px,auto) minmax(278px,auto)}\n#speedMetrics .dialCell,#probeMetrics .dialCell{display:flex;justify-content:center;flex-direction:column}\n#resultPane .single :is(.rup,.rdown,.dualResult){grid-column:1/-1}\n#resultPane .single :is(.rup,.rdown) b{font-size:36px}\n#resultPane .single canvas{height:100px;margin-top:21px}\n#resultPane .dialCell>p{line-height:1.55}\n#resultPane .packetTile{grid-column:1/-1;gap:7px}\n#probeMetrics .dialCell>label{margin:0}\n#probeMetrics .dialCell>b{font-size:22px;line-height:1.6}\n#probeMetrics .sampleRow{display:grid;grid-template-columns:minmax(58px,.78fr) minmax(95px,1fr) minmax(74px,1fr);gap:4px;align-items:center;font-size:13px;color:var(--muted)}\n#probeMetrics .sampleRow b{font-size:17px}\n#probeMetrics .sampleRow span:last-child{text-align:end}\n#probeMetrics .packetTile .row span{color:var(--teal)}\n#probeMetrics .packetTile .row .attention{color:#a15d19}\n#speedMetrics .stationValue{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:7px;padding:12px 0;line-height:1.5}\n#speedMetrics .stationValue b{font-size:20px;color:#7741ca}\n#speedMetrics .stationValue+.stationValue{border-top:1px solid var(--line)}\n#bench .failCard{background:var(--bg);border-radius:15px;padding:25px 24px;border:1px solid var(--line);box-shadow:0 6px 25px var(--glow);display:grid;gap:10px}\n#bench .failCard h3{color:var(--tone);font-size:22px}\n#bench .failCard p{color:var(--muted);font-size:14px;overflow-wrap:anywhere}\n#bench .repair{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px}\n#bench .repair button{border:1px solid var(--line);color:var(--teal);border-radius:10px;padding:8px 16px;font-size:14px;min-height:44px}\n#bench .repair button:hover{background:var(--soft)}\n#bench .speedWarning{font-size:13px;color:var(--tone);padding:12px 0 2px}\n.ugshell .fullFilter select{max-width:46%;min-height:44px}\n.stations button>span:first-child{min-width:0;overflow-wrap:anywhere}\n@media(max-width:1050px){\n #bench .modeToolbar{gap:8px;padding-inline:16px}\n #bench .modeToolbar :is(select,button,.checkline){font-size:13px;padding-inline:9px}\n #resultPane .single .dialCell b{font-size:25px}\n #resultPane #speedMetrics.single{grid-template-rows:minmax(90px,auto) minmax(229px,auto)}\n #resultPane #speedMetrics{grid-template-rows:minmax(90px,auto) repeat(2,minmax(107px,auto))}\n #resultPane .dialMetrics{min-height:340px}\n #bench .benchGrid{min-height:450px}\n #probeMetrics .sampleRow b{font-size:15px}\n #probeMetrics .dialCell>b{font-size:19px}\n}\n@media(max-width:850px){\n #bench .modeToolbar{gap:7px;padding-inline:12px}\n #bench .modeToolbar :is(button,.checkline,select){padding-inline:8px}\n #bench .modeToolbar .stationChoice{flex-basis:148px}\n #bench #fullOptions .checkline{font-size:12px}\n #bench .phaseSteps{gap:8px}\n #bench .phaseSteps span{padding-inline:1px}\n #bench .benchGrid{min-height:412px}\n #resultPane #speedMetrics.single{grid-template-rows:minmax(86px,auto) minmax(226px,auto)}\n #resultPane .single canvas{height:78px}\n #probeMetrics .dialCell>b{font-size:16px}\n #probeMetrics .sampleRow{grid-template-columns:minmax(47px,.7fr) minmax(72px,1fr) minmax(62px,1fr);font-size:12px}\n #probeMetrics .sampleRow b{font-size:14px}\n}\n@media(max-width:720px){\n #bench .modeToolbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px;min-height:0;padding:10px 12px}\n #bench .modeToolbar :is(select,button,.checkline){width:100%;font-size:13px;min-height:44px}\n #bench .modeToolbar .stationChoice{max-width:none;grid-column:1/-1}\n #bench #fullOptions{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.82fr) minmax(0,.82fr)}\n #bench #fullRoute{grid-column:1/3;grid-row:1}\n #bench #fullOptions .checkline{grid-column:3/-1;grid-row:1}\n #bench #selectFull{grid-column:1/-1;grid-row:2}\n #bench #directoryRefresh{grid-column:1/3;grid-row:3}\n #bench #directoryPing{grid-column:3/-1;grid-row:3}\n #bench #probeScope{grid-column:1/-1;grid-row:2;display:flex;justify-content:center;align-items:center;min-height:44px;max-width:none;font-size:13px;background:var(--paper);border:1px solid var(--line);border-radius:10px}\n #bench #aboutProbe{grid-column:1/-1}\n #bench #compactNodes .selectorInline{grid-column:1/-1}\n #bench #compactNodes .selectorInline select{width:100%;max-width:none;margin:0}\n #bench .benchSetup{padding:11px 12px}\n #bench #setupHeadline{align-items:flex-start;gap:8px}\n #bench #setupHeadline p,#bench #setupHeadline .chip{font-size:12px}\n #bench #setupHeadline .chip{padding:5px 7px}\n #bench #dialSource{font-size:13px}\n #bench #dialUse,#bench #testTime{font-size:12px}\n #bench .phaseSteps{gap:12px}\n #bench .phaseSteps span{font-size:12px}\n #bench .benchGrid{min-height:0}\n}\n@media(max-width:675px){\n #bench .benchGrid{padding-block:10px 15px}\n #resultPane .dialMetrics{min-height:0;gap:8px}\n #resultPane #speedMetrics,#resultPane #speedMetrics.single{grid-template-rows:minmax(72px,auto) minmax(115px,auto)}\n #resultPane .single .dialCell b{font-size:20px}\n #resultPane .single canvas{height:40px;margin-top:6px}\n #bench .dialColumn .srow{margin-top:8px}\n #probeMetrics .dialCell>b{font-size:17px}\n #resultPane .packetTile{gap:6px}\n #bench .failCard{padding:16px;gap:6px}\n #bench .failCard h3{font-size:19px}\n #bench .failCard p{font-size:13px}\n #bench .repair button{flex:1 1 auto}\n #bench .speedWarning{font-size:12px}\n #bench .scopeLine{font-size:13px}\n #speedMetrics .stationValue{padding:6px 0}\n #speedMetrics .stationValue span{font-size:13px}\n #speedMetrics .stationValue b{font-size:16px!important}\n}\n@media(max-width:380px){\n #bench .modeToolbar{padding-inline:8px}\n #bench .phaseSteps{gap:7px}\n #bench .phaseSteps span{font-size:11.5px}\n #bench .modeToolbar :is(button,select,.checkline){font-size:12px;padding-inline:5px}\n #bench #dialLabel,#bench #dialUnit{margin-top:2px}\n #bench #dialUnit{min-height:16px}\n #resultPane .single .dialCell b{font-size:18px}\n #resultPane #speedMetrics .dialCell label{letter-spacing:0;font-size:11.5px}\n #resultPane #speedMetrics .dialCell small{font-size:11px;margin-left:2px}\n #resultPane #speedMetrics .dialCell p{font-size:11.5px}\n #resultPane .dialMetrics{gap:6px}\n #probeMetrics .dialCell>b{font-size:15px}\n #probeMetrics .sampleRow{font-size:11.5px}\n #probeMetrics .sampleRow b{font-size:13px}\n}\n@media(prefers-color-scheme:dark){\n #bench[data-stage=ready]{--tone:#c0d4e3;--wash:#223644;--wash2:#203744}\n #bench[data-stage=error]{--tone:#ffb7ae;--wash:#522f37;--wash2:#353041}\n #bench[data-stage=warn]{--tone:#ffcd90;--wash:#543e2d;--wash2:#382f2d}\n #bench[data-mode=full] #cost{color:#ffcb8c;background:#452e1d}\n #bench .attention,#probeMetrics .packetTile .row .attention{color:#ffc683}\n #speedMetrics .stationValue b{color:#cdb8ff}\n .ugshell .deviceActions [data-edit]{background:var(--soft)}\n}\n\n#bench #pingProgress{padding:0 0 5px}\n#resultPane #speedMetrics.plainSample{grid-template-rows:minmax(97px,auto) minmax(146px,auto) minmax(105px,auto)}\n#resultPane .singleFacts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center;gap:6px;grid-column:1/-1;padding:13px 14px;border:1px solid var(--line);border-radius:15px;background:var(--bg)}\n#resultPane .singleFacts>div{display:grid;gap:5px;text-align:center}\n#resultPane .singleFacts>div+div{border-left:1px solid var(--line)}\n#resultPane .singleFacts b{font-size:15px;letter-spacing:-.02em}\n#resultPane .singleFacts small{font-size:12px}\n#bench .phaseSteps .on{font-weight:650}\n#bench .dialCenter #dialLabel{max-width:68%;text-align:center}\n#bench[data-stage=error] #dialValue,#bench[data-stage=warn] #dialLabel{color:var(--tone)}\n@media(max-width:1050px){\n #resultPane #speedMetrics.plainSample{grid-template-rows:minmax(90px,auto) minmax(116px,auto) minmax(90px,auto)}\n #resultPane .singleFacts{padding:9px 5px;gap:2px}\n #resultPane .singleFacts b{font-size:13px}\n}\n@media(max-width:675px){\n #resultPane #speedMetrics.plainSample{grid-template-rows:minmax(72px,auto) minmax(90px,auto) minmax(72px,auto)}\n #resultPane .singleFacts{border-radius:11px}\n #resultPane .singleFacts b{font-size:12px}\n #resultPane .singleFacts small{font-size:11px}\n}\n\n", UGmarkup="<div class=\"ugshell\">\n<div class=\"mm\"><header class=\"head\"><div class=\"wrap headinner\">\n<div class=\"brand\"><div class=\"mark\" data-icon=\"shield\"></div><div><h1>宽带管家</h1><small>家庭网络 · iStoreOS</small></div></div>\n<nav aria-label=\"主要功能\"><button aria-current=\"page\" data-page=\"home\" data-icon=\"pulse\">上行监测</button><button data-page=\"usage\" data-icon=\"devices\">设备用量</button><button data-page=\"rules\" data-icon=\"sliders\">控速保护</button><button data-page=\"test\" data-icon=\"speed\">测速记录</button></nav>\n<span class=\"chip offline\"><i data-icon=\"eye\"></i><span id=\"topState\">正在连接</span></span>\n</div></header></div>\n<main class=\"wrap\">\n<div id=\"alert\" class=\"tip caution\" role=\"alert\" hidden></div><button id=\"retryState\" hidden class=\"textbtn\">重新读取状态</button>\n<div id=\"toast\" class=\"tip\" role=\"status\" hidden></div>\n<div class=\"tip caution\" id=\"trialBox\" hidden><div class=\"row\"><b id=\"trialText\"></b><div class=\"cluster\"><button class=\"action secondary\" id=\"revert\">立即恢复</button><button class=\"action\" id=\"persist\">确认保存</button></div></div><p id=\"trialHelp\"></p></div>\n<section id=\"home\" class=\"mm\"><div class=\"timeRow\"><span class=\"key sub\"><span data-icon=\"eye\" class=\"key\"></span><b id=\"stamp\">等待状态</b><span class=\"sep\">/</span><span id=\"origin\"></span></span><small><span id=\"currentDown\"></span></small></div>\n<div id=\"healthMessage\" class=\"notice\" role=\"status\" hidden></div>\n<div class=\"top\">\n<article class=\"hero\" aria-labelledby=\"current\">\n<div class=\"row\"><h2 class=\"key\" id=\"current\" data-icon=\"upload\">全家上行占用</h2><button id=\"peakToggle\" type=\"button\" aria-pressed=\"true\" title=\"切换秒级峰值\">峰值标记</button></div>\n<div id=\"range5\" class=\"seg\" role=\"group\" aria-label=\"曲线范围\"><button data-range=\"600\">10分钟</button><button data-range=\"3600\">1小时</button><button data-range=\"21600\">6小时</button><button data-range=\"86400\" aria-pressed=\"true\">24小时</button><button data-range=\"259200\">3天</button><button data-range=\"604800\">1周</button></div>\n<div class=\"metric\"><strong class=\"num score\" id=\"rate\">—</strong><span class=\"unit\">Mbps</span><small class=\"alt\" id=\"altUnit\"></small></div>\n<figure class=\"graph\" id=\"graph\" role=\"slider\" tabindex=\"0\" aria-label=\"上行速率，方向键逐个查看采样点\"><canvas id=\"plot\" aria-hidden=\"true\"></canvas><div id=\"tip\" class=\"tooltip\" hidden></div><p class=\"empty\" id=\"gap\" hidden>未取得新的采样，请先检查采集服务。</p></figure>\n<div class=\"stat\"><span><small id=\"avgLabel\">区间均速</small><b id=\"avg\" class=\"num\"></b></span><span><small id=\"peakLabel\">采样峰值</small><b class=\"num\" id=\"peak\"></b></span><span><small id=\"spanUsed\">24 小时上传</small><b id=\"chartBytes\"></b></span><span><small>动态保护</small><b id=\"guard5\">—</b></span></div><div class=\"curveFoot\"><p id=\"coverageNote\" class=\"coverNote\"></p><button type=\"button\" id=\"inspectPeak\" hidden>查峰值设备</button></div>\n</article>\n<aside aria-labelledby=\"resultTitle\"><div class=\"row\"><h2 id=\"resultTitle\">上次上行实测</h2><span id=\"upStatus\" class=\"badge caution\">待检测</span></div>\n<div><div class=\"metric measured\"><strong id=\"measured\" class=\"score num\">—</strong><span class=\"unit\">Mbps</span></div><p class=\"sub\" id=\"measuredInfo\">尚无上传测试</p></div>\n<p class=\"reason\"><b id=\"assessment\"></b><span id=\"evidence\"></span></p>\n<div class=\"op\"><button class=\"action\" id=\"quick\" data-icon=\"speed\" >测一次上行</button><button class=\"secondary\" id=\"seeUploads\">查看记录</button></div>\n</aside></div>\n<section class=\"strip\" id=\"policyStrip\" aria-label=\"本机上行限制\"><div class=\"block\"><small>基础上传上限</small><strong id=\"cap\" class=\"num\">—</strong></div><div class=\"block\"><small>距 1 小时保护线</small><strong id=\"today\" class=\"num\"></strong></div><div class=\"block\"><small id=\"what\">近 5 分钟设备占比</small><strong id=\"who\"></strong></div><button class=\"link\" data-page=\"rules\" data-icon=\"sliders\">看规则</button></section>\n<div class=\"lower\">\n<article><div class=\"row\"><button class=\"link rankLink\" data-page=\"usage\" id=\"whoLink\">谁在上传</button><select id=\"deviceBucket\" aria-label=\"谁在上传的统计范围\"></select></div>\n<div class=\"ranklist\" id=\"rank5\"></div><p id=\"devicesNote\" class=\"foot\"></p></article>\n<article><div class=\"row\"><h2>滚动上传量</h2><button class=\"link\" data-page=\"rules\">保护规则</button></div><div id=\"windows5\" class=\"bars\"></div><p id=\"spanNote\" class=\"foot\"></p></article>\n</div>\n\n<div class=\"viewMore\"><button id=\"how\" class=\"link\">怎样判断上行异常</button><button data-go=\"events\" class=\"link\">保护与测速动态</button></div>\n</section>\n<section id=\"usage\" hidden>\n<div class=\"row barhead\"><h2>设备用量</h2><div class=\"seg\" id=\"usubs\" aria-label=\"用量类型\"><button data-u=\"devices\">设备</button><button data-u=\"bills\">账期与协议</button><button data-u=\"history\">公网历史</button><button data-u=\"pc\">电脑程序</button><button data-u=\"events\">动态</button></div></div>\n<div id=\"devices\" class=\"usection\">\n<article class=\"box\">\n<div class=\"row deviceTop\"><div><h2>设备流量排行</h2><p id=\"devSummary\" class=\"subhead\"></p></div>\n<div class=\"deviceTools\"><select id=\"devPeriod\" aria-label=\"设备统计范围\"></select><select id=\"devSort\" aria-label=\"设备排序\"><option value=\"tx\">上传最多</option><option value=\"rx\">下载最多</option><option value=\"all\">总量最多</option><option value=\"peak\">上传峰值</option></select></div></div>\n<div id=\"devPicked\" class=\"tip\" hidden></div>\n<div id=\"deviceRows\"></div><div class=\"tip\">设备账和公网口径不同。仅对有明确局域网身份的设备执行单机限制。峰值取约 30 秒的最高采样均速。分钟账保留 14 天，小时账保留 180 天，日账保留一年。</div>\n</article>\n</div>\n<div id=\"bills\" class=\"usection\" hidden><article class=\"box\"><div class=\"row\"><h2>账期用量</h2><select id=\"period\" aria-label=\"设备账期\"></select></div>\n<div class=\"subhead\" id=\"monthText\"></div><div class=\"rank\" id=\"rank\"></div><div class=\"srow\"><span class=\"small\" id=\"pctPC\"></span><button class=\"textbtn\" id=\"exportBill\">导出账单</button></div></article>\n\n<article class=\"box spaced\"><div class=\"row\"><h2>地址族和协议</h2><select id=\"protocolDevice\" aria-label=\"协议统计设备\"></select></div>\n<div id=\"protocolRows\"></div><p class=\"small spaced-sm\">协议按连接和端口分类，不能精确区分加密应用。账期与流量数据库沿用带宽监控。</p>\n<div class=\"srow\"><a class=\"textbtn\" href=\"/cgi-bin/luci/admin/services/nlbw/config\">账期与采集设置</a><a class=\"textbtn\" href=\"/cgi-bin/luci/admin/services/nlbw/backup\">原始账本备份与恢复</a></div></article></div>\n<div id=\"history\" class=\"usection\" hidden>\n<article class=\"box\"><div class=\"row\"><h2>公网趋势</h2><div class=\"seg\" id=\"gran\"><button data-g=\"0\" aria-pressed=\"true\">24 小时</button><button data-g=\"1\" aria-pressed=\"false\">实时速率</button></div></div>\n<div class=\"row\"><h2 id=\"curveTitle\">每小时公网流量</h2><div class=\"legend\"><span><i></i>上传</span><span><i style=\"--color:#6486c9\"></i>下载</span></div></div>\n<div class=\"chart\" id=\"wan\" tabindex=\"0\" role=\"slider\" aria-label=\"按小时查看流量，左右键切换\" aria-valuemin=\"1\"></div>\n<div class=\"caption\" id=\"point\" aria-live=\"polite\"></div><div id=\"windowTotals\" class=\"totals\"></div>\n<div class=\"srow\"><button class=\"textbtn\" id=\"exportMinutes\">导出近 24 小时分钟数据</button><button class=\"textbtn\" id=\"dailyCsv\">导出日账</button></div>\n</article><div class=\"spaced\"></div>\n<div class=\"box\"><div class=\"row\"><h2>公网每日趋势</h2><select id=\"span\" aria-label=\"历史范围\"><option value=\"7\">7 天</option><option selected value=\"30\">30 天</option><option value=\"90\">90 天</option><option value=\"365\">一年</option></select></div>\n<div id=\"histBody\"></div></div>\n</div>\n<div id=\"pc\" class=\"usection\" hidden>\n<article class=\"box\"><div class=\"row\"><h2>电脑用量同步</h2><button id=\"pairBtn\" class=\"action\">配对新电脑</button></div>\n<p class=\"plain\">仅用于区分 Windows 程序的发送量。无需电脑助手也能正常监测和保护上行。</p>\n<details class=\"spaced-sm\"><summary>安装前先了解适用范围</summary><p class=\"plain\">支持 Windows 10 22H2 / 11 x64、.NET Framework 4.8 和 Windows 网络用量记录。电脑与路由器须在同一 IPv4 家庭局域网，管理页需启用 HTTPS。首次授权后每 30 分钟同步，未连接已配对的网关时不提交。</p><p class=\"plain\">只发送七类程序的每日发送量及每小时合计。不上送聊天、文件、网址或原始进程名。默认从配对当天开始，可选补导过去 7 天。每台电脑独立保留最近 90 个有数据的日期。更换路由器、管理证书或 HTTPS 端口后须重新配对。卸载使用 Windows 的已安装应用。</p></details>\n<div class=\"srow\"><select id=\"pcDevice\" aria-label=\"电脑账本\"></select><button class=\"textbtn\" id=\"forgetPC\" hidden>撤销并移除该电脑记录</button></div><p id=\"pcState\" class=\"small spaced-sm\"></p></article>\n<div class=\"spaced\"></div>\n<div class=\"box\"><div class=\"row\"><h2 id=\"pcHeading\">电脑应用统计</h2><button class=\"textbtn\" id=\"pcReload\">重新读取</button></div>\n<p id=\"pcNote\" class=\"plain\"></p><div id=\"pcChartWrap\" hidden><div class=\"series legend spaced-sm\"><span><i></i>语言服务</span><span><i style=\"--color:#6486c9\"></i>Codex 桌面</span><span><i style=\"--color:#9caeb7\"></i>其他</span></div>\n<div id=\"daily\" class=\"chart\" tabindex=\"0\" role=\"slider\" aria-label=\"选择电脑记账日期\" aria-valuemin=\"1\"></div><div class=\"caption\" id=\"dailyPoint\"></div>\n<div class=\"rank\" id=\"apps\"></div><div id=\"pcSummary\" class=\"tip\"></div></div>\n<div class=\"tip caution\">程序用量来自配套工具按需同步的 Windows 日账，可能包含内网流量。不会用于扣减公网额度。各程序分组仅供分析，不表示正在限速。</div></div>\n</div>\n<div id=\"events\" class=\"usection box\" hidden><div class=\"row\"><h2>保护与测速记录</h2><button id=\"reloadEvents\" class=\"textbtn\">刷新</button></div><div id=\"eventRows\"></div></div>\n</section>\n<section id=\"test\" hidden>\n<div class=\"row barhead\"><div><h2>网络测速</h2><p class=\"small\">路由器发起 · 手动测试 · 计入公网用量</p></div><span class=\"chip offline\" id=\"testTag\"></span></div>\n<article class=\"box bench\" id=\"bench\" data-stage=\"up\">\n<div class=\"benchHead\"><div class=\"seg\" id=\"testModes\" role=\"group\" aria-label=\"测速模式\"><button data-t=\"0\">线路体检</button><button data-t=\"1\">小流量测速</button><button data-t=\"2\">完整测速</button></div><button id=\"jumpHistory\" class=\"textbtn\">查看上传趋势</button></div>\n<div class=\"modeToolbar\" id=\"probeOptions\" hidden>\n<select id=\"family\" aria-label=\"体检网络\"><option value=\"both\">IPv4 + IPv6</option><option value=\"v4\">仅 IPv4</option><option value=\"v6\">仅 IPv6</option></select>\n<select id=\"depth\" aria-label=\"体检轮次\"><option value=\"fast\">快速 · 2 次</option><option value=\"standard\" selected>标准 · 4 次</option><option value=\"deep\">深入 · 8 次</option></select>\n<span class=\"scopeLine\" id=\"probeScope\"></span><button type=\"button\" id=\"aboutProbe\" class=\"textbtn\">体检说明</button></div>\n<div class=\"modeToolbar\" id=\"fullOptions\" hidden>\n<select id=\"fullRoute\" aria-label=\"完整测速路径\"><option value=\"wan\">绑定 WAN 地址</option><option value=\"system\">系统默认路径</option></select>\n<button class=\"stationChoice\" id=\"selectFull\" aria-haspopup=\"dialog\" aria-label=\"选择完整测速节点\"></button>\n<select id=\"node\" aria-label=\"完整测速节点\" hidden></select>\n<button type=\"button\" id=\"directoryRefresh\" class=\"textbtn\">刷新节点</button><button type=\"button\" id=\"directoryPing\" class=\"textbtn\">测延迟</button>\n<label class=\"checkline\" title=\"本次临时调高下载上限，结束后自动恢复\"><input type=\"checkbox\" id=\"cal\">单次校准</label></div>\n<div class=\"modeToolbar\" id=\"compactNodes\">\n<label class=\"accessOnly\" for=\"benchDirection\">测速方向</label>\n<select id=\"benchDirection\"><option value=\"up\">只测上传</option><option value=\"down\">只测下载</option><option value=\"both\">双向测速</option></select>\n<button class=\"stationChoice\" id=\"selectDown\" aria-haspopup=\"dialog\" aria-label=\"选择下载镜像\"></button><button class=\"stationChoice\" id=\"selectUp\" aria-label=\"选择上传节点\" aria-haspopup=\"dialog\"></button>\n<label id=\"sampleLine\" class=\"selectorInline\"><span class=\"accessOnly\">样本规格</span><select id=\"profile\"><option value=\"normal\">自适应短测</option><option value=\"micro\">微量预检 · 256 KiB</option><option value=\"compare\">双站对比 · 共 1 MiB</option></select></label><label id=\"secondLine\" class=\"selectorInline\" hidden><span class=\"accessOnly\">对照站</span><select id=\"secondNode\"></select></label><button class=\"textbtn\" id=\"latencyQuick\">测延迟</button>\n</div>\n<div class=\"tip caution\" id=\"calInfo\" hidden></div>\n<div class=\"benchGrid\"><div class=\"dialColumn\">\n<div class=\"phaseSteps\" id=\"steps\"></div>\n<div id=\"dialWrap\"><canvas id=\"dial\" aria-hidden=\"true\"></canvas><div class=\"dialCenter\"><strong id=\"dialValue\">—</strong><span id=\"dialUnit\">Mbps</span><div id=\"dialAlt\"></div><b id=\"dialLabel\">准备就绪</b></div></div>\n<p id=\"dialSource\"></p><p id=\"dialUse\" class=\"small\"></p>\n<div class=\"srow\"><button class=\"action\" id=\"run\"><i data-icon=\"speed\"></i>开始体检</button><button class=\"action secondary\" id=\"cancel\" hidden>停止测试</button><span class=\"small\" id=\"testTime\"></span></div>\n</div><div id=\"resultPane\">\n<div id=\"probeMetrics\" class=\"dialMetrics\" hidden></div>\n<div id=\"errorPane\" hidden role=\"status\"></div>\n<div id=\"speedMetrics\" class=\"dialMetrics\">\n<div class=\"dialCell latency\"><label id=\"pingName\">公网 IPv4 延迟</label><div><b id=\"meterPing\">—</b><small>ms</small></div></div>\n<div class=\"dialCell jitter\"><label id=\"jitterName\">抖动</label><div><b id=\"meterJitter\">—</b><small>ms</small></div></div>\n<div class=\"dialCell rdown\" id=\"cellDown\"><div class=\"row\"><label>下载</label><span id=\"tagDown\"></span></div><div><b id=\"meterDown\">—</b><small>Mbps</small></div><p id=\"convertDown\"></p><canvas id=\"lineDown\" aria-hidden=\"true\"></canvas></div>\n<div class=\"dialCell rup\" id=\"cellUp\"><div class=\"row\"><label>上传</label><span id=\"tagUp\"></span></div><div><b id=\"meterUp\">—</b><small>Mbps</small></div><p id=\"convertUp\"></p><canvas id=\"lineUp\" aria-hidden=\"true\"></canvas></div>\n<div class=\"singleFacts\" id=\"singleFacts\" hidden></div><div class=\"dialCell dualResult\" id=\"compareMetrics\" hidden></div>\n</div><p class=\"speedWarning\" id=\"partialResult\" role=\"status\" hidden></p></div></div>\n<div class=\"benchSetup\"><div id=\"setupHeadline\"><div><p id=\"testDesc\" class=\"small\"></p><p id=\"directoryState\" class=\"small\" aria-live=\"polite\" hidden></p></div><span id=\"cost\" class=\"chip\"></span></div>\n<p id=\"pingProgress\" class=\"small\" hidden></p><div id=\"smallOptions\" hidden>\n\n<div class=\"destinations\"><div id=\"downloadOptions\">\n<small id=\"mirrorCount\" hidden></small>\n<select id=\"mirror\" aria-label=\"下载镜像\" hidden></select>\n<p id=\"mirrorHelp\" class=\"small\"></p>\n</div>\n<div id=\"uploadOptions\">\n<select id=\"upNode\" aria-label=\"上传站\" hidden></select>\n\n<p class=\"small spaced-sm\" id=\"regionHint\"></p></div>\n</div><p class=\"small\" id=\"smallBudget\" aria-live=\"polite\"></p>\n</div>\n</div>\n</article>\n<article class=\"box statsBox\" id=\"trendCard\"><div class=\"row\"><h2>上传能力历史</h2><button id=\"exportTests\" class=\"textbtn\">导出检测报告</button></div>\n<div class=\"histTools\">\n<div class=\"seg\" id=\"filterRange\" role=\"group\" aria-label=\"历史日期\"><button data-hspan=\"1\">24小时</button><button data-hspan=\"3\">3天</button><button data-hspan=\"7\">1周</button><button data-hspan=\"30\">30天</button><button data-hspan=\"0\">已加载全部</button></div>\n<select id=\"historyKind\" aria-label=\"测速类型\"><option value=\"normal\">常规短测</option><option value=\"micro\">微量预检</option><option value=\"compare\">双站对比</option><option value=\"full\">完整测速</option></select><select id=\"historyHost\" aria-label=\"历史上传站\"></select></div>\n<div id=\"upHistory\"><div id=\"historyStats\"></div><div id=\"historyVisual\" role=\"slider\" tabindex=\"0\" aria-label=\"上行历史，方向键切换记录\"><canvas id=\"historyCanvas\" aria-hidden=\"true\"></canvas></div><div id=\"historyFocus\"></div><p id=\"historyHint\" class=\"small\"></p></div><p id=\"reference\" class=\"small spaced-sm\"></p><div class=\"row\"><button id=\"chooseRef\" class=\"textbtn\">设定健康参考</button><button id=\"clearRef\" class=\"textbtn\">清除参考</button></div>\n</article>\n<div class=\"two equal spaced\"><article class=\"box\"><div id=\"result\"></div></article><article class=\"box\">\n<div id=\"recentMirrors\" hidden>\n<div class=\"row\"><h2>最近的镜像测速</h2><small>按测试时间排列</small></div>\n<div id=\"recentSites\"></div><p class=\"small\" id=\"recentNote\"></p>\n<div class=\"line\"></div></div>\n<div class=\"row\"><h2>千兆升级检查</h2><button class=\"textbtn\" data-page=\"rules\">套餐设置 →</button></div>\n<div id=\"upgrade\" class=\"probe\"></div><div id=\"calSuggestion\" class=\"tip\"></div><p class=\"plain\">校准只临时提高下载队列上限，上传保护保留。测完自动恢复，不会改写原 SQM 设置。线路是否达标需结合有线复测和不同节点判断。</p>\n</article></div>\n<div class=\"box spaced\"><div class=\"row\"><h2>测速历史</h2><button id=\"reloadTests\" class=\"textbtn\">刷新</button></div><div id=\"testLog\"></div><button class=\"textbtn\" id=\"moreTests\" hidden>加载更早记录</button></div>\n</section>\n<section id=\"rules\" hidden>\n<article class=\"box statsBox\"><div class=\"row\"><h2>全家基础带宽</h2><span id=\"sqmState\" class=\"chip\"></span></div>\n<p id=\"sqmRead\" class=\"plain\"></p><div class=\"numbers\"><label class=\"lab\">下载上限 Mbps<input id=\"sqmDown\" type=\"number\" min=\"0.5\" max=\"10000\" step=\"0.1\"></label><label class=\"lab\">上传上限 Mbps<input id=\"sqmUp\" type=\"number\" min=\"0.5\" max=\"10000\" step=\"0.1\"></label></div>\n<p class=\"small\">先试用 60 秒。试用只改变队列速率，点确认才保存到 SQM。超时、断线、看门狗异常或触发保护时自动请求恢复。</p>\n<div class=\"srow\"><a href=\"/cgi-bin/luci/admin/network/sqm\" class=\"textbtn\">SQM 高级设置</a><button class=\"action\" id=\"tryRates\">试用新上限</button></div></article>\n<div class=\"row barhead\"><h2>自动上行保护</h2><div class=\"cluster\"><button class=\"action secondary\" id=\"reset\">载入推荐值</button><button class=\"action\" id=\"commit\">保存并应用</button></div></div>\n<div class=\"two equal\">\n<article class=\"box\"><div class=\"row\"><h2>用量门槛</h2><label class=\"checkline\"><input type=\"checkbox\" id=\"enabled\">自动限速</label></div><p class=\"subhead\">向前滚动计算，跨午夜保留记录。关掉自动限速后继续统计。</p>\n<div id=\"ranges\"></div><div id=\"prediction\" class=\"tip\"></div>\n<div class=\"row spaced\"><label class=\"lab\">连续 7 天提醒（GB）<input id=\"week\" type=\"number\" min=\"20\" max=\"5000\"></label><label class=\"lab\">恢复观察（分钟）<input id=\"cooldown\" type=\"number\" min=\"2\" max=\"60\"></label></div>\n<p class=\"plain\" id=\"recoveryText\"></p>\n</article>\n<article class=\"box\"><div class=\"row\"><h2>触发后怎么办</h2><div id=\"strict\" class=\"seg\"><button data-s=\"0\">优先保体验</button><button data-s=\"1\">严格限全家</button></div></div>\n<div id=\"policy\"></div><p id=\"ruleTip\" class=\"tip\"></p>\n<p class=\"plain\">建议平时以 20 GB 为使用目标。以下是 40 GB 繁忙日的参考分配，可共享，不会逐台断网。</p>\n<div class=\"budget\"><div><small>主力电脑</small><b>28 GB</b></div><div><small>NAS</small><b>6 GB</b></div><div><small>手机平板</small><b>2 GB</b></div><div><small>公用余量</small><b>4 GB</b></div></div>\n</article></div>\n<article class=\"box spaced\"><h2>套餐和各档速率</h2><p class=\"subhead\">单位 Mbps。套餐数值用于比较与校准建议，不直接改写 SQM 速率。单机速率是上限，实际值还受线路和其他流量影响。</p>\n<div class=\"numbers\" id=\"caps\"></div><div class=\"srow\"><button class=\"action secondary\" id=\"undo\">放弃本次编辑</button><button class=\"action\" id=\"commit2\">保存并应用</button></div></article>\n<div class=\"box spaced\"><div class=\"row\"><div><h2>需要恢复正常带宽？</h2><p class=\"subhead\">立即撤销本插件临时规则并切换为仅统计。会保留原有 SQM 以及历史记录。</p></div><button class=\"action danger\" id=\"release\">关闭自动限速</button></div></div>\n</section>\n<footer class=\"row\"><span id=\"version\"></span><span>GB 为十进制用量 · Mbps 为速率</span></footer>\n</main>\n<dialog id=\"modal\"><div class=\"row\"><h2 id=\"modalTitle\"></h2><button class=\"textbtn\" id=\"close\" aria-label=\"关闭\">关闭</button></div><div id=\"body\"></div><div class=\"srow\"><span class=\"small\" id=\"dialogNotice\"></span><button id=\"confirm\" class=\"action\">确认</button></div></dialog>\n</div>\n";
return view.extend({
 handleSave:null,handleSaveApply:null,handleReset:null,
 render:function(){
 const host=document.createElement('div'), root=host.attachShadow({mode:'open'}), style=document.createElement('style');
 style.textContent=UGcss;root.appendChild(style);
 const mount=document.createElement('div');mount.innerHTML=UGmarkup;root.appendChild(mount);
 const $=id=>root.getElementById(id);
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(id,s)=>$(id).textContent=String(s);
 const html=(id,s)=>$(id).innerHTML=s;
 const fmt=x=>Number(x||0).toFixed(2);
 const gb=x=>fmt((+x||0)/1e9);
 const size=n=>n==null?'—':n>=1e9?gb(n)+' GB':n>=1e6?fmt(n/1e6)+' MB':n>=1e3?fmt(n/1e3)+' KB':Math.round(n)+' B';
 const rate=v=>v==null?'未知':(+v/1000)+' Mbps';
 const link=v=>!v?'未连接':v>=1000?(v/1000)+' Gbps':v+' Mbps';
 const join=a=>a.filter(Boolean).join(' · '),sum=a=>a.reduce((t,n)=>t+(n||0),0);
 const timeFull=s=>{
  const z=Number(D?.timezone??800),offset=(Math.trunc(z/100)*60+z%100)*60;
  return new Date((Number(s)+offset)*1000).toISOString().slice(0,19).replace('T',' ')
 };
 const ts=s=>timeFull(s).slice(5);
 const msg=e=>String(e&&e.message||e||'未知错误').slice(0,220);
 const blank=s=>'<p class="plain">'+esc(s)+'</p>';
 const icon={
shield:'M12 2 3.5 5v6c0 5 3.1 8.6 8.5 11 5.4-2.4 8.5-6 8.5-11V5L12 2Zm0 14V7m-3.5 3.5L12 7l3.5 3.5',
home:'M3 4h7v7H3ZM14 4h7v4h-7ZM3 15h7v5H3ZM14 12h7v8h-7Z',
chart:'M4 4v16h17M9 16v-5m5 5V5m5 11V9',
speed:'M4 18a10 10 0 1 1 16 0H4ZM12 15l5-7M6 11l1 1m5-6v1m5 5 1-1',
sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm6 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
screen:'M3 4h18v13H3ZM12 17v3m-4 0h8',
server:'M4 3h16v7H4ZM4 14h16v7H4ZM7 6.5h1m-1 11h1',
devices:'M3 4h12v16H3ZM18 7h3v13h-3M8 17h2',
network:'M9 3h6v6H9Zm3 6v4M5 16v-3h14v3M2 16h6v5H2Zm14 0h6v5h-6Z',
pulse:'M2 12h5l3-8 4 16 3-8h5',
upload:'M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5',
node:'M5 5h14v14H5ZM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9Z'};
const symbol=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon[k]+'"/></svg>';

 root.querySelectorAll('[data-icon]').forEach(i=>i.insertAdjacentHTML('afterbegin',symbol(i.dataset.icon)));
 let D=null,pc=[],tab='home',sub='devices',grain=0,testKind=1,strict=0,editing=false,month='',prior=[],busy=false,refreshId=0,noticeTimer,seenTest=0,activeDialog=null;
 const slots={wan:{i:23,follow:true},daily:{i:0}};
 function show(id,yes){$(id).hidden=!yes}
 function mark(id,key,value){for(const b of $(id).querySelectorAll('button[data-'+key+']'))b.setAttribute('aria-pressed',String(value)===b.dataset[key])}
 function onButtons(id,key,fn){for(const b of $(id).querySelectorAll('button[data-'+key+']'))b.onclick=()=>fn(b.dataset[key])}
 function notify(message,error=false){
   clearTimeout(noticeTimer);text('toast',message);$('toast').className='tip'+(error?' error':'');show('toast',true);
   noticeTimer=setTimeout(()=>show('toast',false),error?14000:5600);
 }
 function check(r){if(!r||!r.ok)throw new Error(r&&r.error||'路由器没有返回数据');return r.data}
 async function history(t,x){return check(await UGhistory(JSON.stringify(Object.assign({tab:t},x||{}))))}
 async function control(action,payload,info){
    if(busy)throw new Error('正在处理上一次操作');busy=true;
    try{
        check(await UGcontrol(action,JSON.stringify(payload||{})));if(info)notify(info);
        await refresh(true);return true
    }catch(e){notify(msg(e),true);throw e}finally{busy=false}
 }
 function modal(title,markup,btn,fn){
    text('modalTitle',title);html('body',markup);text('confirm',btn||'关闭');text('dialogNotice','');
    activeDialog=fn;$('modal').showModal()
 }
 $('close').onclick=()=>$('modal').close();
 $('confirm').onclick=async()=>{
    $('confirm').disabled=true;
    try{if(activeDialog&&await activeDialog()===false)return;$('modal').close()}
    catch(e){text('dialogNotice',msg(e))}
    finally{$('confirm').disabled=false}
 };
 function page(x){
    tab=x;for(const s of root.querySelectorAll('main>section'))s.hidden=s.id!==x;
    for(const b of root.querySelectorAll('nav button')){if(b.dataset.page===x)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
    if(D){if(x==='home')home();if(x==='usage')usage(sub);if(x==='test'){tests(testKind);testLog();syncMeter()}else{clearTimeout(meterTimer);stopAnimation()}if(x==='rules'){if(!editing)loadRules();showSqm();rulesData()}}
    if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'})
 }
 root.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));
 root.querySelector('[data-go="events"]').onclick=()=>{sub='events';page('usage')};
 function tieChart(id){
    const node=$(id),state=slots[id];
    const locate=e=>{if(!state.rows||!state.rows.length)return;state.follow=false;select(id,Math.floor((e.clientX-node.getBoundingClientRect().left-state.left)/state.dx))};
    node.onpointerdown=locate;node.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)locate(e)};
    node.onkeydown=e=>{if(!state.rows)return;const keys={Home:0,End:state.rows.length-1,ArrowLeft:state.i-1,ArrowRight:state.i+1};
      if(e.key in keys){e.preventDefault();state.follow=e.key==='End';select(id,keys[e.key])}};
    new ResizeObserver(()=>{if(D&&node.clientWidth)draw(id)}).observe(node);
 }
 function draw(id){
   const node=$(id),w=node.clientWidth,h=node.clientHeight;
   if(!w||!D)return;
   const state=slots[id],app=id==='daily',live=!app&&grain===1;
   const list=app?pc.map(v=>[v.day,v.parts[0]/1e9,v.parts[1]/1e9,(v.gb-v.parts[0]-v.parts[1])/1e9]):
        live?D.rateGraph.filter(s=>s[1]!=null&&s[2]!=null).map(s=>[ts(s[0]).slice(-8),s[1],s[2]]):D.graph.map(v=>[v[0]+':00',v[1]/1e9,v[2]/1e9,v[3]]);
   const n=list.length;if(!n)return;state.rows=list;
   const l=w<440?31:40,b=h-28,dx=(w-l-12)/n;
   state.left=l;state.dx=dx;
   const peak=Math.max(.001,...list.map(v=>app?sum(v.slice(1)):Math.max(v[1],v[2])));
   const scale=peak<1?.1:peak<5?.5:peak<50?5:20;
   const high=Math.ceil(peak/scale)*scale;
   const y=x=>b-(b-22)*x/high,xx=i=>l+dx*(i+.5);
   let svg='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><text x="1" y="11">'+(live?'Mbps':'GB')+'</text>';
   for(let i=0;i<4;i++){const value=i*high/3;svg+='<path d="M'+l+' '+y(value)+' H'+(w-12)+'" stroke="#dfe7ed" stroke-dasharray="4 3"/><text x="'+(l-5)+'" y="'+(y(value)+4)+'" text-anchor="end">'+Number(value.toFixed(high<1?2:1))+'</text>'}
   svg+='<rect id="'+id+'Band" fill="#d7ede8" rx="2" y="17" height="'+(b-17)+'" width="'+Math.max(dx,2)+'"/>';
   const line=[];list.forEach((v,i)=>{
      let accum=0,x=xx(i);let bw=Math.max(1,Math.min(50,dx*.67));
      (app?v.slice(1):[v[1]]).forEach((num,k)=>{
       const old=accum;accum+=num;
       svg+='<rect x="'+(x-bw/2)+'" y="'+y(accum)+'" width="'+bw+'" height="'+Math.max(0,y(old)-y(accum))+'" rx="1.5" fill="'+['#078374','#6486c9','#98abb9'][k]+'"/>'
      });
      if(!app)line.push(x+','+y(v[2]));
      let step=Math.max(1,Math.ceil(list.length/(w<410?4:6)));
      if(i%step===0 && (i===0||x<w-26)){
        const label=app?v[0].slice(-5):live?v[0].slice(0,5):v[0].slice(-5);
        svg+='<text x="'+(i?x:l)+'" y="'+(h-7)+'" text-anchor="'+(i?'middle':'start')+'">'+esc(label)+'</text>'
      }
   });
   if(line.length)svg+='<polyline fill="none" stroke="#6280c1" stroke-width="2.25" stroke-linejoin="round" points="'+line.join(' ')+'"/>';
   if(line.length&&line.length<30)svg+=line.map(v=>{const z=v.split(',');return '<circle cx="'+z[0]+'" cy="'+z[1]+'" r="2.4" fill="white" stroke="#6486c9" stroke-width="1.3"/>'}).join('');
   node.innerHTML=svg+'</svg>';node.setAttribute('aria-valuemax',n);
   select(id,state.follow?n-1:state.i);
 }
 function select(id,i){
   const s=slots[id];s.i=Math.max(0,Math.min(i,s.rows.length-1));const v=s.rows[s.i];$(id+'Band').setAttribute('x',s.left+s.dx*s.i);
   const el=id==='daily'?'dailyPoint':'point';
   if(id==='daily'){
     const names=['语言服务','Codex 桌面','codex.exe','Antigravity','Node.js','Edge','其他'];
     const item=pc[s.i];const bars=item.parts.map((value,k)=>[names[k],value,'node']).sort((a,b)=>b[1]-a[1]);
     html(el,'<b>'+esc(item.day)+'</b><span>电脑发送 '+size(item.gb)+'</span><span class="teal">最多 · '+esc(bars[0][0])+'</span>');
     ranks('apps',bars,item.gb)
   }else{
     let f=n=>grain?fmt(n)+' Mbps':size(n*1e9);
     html(el,'<span class="time">'+esc(v[0])+'</span>'+(!grain&&!v[3]?'<span>该时段缺少记录</span>':'<span>上传 <b class="teal">'+f(v[1])+'</b></span><span>下载 <b class="blue">'+f(v[2])+'</b></span>'+(!grain&&v[3]<3480?'<span class="small">部分时段</span>':'')))
   }
   $(id).setAttribute('aria-valuenow',s.i+1);$(id).setAttribute('aria-valuetext',$(el).textContent)
 }
 tieChart('wan');tieChart('daily');
 onButtons('gran','g',v=>{grain=+v;slots.wan.follow=true;mark('gran','g',grain);text('curveTitle',grain?'实时公网速率 · Mbps':'每小时公网流量');draw('wan')});
 function ranks(el,rows,max){
   html(el,rows.map(([label,val,img],i)=>'<div class="rankRow"><span title="'+esc(label)+'" class="listname">'+symbol(img)+esc(label)+'</span><div class="track"><i style="--color:'+['#087f70','#6388c9','#8296ac','#96aab8'][Math.min(i,3)]+';width:'+Math.max(0,Math.min(100,100*val/Math.max(1,max)))+'%"></i></div><b>'+size(val)+'</b></div>').join('')||blank('等待设备记录'))
 }
 function months(){
   const rows=month?prior:D.devices;const count=sum(rows.map(r=>r.tx));const opts=D.months;
   if($('period').dataset.saved!==opts.join(',')){
    html('period',opts.map((k,i)=>'<option value="'+(i?esc(k):'')+'">'+esc(k.slice(0,7))+'</option>').join(''));
    $('period').dataset.saved=opts.join(',');$('period').value=month;
   }
   text('monthText','设备月账 · 共 '+size(count)+'，含 IPv4 和 IPv6');
   let bars=rows.slice(0,4).map(r=>[r.name||r.ip,r.tx,/电脑|pc/i.test(r.name)?'screen':/nas/i.test(r.name)?'server':'devices']);
   if(rows.length>4)bars.push(['其余设备',sum(rows.slice(4).map(v=>v.tx)),'network']);
   ranks('rank',bars,count);
   text('pctPC',rows.length?rows[0].name+'占 '+(rows[0].tx*100/Math.max(1,count)).toFixed(1)+'%':'暂无设备')
 }
 $('period').onchange=async()=>{
   const m=$('period').value;try{const a=m?await history('month',{period:m}):[];if($('period').value===m){month=m;prior=a;months();await protocols(true)}}
   catch(e){notify(msg(e),true);$('period').value=month}
 };
 function events(id,a){html(id,a.map(r=>'<div class="logline"><small>'+ts(r.ts)+'</small><span class="teal">'+esc(r.kind)+'</span><span>'+esc(r.detail)+'</span></div>').join('')||blank('暂时没有记录'))}
 function infoPair(k,v){return '<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>'}
 let seconds=86400,points=[],active=-1,lastRead=0,stale=false,quickTimer,trialTimer,renderPlan=false;
const unit=v=>Number.isFinite(v)?Number(v).toFixed(2)+' Mbps':'—';

const off=()=>!D||stale||!D.online||!D.sample_ok;
const offDevices=()=>!D||stale||D.deviceError||D.now-(D.device_time||0)>100;
const humanAge=(n)=>n<0?'时钟待核对':n<60?'刚刚':n<3600?Math.floor(n/60)+' 分钟前':n<86400?Math.floor(n/3600)+' 小时前':Math.floor(n/86400)+' 天前';
const serverName=t=>t.up_name||(t.kind==='full'?t.server:'昆山杜克大学');
const stampTime=()=>D.now+Math.max(0,(performance.now()-lastRead)/1000);
function sortedRows(key){
 if(offDevices())return [];
 return D.devices.filter(d=>d[key]>0).map(d=>({n:d.name||'未识别设备',v:d[key],mac:d.mac})).sort((a,b)=>b.v-a.v)
}
function showBudget(){
 const c=D.cfg,a=D.amount;
 html('windows5',stale?blank('等待采集恢复。'):[0,1,2,3].map(i=>{
   const x=a[i]/1e9,max=[c.hour,c.six,c.budget,c.week][i],hot=x>=[c.hour,c.six,c.day,c.week][i];
   const coverage=D.coverage[i]<[60,360,1440,10080][i]*.97?' · 部分':'';
   return '<button type="button" data-window="'+[3600,21600,86400,604800][i]+'" aria-pressed="'+(seconds===[3600,21600,86400,604800][i])+'" class="spanline'+(hot?' hot':'')+'"><span class="labels"><span>近 '+['1 小时','6 小时','24 小时','7 天'][i]+(i===3?' · 仅提醒':'')+coverage+'</span><span><b class="num '+(hot?'over':'')+'">'+fmt(x)+'</b><small> / '+max+' GB</small></span></span><span class="track"><i style="width:'+Math.min(100,x/max*100)+'%"></i>'+(i===2?'<em style="left:'+100*c.day/c.budget+'%"></em>':'')+'</span></button>'
 }).join(''));
 const rem=[c.hour,c.six,c.day,c.budget].map((v,i)=>v-a[Math.min(2,i)]/1e9);
 text('spanNote',stale?'旧统计不代表现在的用量。':'24 小时 '+c.day+' GB 进入三级，'+c.budget+' GB 紧急保护。7 天已记录 '+progressText(D.coverage[3]*60)+'。点各行查看对应曲线。');
 if(stale||!D.online||D.problem||!D.cfg.enabled)return;
 const last=(D.rateGraph||[]).slice(-12).filter(v=>v[1]!=null);
 if(last.length<10||sum(last.map(v=>v[1]))/last.length<.5)return;
 const avg=sum(last.map(v=>v[1]))/last.length;
 const choices=rem.map((v,i)=>({time:v*8000/avg,i})).filter(x=>x.i+1>D.stage&&x.time>0&&x.time<7200);
 if(choices.length){
   const x=choices.sort((a,b)=>a.time-b.time)[0];
   text('spanNote',$('spanNote').textContent+' 按最近一分钟速率、不扣除滚出窗口的旧量，最快约 '+Math.max(1,Math.ceil(x.time/60))+' 分钟触及'+['一级','二级','三级','紧急'][x.i]+'线。')
 }
}
function quickState(){
 clearTimeout(quickTimer);if(!D||!host.isConnected||tab!=='home')return;
 const rest=Math.max(0,Math.ceil((D.last_test_time||D.last[0]?.ended||0)+15-stampTime()));
 $('quick').disabled=!!(off()||D.trial||(!D.testing&&rest));
 html('quick',symbol('speed')+(D.testing?'查看测试进度':rest?rest+' 秒后可再测':'测一次上行'));
 if(rest)quickTimer=setTimeout(quickState,1000)
}
function home(){
 if(!D)return;
 const p=D.plan||{},limit=D.hardware.upload,t=D.last_upload,b=D.diagnosis||{},waiting=off();
 text('stamp',D.ts_text);text('origin',stale?'采集已过期':D.online?'约 5 秒采样':'公网离线');text('currentDown',waiting?'下载 —':'下载 '+unit(D.down));
 text('rate',waiting?'—':fmt(D.up));text('altUnit',waiting?'等待采集':'约 '+fmt(D.up/8)+' MB/s');
 const label=stale||!D.online?'未知':!D.cfg.enabled?'仅统计':D.problem?'执行异常':D.trial?'带宽试用中':D.calibrating?'临时校准':p.whole?'全家 '+rate(p.whole):p.all?'合计 '+rate(p.bulk):p.mac?'单机 '+rate(p.bulk):D.stage?'等待识别':'未额外限速';
 text('guard5',label);$('guard5').className=(D.stage||D.problem||stale||D.trial)?'amber':'teal';
 text('measured',t?Number(t.up).toFixed(3):'—');
 text('measuredInfo',t?join([ts(t.started),serverName(t),t.profile==='micro'?'微量':t.profile==='compare'?'双站末次':t.kind==='full'?'完整':'短测',humanAge(D.now-t.started)]):'未获得有效上传样本');
 text('assessment',stale?'采集暂时中断':b.title||'等待采集');
 text('evidence',stale?'当前占用和保护状态未知，旧记录仍可查看。':b.detail||'');
 text('upStatus',stale?'历史记录':D.testing?'检测中':!t?'待检测':b.state==='warn'?'需要留意':b.state==='error'?'待检查':b.baseline?'已设参考':'上次结果');
 $('upStatus').className='badge '+(stale?'off':b.state==='warn'||b.state==='error'?'caution':'');
 text('cap',stale||!D.online?'未知':rate((D.sqm||{}).upload??limit));text('today',stale?'—':D.amount[0]>=D.cfg.hour*1e9?'已达到':gb(D.cfg.hour*1e9-D.amount[0])+' GB');
 const hot=sortedRows('recent'),total=sum(hot.map(v=>v.v));
 text('what',p.mac&&!stale?'保护对象':'近 5 分钟设备占比');text('who',stale?'未知':p.mac?D.targetName||'已识别设备':total?hot[0].n+' · '+(hot[0].v*100/total).toFixed(1)+'%':'暂无样本');
 $('policyStrip').className='strip'+(stale?' neutral':D.stage||D.problem?' warn':'');
 const note=[];
 if(!stale&&D.stage){
   note.push(['','一级','二级','三级','紧急'][D.stage]+'保护');
   if(p.mac)note.push((D.targetName||'该设备')+' 大包上限 '+rate(p.target||p.bulk));
   if(p.all)note.push('局域网大包合计 '+rate(p.bulk));
   if(p.whole)note.push('全家 '+rate(p.whole));
   if(!p.bulk&&!p.whole)note.push(D.problem?'规则未执行':'未识别主要设备，暂未加限');
   note.push(D.until?'恢复观察至 '+ts(D.until).slice(-8)+'，条件变化时重新计时':'对应窗口降至 '+D.restoreBelow+' GB 以下并满足持续负载条件，再观察 '+D.cfg.cooldown+' 分钟');
 }else if(!stale&&D.warning)note.push('用量已达到提醒线，尚未附加限速。');
 if(D.testing)note.push(D.testing.phase);
 text('healthMessage',join(note));show('healthMessage',!!note.length);
 setRange(seconds);showRank();showBudget();quickState()
}
$('seeUploads').onclick=()=>{page('test');if(D.last_upload){$('historyKind').value=D.last_upload.kind==='full'?'full':D.last_upload.profile||'normal';updateHistoryPlot()}goTrend()};
$('quick').onclick=()=>{
 if(D.testing){page('test');$('bench').scrollIntoView({block:'start'});return}
 if(off()||D.trial)return;
 quickDialog()
};
$('how').onclick=()=>modal('怎样判断上行异常',blank('实时上行是全家此刻的发送量，空闲时接近零很常见。实测速率是指定站点的历史结果，不能直接代表现在的上限。')+blank('先看 SQM 基础上限、动态保护对象、最近设备和采样时间。正常时可以在测速记录里选取同条件样本作为个人参考。')+blank('单站慢可能是节点或路径问题。空闲时换时段复测，必要时再做双站对比。跨区域路径受路由影响，不能把任一结果直接认作运营商限速。'),'关闭');


 const spans=[600,3600,21600,86400,259200,604800];
const spanLabels=['10 分钟','1 小时','6 小时','24 小时','3 天','1 周'];
const rangeLabel=()=>spanLabels[spans.indexOf(seconds)];
let trendState=null,trendKey='',trendRequest=0,trendBusy='',edge=0,showPeaks=true,plotGeometry=null;
const savedSpan='broadband.chart.seconds';
try{const saved=Number(localStorage.getItem(savedSpan));if(spans.includes(saved))seconds=saved}catch(e){}
function exactClock(epoch){return ts(epoch).slice(-8)}
function graphLabel(epoch){
 const stamp=ts(epoch);
 if(seconds<=600)return stamp.slice(-8,-3);
 if(seconds<=21600)return stamp.slice(-8,-3);
 if(seconds<=86400)return stamp.slice(-8,-3);
 return stamp.slice(0,5)+' '+stamp.slice(-8,-6)+'时'
}
function progressText(secs){
 const mins=Math.floor(Math.max(0,secs)/60);
 if(mins<1)return Math.max(0,Math.floor(secs))+' 秒';
 if(mins<60)return mins+' 分';
 return (mins>=1440?Math.floor(mins/1440)+' 天 ':'')+Math.floor(mins%1440/60)+' 小时'+(mins%60?' '+mins%60+' 分':'')
}
function liveTrend(){
 const end=D.now,start=end-600;
 let by=0,t=0,peak=null,at=null;const a=D.rateGraph||[],rows=[];
 for(let i=0;i<a.length;i++){
   const [stamp,up]=a[i],prior=a[i-1]?.[0];
   if(stamp<=start||stamp>end)continue;
   if(prior!=null&&stamp-prior>18)rows.push([stamp-1,null,null,null,0,null,null]);
   if(up==null){rows.push([stamp,null,null,null,0,null,null]);continue}
   const gap=(prior!=null&&stamp-prior<=18)?stamp-Math.max(prior,start):0;
   const b=gap*up*125000;by+=b;t+=gap;
   if(peak==null||up>peak){peak=up;at=stamp}
   rows.push([stamp,up,null,b,gap,stamp,null])
 }
 return {span:600,step:0,begin:start,now:end,points:rows,mean:t?by*8e-6/t:null,bytes:by,peak:peak,peakAt:at,seconds:t,minuteMax:null,covered:t/60,peakMinutes:t/60}
}
function fillTrend(t,error){
 const live=seconds===600,valid=!error&&t&&t.span===seconds;
 trendState=valid?t:null;points=valid?t.points:[];edge=valid?t.now:0;
 const loaded=valid&&points.some(p=>p[1]!=null),measured=valid&&t.peak!=null;
 show('gap',!loaded);show('plot',loaded);text('gap',error||(!valid?'正在读取用量记录…':'这个时段尚未记录数据。'));
 $('graph').classList.toggle('pending',!loaded);
 text('avgLabel',loaded&&t.seconds<seconds*.96?'已记录均速':'区间均速');
 text('avg',loaded?unit(t.mean):'—');
 text('peakLabel',measured?'采样峰值':'最高分钟均速');
 text('peak',loaded?unit(measured?t.peak:t.minuteMax):'—');
 text('chartBytes',loaded?(live?'约 ':'')+size(t.bytes):'—');
 text('spanUsed',rangeLabel()+'上传');
 show('peakToggle',!!(loaded&&!live&&measured));
 $('peakToggle').setAttribute('aria-pressed',String(showPeaks));
 const partial=loaded&&t.seconds<seconds*.96;
 const hint=loaded?join([live?'约 5 秒采样':t.step+' 分钟均值',partial?'覆盖 '+progressText(t.seconds)+'，空白无记录':'',
  measured&&t.peakAt?('峰值 '+ts(t.peakAt).slice(seconds>86400?0:-8)):'',
  !live&&measured&&t.peakMinutes<t.covered*.96?'部分时段有秒级峰值':'']):'';
 text('coverageNote',hint);show('inspectPeak',!!(loaded&&t.peakAt));
 $('graph').tabIndex=loaded?0:-1;
 $('graph').setAttribute('role',loaded?'slider':'group');
 $('graph').setAttribute('aria-label',loaded?rangeLabel()+'上行曲线，方向键选择，按回车查设备':'等待用量记录');
 for(const a of ['aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])$('graph').removeAttribute(a);
 if(loaded){$('graph').setAttribute('aria-valuemin','1');$('graph').setAttribute('aria-valuemax',points.length)}
 if(active>=points.length)active=-1;
 plot()
}
async function setRange(n){
 if(!D||!spans.includes(n))return;
 const changed=n!==seconds;
 seconds=n;mark('range5','range',seconds);
 if(changed){active=-1;trendRequest++;trendBusy='';trendKey='';showRank();showBudget()}
 if(n===600){fillTrend(liveTrend());return}
 const key=n+'-'+Math.floor(D.now/30);
 if(trendKey===key||trendBusy===key)return;
 const id=++trendRequest;trendBusy=key;
 if(changed||!trendState)fillTrend(null);
 try{
   const result=await withTimeout(history('trend',{span:n}),7500);
   if(id!==trendRequest||n!==seconds||!host.isConnected)return;
   if(!result||result.span!==n||!Array.isArray(result.points))throw new Error('记录格式有误');
   trendKey=key;fillTrend(result)
 }catch(e){
   if(id===trendRequest)fillTrend(null,'历史读取失败，正在自动重试。')
 }finally{if(id===trendRequest)trendBusy=''}
}
function chartSelectText(i){
 const [at,m,hi,b,coverage,tPeak,minute]=points[i];
 const label=seconds===600?exactClock(at):(seconds>=86400?ts(at).slice(0,-3):exactClock(at).slice(0,5))+'–'+exactClock(Math.min(edge,at+trendState.step*60)).slice(0,5);
 if(m==null)return [label,'没有记录'];
 return [label,join([seconds===600?unit(m):'均速 '+unit(m),hi!=null?'峰值 '+unit(hi)+(tPeak?'（'+exactClock(tPeak)+'）':''):minute!=null&&trendState.step>1?'分钟最高 '+unit(minute):'',seconds===600?'':size(b)])]
}
function plot(){
 const node=$('graph'),cv=$('plot'),tip=$('tip');tip.hidden=true;plotGeometry=null;
 if(!trendState||!points.length||cv.hidden||!node.clientWidth)return;
 const W=node.clientWidth,H=node.clientHeight,pixel=Math.min(3,window.devicePixelRatio||1);
 cv.width=Math.ceil(W*pixel);cv.height=Math.ceil(H*pixel);
 const c=cv.getContext('2d');c.scale(pixel,pixel);
 const main=points.filter(p=>p[1]!=null);
 if(!main.length)return;
 const avgPeak=Math.max(...main.map(p=>p[1])),tracePeak=trendState.peak||0;
 const split=seconds>600&&showPeaks&&tracePeak>2*avgPeak&&tracePeak>1;
 const high=split?avgPeak:Math.max(...main.map(p=>Math.max(p[1],showPeaks?(p[2]||0):0)));
 const ymax=[.3,.6,1.5,3,6,9,12,15,18,24,30,45,60,90,120,150,300,600,900,1200].find(v=>v>=high*1.02)||Math.ceil(high*1.05/300)*300;
 const pad=ymax>=1000?40:ymax>=100?31:26,right=W-7,top=split?42:10,low=H-25;
 const start=trendState.begin,live=seconds===600,finish=live?edge:start+seconds;
 const width=(right-pad),dx=width/points.length;
 const x=i=>live?pad+width*(points[i][0]-start)/seconds:pad+(i+.5)*dx;
 const y=v=>low-(low-top)*v/ymax;
 plotGeometry={pad,right,x};
 c.font='12px "Segoe UI",Arial,sans-serif';c.fillStyle='#c4deda';c.lineWidth=1;c.textBaseline='middle';c.textAlign='left';
 for(let i=0;i<=3;i++){const v=ymax*i/3,j=y(v);c.fillText(String(+v.toFixed(1)),0,j);
  c.strokeStyle=i?'#ffffff24':'#ffffff45';c.beginPath();c.moveTo(pad,j);c.lineTo(right,j);c.stroke()}
 const ticks=W<420?(seconds>86400?2:4):seconds>86400?4:6;
 for(let i=0;i<=ticks;i++){
  const f=i/ticks;const epoch=i===ticks?edge:Math.floor(start+f*(finish-start));
  c.textAlign=i===0?'left':i===ticks?'right':'center';
  c.fillText(graphLabel(epoch),pad+width*f,H-8)
 }
 const grad=c.createLinearGradient(0,top,0,low);grad.addColorStop(0,'rgba(70,229,188,.38)');grad.addColorStop(1,'rgba(70,229,188,.045)');
 let i=0,last=-1;
 while(i<points.length){
   if(points[i][1]==null){i++;continue}
   const first=i,curve=new Path2D();
   curve.moveTo(x(i),y(points[i][1]));i++;
   while(i<points.length&&points[i][1]!=null){curve.lineTo(x(i),y(points[i][1]));i++}
   last=i-1;
   const area=new Path2D(curve);area.lineTo(x(last),low);area.lineTo(x(first),low);area.closePath();
   c.fillStyle=grad;c.fill(area);c.lineWidth=2.25;c.lineJoin='round';c.lineCap='round';c.strokeStyle='#63eacc';c.stroke(curve);
   if(first===last){c.fillStyle='#63eacc';c.beginPath();c.arc(x(first),y(points[first][1]),2,0,Math.PI*2);c.fill()}
 }
 if(!live&&showPeaks){
   if(split){
     // A separate peak strip prevents an isolated 5s burst from flattening the long-term mean curve.
     c.fillStyle='#ffc986';c.textAlign='left';c.fillText('峰',1,15);
     c.strokeStyle='#ffc98655';c.lineWidth=1;c.beginPath();c.moveTo(pad,29);c.lineTo(right,29);c.stroke();
     const j=points.findIndex(p=>p[2]===tracePeak);
     if(j>=0){
       const value=unit(tracePeak),pos=x(j),tw=c.measureText(value).width;
       c.fillStyle='#ffcf8b';c.textAlign='left';c.fillText(value,pos+tw+14<right?pos+9:Math.max(pad,pos-9-tw),10);
     }
   }
   c.lineWidth=1.2;
   for(let j=0;j<points.length;j++){
     const [_,mean,peak]=points[j];if(mean==null||peak==null||(!split&&peak<=mean))continue;
     const px=x(j),py=split?28-20*peak/tracePeak:y(peak);
     c.strokeStyle=split?'#ffce85b8':'#f8c47861';c.beginPath();c.moveTo(px,split?29:y(mean));c.lineTo(px,py);c.stroke();
     c.fillStyle='#ffcf8b';c.beginPath();c.arc(px,py,peak===tracePeak?3.4:1.4,0,2*Math.PI);c.fill()
   }
 }
 const index=active===-1?last:Math.min(active,points.length-1);
 if(index<0)return;
 const point=points[index],xx=x(index),lines=chartSelectText(index);
 if(active!==-1){
  c.save();c.strokeStyle='#b2dad6';c.lineWidth=1;c.setLineDash([4,3]);c.beginPath();c.moveTo(xx,top);c.lineTo(xx,low);c.stroke();c.restore();
  tip.textContent=lines.join('\n');tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,xx-tip.offsetWidth/2))+'px'
 }
 if(point[1]!=null)for(const [r,col] of [[6.4,'#5fe4bf4d'],[3.9,'#76ffcd'],[1.7,'#15454c']]){
  c.fillStyle=col;c.beginPath();c.arc(xx,y(point[1]),r,0,Math.PI*2);c.fill()
 }
 node.setAttribute('aria-valuenow',String(index+1));node.setAttribute('aria-valuetext',lines.join(' '))
}
function focusAt(e){
 if(!plotGeometry)return;const xx=e.clientX-$('graph').getBoundingClientRect().left;
 active=points.reduce((best,q,i)=>Math.abs(plotGeometry.x(i)-xx)<Math.abs(plotGeometry.x(best)-xx)?i:best,0);plot()
}
$('graph').onpointerdown=focusAt;$('graph').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)focusAt(e)};
$('graph').onpointerleave=()=>{active=-1;plot()};$('graph').onblur=()=>{active=-1;plot()};
$('graph').onkeydown=e=>{if(!points.length)return;const at=active<0?points.length-1:active,m={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:points.length-1};
if(e.key==='Enter'||e.key===' '){e.preventDefault();inspectPoint(at);return}if(e.key==='Escape'){active=-1;plot();return}if(m[e.key]==null)return;e.preventDefault();active=Math.min(points.length-1,Math.max(0,m[e.key]));plot()};
$('peakToggle').onclick=()=>{showPeaks=!showPeaks;$('peakToggle').setAttribute('aria-pressed',String(showPeaks));plot()};
new ResizeObserver(plot).observe($('graph'));


 let hourly=[],pendingCode=null,pairTimer,pcLoadId=0,lastPcKey='',billSeq=0,trialEdited=false;
function csv(name,values){
 const format=x=>{let s=String(x??'');if(/^[\s]*[-=+@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const raw=values.map(row=>row.map(format).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',raw],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=name+'-'+D.now+'.csv';root.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function safeAction(fn){return async()=>{try{await fn()}catch(e){notify(msg(e),true)}}}
function noteCell(name,value){return '<div class="row fact"><span>'+esc(name)+'</span><b>'+esc(value)+'</b></div>'}
const perfName=r=>r.profile==='compare'?'双站对比':r.profile==='micro'?'微量预检':r.kind==='full'?'完整测速':r.kind==='probe'?'线路体检':r.kind==='small'?(dirLabels[r.direction]||'小流量测速'):'测试';
function renderUpHistory(){
 updateHistoryPlot()
 const refs=D.baselines||[];
 text('reference',refs.length?'已确认的健康参考 · '+refs.map(q=>q.key[1]+' '+q.mbps+' Mbps（'+q.count+' 次）').join('，'):'没有健康参考。请等线路正常后，选取相同条件下至少 3 次空闲实测。不会把异常时期的结果自动设为正常值。');
 show('clearRef',!!refs.length);show('moreTests',records.length>=60&&!allRead)
}
let allRead=false;
$('chooseRef').onclick=()=>{
 const eligible=records.slice(0,60).filter(r=>r.up>0&&r.state==='ok'&&r.quiet&&!r.changed&&!r.stage&&!r.calibration&&r.profile==='normal'&&r.plan_up===D.cfg.plan_up&&r.limits?.upload===D.hardware.upload);
 if(eligible.length<3){modal('健康参考',blank('至少需要三次升级后采集的空闲常规实测。不同节点、微量预检、双站对比、保护或校准中的记录均不能混用。'),'知道了');return}
 const list=eligible.map(r=>'<label class="checkline"><input type="checkbox" data-ref="'+r.started+'"><span>'+esc(ts(r.started))+' · '+esc(serverName(r)+(r.kind==='full'?' · '+routeLabel(r.source):''))+' · '+esc(perfName(r))+' · '+esc(r.up)+' Mbps</span></label>').join('');
 modal('哪些记录代表正常上行？',blank('请选同一站点和规格的 3 至 12 次健康结果，取中位数。套餐或上限改变后原参考不再参与判断。')+'<div class="scrollbox">'+list+'</div>','确认设定',async()=>{
  const starts=Array.from($('body').querySelectorAll('input[data-ref]:checked')).map(v=>+v.dataset.ref);
  await control('baseline',{starts,confirm:true},'已保存健康参考');renderUpHistory()
 })
};
$('clearRef').onclick=()=>modal('清除健康参考？',blank('保留全部原始测速记录。'),'清除',async()=>{await control('baseline',{reset:true,confirm:true},'已清除参考');renderUpHistory()});
$('moreTests').onclick=safeAction(async()=>{
 const a=await history('testarchive',{before:records.at(-1)?.started||D.now,limit:60});
 records=records.concat(a);allRead=a.length<60;paintLog()
});
$('exportTests').onclick=safeAction(async()=>{
 const tests=[];let before=D.now+86400;
 while(tests.length<2400){
   const a=await history('testarchive',{before,limit:100});
   if(!a.length)break;
   tests.push(...a);
   if(a.length<100||a.at(-1).started>=before)break;
   before=a.at(-1).started
 }
 const names=['测试时间','项目','结果','服务器','上传 Mbps','下载 Mbps','确认上传字节','测试前空闲','SQM 上传 Kbps','SQM 下载 Kbps','保护档位','负载变化','峰值单核 %','本机 TCP 重传增量','公网发送字节','路径','请求节点','实连编号','延迟对象','用时秒','备注'];
 const lines=tests.flatMap(r=>(r.samples?.length?r.samples:[null]).map(v=>[timeFull(r.started),perfName(r),r.state,v?v.name:r.server,v?v.up:r.up,r.down,v?v.bytes:r.up_bytes,r.quiet,r.limits?.upload,r.limits?.download,r.stage,r.changed,r.peak,r.retrans,r.wan_tx,r.kind==='full'?routeLabel(r.source):'',r.kind==='full'?r.node||'自动':r.upload||r.mirror,r.actual_node,r.idle?.target,r.ended&&r.ended-r.started,v?.error||r.detail]));
 csv('宽带管家-检测报告',[names,...lines]);notify('已导出最近 '+tests.length+' 条检测记录，单次最多 2400 条。')
});
$('exportBill').onclick=()=>csv('设备账单-'+(month||D.months[0]||'本期'),[['设备','上传字节','下载字节'],...(month?prior:D.devices).map(v=>[v.name,v.tx,v.rx])]);
$('dailyCsv').onclick=safeAction(async()=>csv('公网日账',[['日期','上传字节','下载字节','覆盖秒'],...await history('days',{days:+$('span').value})]));
$('exportMinutes').onclick=safeAction(async()=>csv('近24小时分钟账',[['起点','上传字节','下载字节','覆盖秒'],...(await history('minutes',{minutes:1440})).map(v=>[timeFull(v[0]),...v.slice(1)])]));
async function protocols(reset=false){
 const seq=++billSeq;
 const sel=$('protocolDevice');
 if(reset)html('protocolDevice','<option value="">全部设备</option>'+(month?prior:D.devices).filter(r=>/^[a-f0-9]{2}(:[a-f0-9]{2}){5}$/.test(r.mac)).map(r=>'<option value="'+esc(r.mac)+'">'+esc(r.name)+'</option>').join(''));
 html('protocolRows',blank('正在读取账期…'));
 try{
  const a=await history('protocols',{period:month,mac:sel.value||null});if(seq!==billSeq)return;
  const rows=[['IPv4',...a.family['4']],['IPv6',...a.family['6']],...a.protocols];
  html('protocolRows','<div class="scrollbox spaced-sm"><table><thead><tr><th>分类</th><th>上传</th><th>下载</th><th>连接</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+size(r[1])+'</td><td>'+size(r[2])+'</td><td>'+esc(r[3])+'</td></tr>').join('')+'</tbody></table></div>')
 }catch(e){if(seq===billSeq)html('protocolRows',blank(msg(e)))}
}
$('protocolDevice').onchange=()=>protocols();
async function rulesData(){
 try{hourly=await history('hourly');if(tab==='rules')model()}catch(e){hourly=[];if(tab==='rules')model()}
}
function estimate(c){
 const totals=[];let last=null;const hits=new Set(),valid=new Set();
 for(const [h,tx,coverage] of hourly){
   if(last!==h-1||coverage<3500||coverage>3690)totals.length=0;
   last=h;if(coverage<3500||coverage>3690)continue;
   totals.push(tx);if(totals.length>24)totals.shift();
   const date=timeFull(h*3600).slice(0,10);valid.add(date);
   if([[1,c.hour],[6,c.six],[24,c.day]].some(([n,max])=>totals.length>=n&&sum(totals.slice(-n))>=max*1e9))hits.add(date)
 }
 return valid.size?'近 '+valid.size+' 个有完整小时记录的日期中，按公网小时账试算，'+hits.size+' 天会碰线。按整点估算，已跳过不完整时段。':'公网小时记录还不足，采集后会自动试算。无需 Windows 工具。'
}
function showSqm(){
 const h=D.hardware,b=D.sqm||{},bad=!!(b.error||!b.upload||!b.download);
 text('sqmState',bad?'仅读取':b.algorithm+' · '+b.device);
 text('sqmRead',b.error||('当前实际队列 · 下载 '+rate(h.download)+'，上传 '+rate(h.upload)+'。套餐记录 '+D.cfg.plan_down+' / '+D.cfg.plan_up+' Mbps。'));
 if(!trialEdited&&!bad){$('sqmUp').value=b.upload/1000;$('sqmDown').value=b.download/1000}
 const locked=!!(D.trial||bad||D.stage||D.testing||D.calibrating||!D.online||!D.watchdog||stale||D.problem);
 for(const id of ['tryRates','sqmUp','sqmDown'])$(id).disabled=locked;
 $('tryRates').title=locked?'需在线、队列兼容、看门狗就绪且没有保护或测速。':''
}
function clockTrial(){
 clearTimeout(trialTimer);
 if(!host.isConnected)return;
 const a=D?.trial;
 show('trialBox',!!a);if(!a)return;
 const left=Math.max(0,Math.ceil(a.until-stampTime()));text('trialText','基础带宽试用 · '+left+' 秒后自动恢复');
 text('trialHelp','下载 '+rate(a.original.download)+' → '+rate(a.rates.download)+'，上传 '+rate(a.original.upload)+' → '+rate(a.rates.upload)+'。不确认就不会保存。');
 $('persist').disabled=left<=0||stale;
 if(left>0)trialTimer=setTimeout(clockTrial,1000)
}
$('sqmUp').oninput=$('sqmDown').oninput=()=>{trialEdited=true};
$('tryRates').onclick=()=>{
 const upload=Math.round(+$('sqmUp').value*1000),download=Math.round(+$('sqmDown').value*1000);
 if(!(Math.min(upload,download)>=500&&Math.max(upload,download)<=10000000)){notify('请输入 0.5 到 10000 之间的 Mbps 值。',true);return}
 modal('试用新的全家带宽上限？',noteCell('下载',rate(D.sqm.download)+' → '+rate(download))+noteCell('上传',rate(D.sqm.upload)+' → '+rate(upload))+blank('会立即影响家中所有设备。请在 60 秒内确认保存，否则自动撤销试用。期间不执行测速与其他限速变更。'),'开始试用',async()=>{await control('sqm-start',{download,upload,confirm:true});trialEdited=false;clockTrial();$('trialBox').scrollIntoView({block:'center'})})
};
for(const [id,cmd,success] of [['persist','sqm-confirm','新基础带宽已保存'],['revert','sqm-cancel','已请求恢复原队列']]){
 $(id).onclick=safeAction(async()=>{if(!D.trial)return;trialEdited=false;await control(cmd,{id:D.trial.id,confirm:true},success);showSqm()})
}
function pcPicker(){
 const rows=(D.computers||[]).slice(),s=$('pcDevice'),old=s.value;
 if(D.helper?.count)rows.push({id:'legacy',label:'原手动同步记录',count:D.helper.count,updated:D.helper.updated,legacy:true});
 const options=rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.label)+(r.revoked?' · 已注销':'')+'</option>').join('');
 if(options!==s.dataset.key){
  s.dataset.key=options;html('pcDevice',options);
  if(rows.some(v=>v.id===old))s.value=old;
  else if(rows.length)s.value=rows[0].id
 }
 const curr=rows.find(v=>v.id===s.value);
 show('pcDevice',!!curr);show('forgetPC',!!curr&&!curr.legacy);
 text('pcState',curr?join([curr.legacy?'保留原始日账':curr.revoked?'已注销，历史保留':curr.updated?'已授权':'已配对，等待首批数据',curr.seen?'最近联系 '+ts(curr.seen):'',curr.updated?'最近同步 '+ts(curr.updated):'']):'尚未配对。此功能可选。');
 return curr
}
$('pcDevice').onchange=()=>loadPC(true);
$('forgetPC').onclick=()=>{
 const pc=pcPicker();if(!pc||pc.legacy)return;
 modal('撤销 '+pc.label+' 的同步权限？',blank('这台电脑在路由器上的分类历史会被删除，其他电脑和家庭流量记录保留。重新接入需要新配对码。'),'撤销并删除',async()=>{await control('forget',{id:pc.id,confirm:true},'已移除该电脑');await loadPC(true)})
};
function stopCode(clear=true){
 clearTimeout(pairTimer);
 const key=pendingCode;pendingCode=null;
 if($('pairCode'))$('pairCode').value='';
 if(clear&&key)UGcontrol('unpair-pending',JSON.stringify({id:key})).catch(()=>{})
}
$('modal').addEventListener('close',()=>{if(pendingCode)stopCode()});
$('pairBtn').onclick=()=>{
 if(location.protocol!=='https:'&&!['about:','file:'].includes(location.protocol)){notify('请改用 HTTPS 登录路由器后再配对。',true);return}
 modal('添加 Windows 电脑',blank('电脑与路由器须在同一家庭内网。只授予提交数字统计的权限，不需要提供管理员密码。')+'<label class="lab">显示名称<input id="pcLabel" type="text" maxlength="30" value="电脑 '+((D.computers||[]).length+1)+'"></label><p class="small">下一步会生成单次有效的私密配对码。请勿转发或截图分享。</p>','生成配对码',async()=>{
  const reply=check(await UGcontrol('pair',JSON.stringify({name:$('pcLabel').value,confirm:true})));
  if(!$('modal').open){UGcontrol('unpair-pending',JSON.stringify({id:reply.id})).catch(()=>{});return}
  pendingCode=reply.id;const deadline=performance.now()+reply.seconds*1000;
  text('modalTitle','在电脑上粘贴配对码');
  html('body',blank('请在同步助手的配对窗口粘贴完整代码。关闭本窗口会撤销尚未使用的配对码。')+'<label class="codeLab">一次性配对码<textarea spellcheck="false" readonly id="pairCode"></textarea></label><button id="copyPair" class="action secondary">复制配对码</button><p class="small spaced-sm" id="pairLeft" role="status"></p>');
  $('pairCode').value=reply.code;$('pairCode').onclick=()=>$('pairCode').select();
  $('copyPair').onclick=async()=>{try{await navigator.clipboard.writeText($('pairCode').value);text('copyPair','已复制')}catch(e){$('pairCode').select();text('copyPair','请手动复制选中的内容')}};
  activeDialog=null;text('confirm','关闭配对窗口');
  const step=()=>{
    if(!pendingCode||!host.isConnected)return;
    const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
    const found=(D.computers||[]).find(row=>row.id===pendingCode);
    if(found||left<=0){
      stopCode(false);html('body',blank(found?'配对成功，电脑已获得独立同步权限。':'配对码已过期，请重新生成。'));text('modalTitle',found?'配对完成':'已过期');
      if(found){$('pcDevice').value=found.id;loadPC(true)}
    }else{text('pairLeft','剩余 '+left+' 秒 · 等待电脑配对');pairTimer=setTimeout(step,1000)}
  };step();return false
 })
};


 let upListKey='',preference='duke',meterTimer,liveMeter=null,meterWait=false,
    gaugeTarget=0,gaugeRead=0,anim=0,topValue=100,historyIndex=-1,historyRows=[],historyDays=7,lastChartData='',historyFocusId=0;
const allNodes=()=>D.uploads||[];
const otherNode=first=>allNodes().find(x=>x.id!==first)?.id||'';
const labelByKey=key=>allNodes().find(v=>v.id===key)?.name||'未选择';
const areaByKey=key=>allNodes().find(v=>v.id===key)?.area||'';
const regionInfo=ids=>{
 const key=ids.filter(k=>k&&k!=='duke');
 if(!key.length)return '';
 const areas=Array.from(new Set(key.map(areaByKey)));
 return '本次包含'+areas.join('、')+'路径，结果受跨区线路影响。'+(key.some(k=>k!=='cmhk')?'本地无法解析所选公开站点时，会使用阿里或腾讯的 HTTPS DNS 仅查询该站域名。':'')
};
function latencyLabel(scope,key){
 const t=D.node_times?.[scope];if(!t||D.now-t.at>1800||!Object.hasOwn(t.rows||{},key))return '';
 const n=t.rows[key];return n==null?' · 未连通':' · '+n+' ms'
}
function nodeOptions(active='',omit=''){
 return allNodes().filter(q=>q.id!==omit).map(v=>'<option value="'+esc(v.id)+'" '+(active===v.id?'selected':'')+'>'+esc(v.area+' · '+v.name+latencyLabel('up',v.id))+'</option>').join('')
}
function uploadOptions(){
 const key=JSON.stringify([allNodes(),D.node_times?.up?.at,Math.floor(D.now/1800)]);
 const first=$('upNode').value||preference,second=$('secondNode').value||otherNode(first);
 if(key!==upListKey){html('upNode',nodeOptions(first));upListKey=key}
 if($('secondNode').dataset.key!==key+first){
  html('secondNode',nodeOptions(second===first?otherNode(first):second,first));
  $('secondNode').dataset.key=key+first
 }
}
function stationChooser(side){
 const upload=side==='up',list=upload?allNodes():D.mirrors;
 const current=upload?$('upNode').value:$('mirror').value,times=D.node_times?.[side]||{},known=D.now-times.at<=1800?times.rows||{}:{};
 modal(upload?'选择上传站':'选择下载镜像','<div class="stationFilters"><input id="stationFilter" type="search" aria-label="筛选节点" placeholder="输入地区、站名或域名"><button class="textbtn" id="pingList">测延迟</button></div><p class="small" id="stationMeta"></p><div class="stations" id="stationList"></div><p class="small">延迟是路由器到节点的 TCP 建连时间，保留 30 分钟。只在你点击并确认后检测。</p>','关闭');
 const sorted=list.slice().sort((a,b)=>(known[a.id]??Infinity)-(known[b.id]??Infinity));
 function results(){
  const term=$('stationFilter').value.trim().toLowerCase();
  const rows=sorted.filter(v=>(v.name+' '+v.host+' '+v.id+' '+(v.area||v.group)).toLowerCase().includes(term));
  const line=x=>'<button type="button" data-station="'+esc(x.id)+'" aria-pressed="'+(x.id===current)+'"><span><b>'+esc(x.name)+'</b><small>'+esc((x.group||x.area)+(x.mib?' · '+x.mib+' MiB':''))+'</small></span><span class="'+(known[x.id]!=null?'passNode':'')+'">'+(x.id==='auto'?'':known[x.id]!=null?known[x.id]+' ms':Object.hasOwn(known,x.id)?'未连通':'未测')+'</span></button>';
  text('stationMeta',rows.length+' / '+list.length+' 个站点'+(Object.keys(known).length?' · 按建连时间排序 · '+ts(times.at):''));
  html('stationList',(!upload&&term===''?line({id:'auto',name:'自动换站',area:'最多 3 站共用下载额度'}):'')+(rows.map(line).join('')||blank('没有匹配节点。')));
  root.querySelectorAll('[data-station]').forEach(b=>b.onclick=()=>{
   $(upload?'upNode':'mirror').value=b.dataset.station;
   if(upload)preference=b.dataset.station;
   $('modal').close();drawTest()
  })
 }
 $('stationFilter').oninput=results;results();
 $('pingList').onclick=()=>{
  $('modal').close();askLatency(side)
 }
}
function quickDialog(){
 modal('只测上行',blank('由软路由本机发起，不测试下载，数据量计入公网用量。')+
  '<label class="lab">上传站<select id="quickHost">'+nodeOptions($('upNode').value||preference)+'</select></label>'+
  '<label class="lab">检测方式<select id="quickProfile"><option value="normal">自适应短测 · 低于 29 MiB</option><option value="micro">微量预检 · 256 KiB</option><option value="compare">双站对比 · 共 1 MiB</option></select></label>'+
  '<label class="lab" id="quickSecondBox" hidden>对照站<select id="quickSecond"></select></label><div class="tip" id="quickAdvice"></div>','确认测速',async()=>{
    if(off()||D.trial)throw new Error('当前状态已变化，请刷新后重试');
    const profile=$('quickProfile').value,upload=$('quickHost').value,second=profile==='compare'?$('quickSecond').value:'';
    await control('test',{kind:'small',direction:'up',mirror:'auto',profile,upload,second,confirm_region:upload!=='duke'||!!second,confirm:true},'上行检测已启动');
    direction='up';testKind=1;preference=upload;uploadOptions();$('upNode').value=upload;$('profile').value=profile;uploadOptions();if(second)$('secondNode').value=second;
    page('test')
  });
 const redraw=()=>{
  const key=$('quickHost').value,kind=$('quickProfile').value,isCompare=kind==='compare';
  if($('quickSecond').dataset.first!==key){html('quickSecond',nodeOptions(otherNode(key),key));$('quickSecond').dataset.first=key}
  $('quickSecondBox').hidden=!isCompare;
  text('quickAdvice',join([D.busy_line?'当前已有上传负载，建议空闲再测。':'',D.stage?'当前正在保护，结果不代表终端速度。':'',
   isCompare?'两站分别测试 512 KiB，依次执行。':kind==='micro'?'只验证小样本连通性，不能说明套餐峰值。':'先进行 256 KiB 预检，再分配正式样本。',
   regionInfo([key,isCompare?$('quickSecond').value:''])]))
 };
 $('quickHost').onchange=$('quickProfile').onchange=$('quickSecond').onchange=redraw;redraw()
}
function goTrend(){$('trendCard').scrollIntoView({block:'start',behavior:'auto'})}
$('jumpHistory').onclick=goTrend;
function canvasFor(id){
 const canvas=$(id),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return null;
 const scale=Math.min(window.devicePixelRatio||1,3);
 const sw=Math.ceil(w*scale),sh=Math.ceil(h*scale);
 if(canvas.width!==sw||canvas.height!==sh){canvas.width=sw;canvas.height=sh}
 const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
 return {c,w,h}
}
const nightUI=()=>window.matchMedia('(prefers-color-scheme: dark)').matches;
function gauge(speed,scale,stage){
 const canvas=canvasFor('dial');if(!canvas)return;
 const {c,w,h}=canvas;
 const cx=w/2,cy=h*.535,r=Math.min(w*.408,h*.45),from=.77*Math.PI,span=1.46*Math.PI;
 const fraction=Math.min(1,Math.max(0,speed/scale)),end=from+fraction*span;
 const dark=nightUI(),mainColor=stage==='error'?(dark?'#ffa79d':'#c03f39'):stage==='warn'?(dark?'#ffcc8b':'#ab5d0a'):stage==='ready'?(dark?'#adc8d8':'#597488'):stage==='up'?(dark?'#c2aaff':'#744adc'):stage==='down'?(dark?'#49cefc':'#0085c7'):(dark?'#57e5c7':'#0b8478');
 const ink=dark?'#bbd3df':'#526e82',line=dark?'#567384':'#b6cbd6';
 c.lineCap='round';
 const stroke=(radius,a,b,width,color)=>{c.beginPath();c.arc(cx,cy,radius,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
 const dot=(a,rr)=>[cx+rr*Math.cos(a),cy+rr*Math.sin(a)];
 const grad=c.createLinearGradient(cx-r,cy+r,cx+r,cy-r);
 grad.addColorStop(0,stage==='up'?'#e36699':'#5a70df');grad.addColorStop(.55,mainColor);grad.addColorStop(1,stage==='up'?'#9456f6':'#20c2c8');
 stroke(r*.85,from,from+span,r*.064,dark?'#284954':'#dbe7ed');
 stroke(r*.745,from,from+span,1,dark?'#335463':'#d7e4e9');
 if(fraction>0)stroke(r*.85,from,end,r*.064,grad);
 for(let i=0;i<=60;i++){
  const a=from+span*i/60,major=i%15===0;
  const [x1,y1]=dot(a,r*(major?.93:.972)),[x2,y2]=dot(a,r*1.015);
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=a<=end?mainColor:line;c.lineWidth=major?2:1;c.stroke();
  if(major){
   const [x,y]=dot(a,r*.665);
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.font='550 '+Math.min(14,Math.max(10,r*.087))+'px "Segoe UI",sans-serif';
   c.fillText(String(+(scale*i/60).toFixed(2)),x,y)
  }
 }
 if(speed>=0){
  const [x,y]=dot(end,r*.85);c.fillStyle=dark?'#162e42':'#fff';c.strokeStyle=mainColor;c.lineWidth=3.4;
  c.beginPath();c.arc(x,y,r*.059,0,Math.PI*2);c.fill();c.stroke()
 }
}
function stopAnimation(){if(anim)cancelAnimationFrame(anim);anim=0}
function updateDial(v,max,dir){
 const next=v??-1,key=dir+'-'+max;
 if($('dial').dataset.key!==key){gaugeRead=0;$('dial').dataset.key=key}
 const start=gaugeRead;gaugeTarget=next;topValue=max;stopAnimation();
 if(next<0||window.matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(next-start)<.005){gaugeRead=next;gauge(next,max,dir);return}
 const t=performance.now();
 function step(now){
   const ratio=Math.min(1,(now-t)/300);
   gaugeRead=Math.max(0,start)+(gaugeTarget-Math.max(0,start))*(1-Math.pow(1-ratio,3));gauge(gaugeRead,max,dir);
   if(ratio<1)anim=requestAnimationFrame(step);else anim=0
 }
 anim=requestAnimationFrame(step)
}
function spark(id,list,side){
 const canvas=canvasFor(id);if(!canvas)return;
 const {c,w,h}=canvas,up=side==='up';
 if(list.length<1)return;
 const max=Math.max(.01,...list),color=up?(nightUI()?'#c6aaff':'#8055df'):(nightUI()?'#60d6ff':'#038ad4');
 const a=new Path2D();
 list.forEach((v,i)=>{
    const x=list.length>1?3+(w-6)*i/(list.length-1):w/2,y=5+(h-9)*(1-v/max);
    if(i===0)a.moveTo(x,y);else a.lineTo(x,y);
    if(i===list.length-1){c.fillStyle=color;c.beginPath();c.arc(x,y,2.8,0,Math.PI*2);c.fill()}
 });
 if(list.length<2)return;
 const b=new Path2D(a);b.lineTo(w-3,h);b.lineTo(3,h);b.closePath();
 const gradient=c.createLinearGradient(0,0,0,h);
 gradient.addColorStop(0,up?'rgba(152,93,241,.28)':'rgba(25,153,228,.29)');gradient.addColorStop(1,'rgba(64,172,240,0)');
 c.fillStyle=gradient;c.fill(b);c.lineJoin='round';c.lineWidth=2;c.strokeStyle=color;c.stroke(a)
}
function txtMeter(id,value){if($(id).textContent!==String(value))text(id,value)}
function syncMeter(){
 clearTimeout(meterTimer);
 if(!D?.testing||tab!=='test'||document.hidden||disposed||stale){if(!D?.testing)liveMeter=null;return}
 if(meterWait)return;
 const t=D.testing.started;
 meterTimer=setTimeout(async()=>{
    if(document.hidden||!host.isConnected||!D.testing||D.testing.started!==t||tab!=='test')return;
    meterWait=true;
    try{
      const packet=check(await withTimeout(UGmeter(),2300));
      if(packet&&packet.started===D.testing?.started&&!stale){liveMeter=packet;renderMeter()}
      else if(!packet&&D.testing?.started===t&&!refreshing&&performance.now()-lastRead>700)await updateView(true)
    }catch(e){liveMeter=null}
    finally{meterWait=false;syncMeter()}
 },460)
}
new ResizeObserver(()=>{if(tab==='test'&&D){renderMeter();drawHistoryPlot()}}).observe($('bench'));


function updateHistoryPlot(){
 if(!D)return;
 const mode=$('historyKind').value,cut=historyDays?D.now-historyDays*86400:-Infinity;
 mark('filterRange','hspan',historyDays);
 const rows=[];
 for(const r of records){
   if(!['ok','partial'].includes(r.state)||r.changed||r.started<cut)continue;
   const type=r.kind==='full'?'full':r.kind==='small'?(r.profile||'normal'):'skip';
   if(type!==mode)continue;
   for(const point of (mode==='compare'?r.samples||[]:[r])){
     if(!Number.isFinite(point.up)||point.up<0)continue;
     rows.push({when:r.started,station:point.name||serverName(r),value:point.up,elapsed:point.seconds||r.up_sec,bytes:point.bytes||r.up_bytes,mode,partial:r.state==='partial'})
   }
 }
 const choices=[...new Set(rows.map(v=>v.station))],sel=$('historyHost'),old=sel.value;
 const options='<option value="">全部上传站</option>'+choices.map(k=>'<option value="'+esc(k)+'">'+esc(k)+'</option>').join('');
 if(sel.dataset.signature!==options){html('historyHost',options);if(choices.includes(old))sel.value=old;sel.dataset.signature=options}
 historyRows=rows.filter(r=>!sel.value||sel.value===r.station).sort((a,b)=>a.when-b.when);
 const count=historyRows.length;
 show('historyVisual',count>0);show('historyFocus',count>0);
 $('historyVisual').setAttribute('aria-valuemin',1);$('historyVisual').setAttribute('aria-valuemax',Math.max(1,count));
 if(!count){html('historyStats',blank('这个时段还没有符合条件的上传记录。可以切换规格或时间范围。'));text('historyHint','');return}
 const val=historyRows.map(x=>x.value),sorted=val.slice().sort((a,b)=>a-b),mid=Math.floor(count/2);
 const med=count%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 const display=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:3});
 html('historyStats',[['最近一次',display(val.at(-1))+' Mbps'],['中位数',display(med)+' Mbps'],['最高',display(sorted.at(-1))+' Mbps'],['有效样本',count+' 次']].map(v=>'<div><small>'+v[0]+'</small><b>'+esc(v[1])+'</b></div>').join(''));
 const stamp=JSON.stringify([mode,historyDays,sel.value,count,historyRows.at(-1).when]);
 if(stamp!==lastChartData){lastChartData=stamp;historyIndex=count-1}
 const multiple=new Set(historyRows.map(r=>r.station)).size>1;
 text('historyHint',join(['按采样顺序等距排列，可点选查看',multiple?'不同节点分色，建议单站比较':'只比较同类测试',mode==='micro'?'微量样本不代表带宽上限':'',records.length>=60&&!allRead?'仅统计已加载记录，可在页尾加载更早样本':'']));
 drawHistoryPlot()
}
function drawHistoryPlot(){
 if(!historyRows.length||tab!=='test')return;
 const obj=canvasFor('historyCanvas');if(!obj)return;
 const {c,w,h}=obj,n=historyRows.length,dark=nightUI();
 const peak=Math.max(...historyRows.map(v=>v.value));
 const max=[.3,.6,1.2,1.5,2.4,3,5,10,15,30,50,90,100,150,250,500,1000,2500].find(z=>z>=peak*1.04)||peak*1.15;
 const left=47,right=w-12,base=h-30,top=15;
 const X=i=>n===1?(left+right)/2:left+i/(n-1)*(right-left);
 const Y=v=>base-(base-top)*v/max;const color=dark?'#bad0da':'#577182';
 const colors=dark?['#b79bff','#46d4e8','#f1b674','#92e698','#fb90b9','#80bffa']:['#7753d5','#008ea4','#be610c','#258c63','#bf457c','#2b70d3'];
 const idx=Math.max(0,Math.min(historyIndex,n-1));
 const stations=[...new Set(historyRows.map(r=>r.station))],multi=stations.length>1;
 c.font='12px "Segoe UI", Arial, sans-serif';c.textBaseline='middle';c.lineWidth=1;
 for(let i=0;i<4;i++){
   const v=max*i/3,y=Y(v);c.textAlign='right';c.fillStyle=color;c.fillText(String(+v.toFixed(2)),left-9,y);
   c.strokeStyle=dark?'#39505b':'#e2e9ef';c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke()
 }
 if(!multi&&n>1){
   const line=new Path2D();
   historyRows.forEach((v,i)=>{if(i===0)line.moveTo(X(i),Y(v.value));else line.lineTo(X(i),Y(v.value))});
   const area=new Path2D(line);area.lineTo(right,base);area.lineTo(left,base);area.closePath();
   const fill=c.createLinearGradient(0,top,0,base);fill.addColorStop(0,'rgba(130,91,223,.25)');fill.addColorStop(1,'rgba(130,91,223,.02)');c.fillStyle=fill;c.fill(area);
   c.strokeStyle=colors[0];c.lineWidth=2;c.lineJoin='round';c.stroke(line)
 }
 c.strokeStyle=dark?'#a2b7cf':'#91a7bd';c.lineWidth=1;c.setLineDash([3,4]);c.beginPath();c.moveTo(X(idx),top);c.lineTo(X(idx),base);c.stroke();c.setLineDash([]);
 const step=Math.max(1,Math.ceil(n/(w<440?3:7)));
 const days=new Set(historyRows.map(v=>ts(v.when).slice(0,5))).size>1;
 for(let i=0;i<n;i++){
  const item=historyRows[i],xx=X(i),yy=Y(item.value);
  const tint=colors[stations.indexOf(item.station)%colors.length];
  if(multi){c.fillStyle=tint+'38';const bar=Math.max(2,Math.min(18,(right-left)/n*.46));c.fillRect(xx-bar/2,yy,bar,base-yy)}
  c.beginPath();c.arc(xx,yy,i===idx?6:n>50?2.6:4,0,Math.PI*2);c.fillStyle=tint;c.fill();
  if(i===idx){c.beginPath();c.arc(xx,yy,2.6,0,Math.PI*2);c.fillStyle='#fff';c.fill()}
  if(i===0||i===n-1||(i%step===0&&i*1.0/(n-1)>.15&&i/(n-1)<.84)){
   c.fillStyle=color;c.textAlign=n===1?'center':i===0?'left':i===n-1?'right':'center';
   c.fillText(days?ts(item.when).slice(0,5):ts(item.when).slice(-8,-3),xx,base+18)
  }
 }
 const point=historyRows[idx],label=join([ts(point.when),point.station,point.bytes?size(point.bytes):'',point.elapsed?point.elapsed+' 秒':'',point.partial?'上传有效，部分完成':'']);
 html('historyFocus','<span>'+esc(label)+'</span><b>'+esc(point.value)+' Mbps</b>');
 $('historyVisual').setAttribute('aria-valuenow',String(idx+1));$('historyVisual').setAttribute('aria-valuetext',label+' · '+point.value+' Mbps')
}
function historyPoint(e){
 const b=$('historyVisual').getBoundingClientRect();if(!historyRows.length)return;
 historyIndex=Math.round(Math.max(0,Math.min(1,(e.clientX-b.left-47)/Math.max(2,b.width-59)))*(historyRows.length-1));drawHistoryPlot()
}
$('historyVisual').onpointerdown=historyPoint;
$('historyVisual').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)historyPoint(e)};
$('historyVisual').onkeydown=e=>{
 let i=({Home:0,End:historyRows.length-1,ArrowRight:historyIndex+1,ArrowLeft:historyIndex-1})[e.key];
 if(i==null)return;e.preventDefault();historyIndex=Math.max(0,Math.min(historyRows.length-1,i));drawHistoryPlot()
};
onButtons('filterRange','hspan',v=>{historyDays=+v;updateHistoryPlot()});
$('historyKind').onchange=$('historyHost').onchange=updateHistoryPlot;


function conciseNodes(){
 if(!D)return;
 const doing=!!D.testing;
 $('benchDirection').value=direction;
 $('benchDirection').disabled=doing;
 show('selectDown',direction!=='up');show('selectUp',direction!=='down');
 const up=$('upNode').value||'duke',down=$('mirror').value||'auto';
 const mirror=D.mirrors.find(v=>v.id===down);
 for(const [id,side,key,name] of [['selectDown','down',down,mirror?.name||'自动选择'],['selectUp','up',up,labelByKey(up)]]){
   const delay=latencyLabel(side,key).replace(' · ','');
   html(id,'<small>'+(side==='up'?'上传':'下载')+'</small><span>'+esc(name)+'</span>'+(delay?'<b>'+esc(delay)+'</b>':'')+'<span aria-hidden="true">⌄</span>');
   $(id).disabled=doing
 }
 $('latencyQuick').disabled=doing||stale||!!D.trial;
 const side=direction==='down'?'down':'up',last=D.node_times?.[side];
 text('latencyQuick',direction==='both'?'测上传延迟':'测延迟');
 show('pingProgress',testKind===1&&((doing&&D.testing.kind==='latency')||(!doing&&last&&D.now-last.at<1800)));
 if(!doing&&last){
  const a=Object.values(last.rows||{});text('pingProgress',join([ts(last.at).slice(-8),side==='up'?'上传站':'下载镜像',a.filter(v=>v!=null).length+' / '+a.length+' 可连接','点节点按延迟排序']))
 }
}
function askLatency(side){
 const up=side==='up',ids=(up?allNodes():D.mirrors).map(q=>q.id);
 const extra=up?regionInfo(ids):'只连接下载站的 HTTPS 端口。';
 modal('测量 '+ids.length+' 个节点的延迟？',blank('每站仅做一次 TCP 建连，测量握手耗时，不传输测速文件。'+extra),'开始检查',()=>control('test',{kind:'latency',scope:side,confirm:true,confirm_region:up},'正在测节点延迟'))
}
$('latencyQuick').onclick=()=>askLatency(direction==='down'?'down':'up');
$('benchDirection').onchange=()=>{direction=$('benchDirection').value;drawTest()};
$('selectDown').onclick=()=>stationChooser('down');
$('selectUp').onclick=()=>stationChooser('up');


 // Device windows share the chart's minute boundaries, never the protection input.
let rankPeriod='follow',listPeriod='follow',rankPicked=null,listPicked=null,deviceOrder=0,rankOrder=0;
const chartPeriod=n=>'近 '+spanLabels[spans.indexOf(Number(n))];
const periodName=n=>n==='month'?'本月':n==='recent'?'近 5 分钟':n==='picked'?'所选时段':chartPeriod(n==='follow'?seconds:n);
const windowCache=new Map();
function periodMenu(id,value){
 const el=$(id),key=seconds+'-'+(value==='picked');
 if(el.dataset.period!==key){
   html(id,'<option value="follow">跟随曲线 · '+rangeLabel()+'</option>'+
    spans.map(n=>'<option value="'+n+'">'+chartPeriod(n)+'</option>').join('')+
    '<option value="month">本月累计</option><option value="recent">保护观察 · 5 分钟</option>'+
    (value==='picked'?'<option value="picked">所选时段</option>':'')+'<option value="custom">自选时段…</option>');
   el.dataset.period=key
 }
 el.value=value
}
function deviceRange(period,picked){
 if(period==='picked')return picked;
 const span=period==='follow'?seconds:Number(period);
 const end=Math.floor(D.now/60)*60+60;
 return {begin:end-span,end}
}
async function readWindow(period,picked){
 if(period==='recent'||period==='month'){
  const recent=period==='recent';
  if(offDevices())throw new Error('设备账暂未更新，请稍后重试。');
  const rows=D.devices.map(r=>({mac:r.mac,name:r.name,tx:recent?r.recent:r.tx,rx:recent?r.recent_rx:r.rx,peak:null}));
  return {rows,tx:sum(rows.map(x=>x.tx)),rx:sum(rows.map(x=>x.rx)),minutes:1,period}
 }
 const q=deviceRange(period,picked);
 if(!q)throw new Error('请选择要查看的时间。');
 const key=JSON.stringify([q,D.device_time||Math.floor(D.now/30),D.started]);
 if(!windowCache.has(key)){
   if(windowCache.size>=8)windowCache.delete(windowCache.keys().next().value);
   windowCache.set(key,withTimeout(history('window',q),7500).then(r=>{
     if(!Array.isArray(r?.rows)||(!r.expanded&&(r.begin!==q.begin||r.end!==q.end)))throw new Error('设备记录未对齐，请刷新。');
     return r
   }).catch(e=>{windowCache.delete(key);throw e}))
 }
 return windowCache.get(key)
}
function windowText(d){
 if(d.period==='month')return '本月累计，仅用于查账。';
 if(d.period==='recent')return '保护观察窗口已采集 '+progressText(D.device_span||0)+'，独立于上方曲线。';
 const empty=!d.minutes&&!d.coarse;
 const coverage=empty?'暂无设备记录':d.expanded?'仅有该小时的设备汇总，无法判断峰值瞬间由谁上传。':
   join([d.minutes?'分钟账覆盖 '+progressText(d.seconds):'',d.coarse?'小时账补充 '+d.coarse+' 个时段':'',
     d.seconds<.95*(d.end-d.begin)?'记录不完整':'']);
 return join([coverage,stale||offDevices()?'采集未更新，显示历史记录':'',d.devices>d.rows.length?'仅显示上传量前 '+d.rows.length+' 台':''])
}
const pickedLabel=d=>ts(d.begin).slice(0,-3)+' – '+ts(d.end).slice(0,-3);
const nameFor=r=>D.devices.find(x=>x.mac===r.mac)?.name||r.name||'未识别设备';
const rankRows=d=>{
 const sorted=d.rows.filter(r=>r.tx>0).sort((a,b)=>b.tx-a.tx),n=sorted.slice(0,3);
 if(d.tx>sum(n.map(r=>r.tx)))n.push({name:'其他设备',tx:d.tx-sum(n.map(r=>r.tx))});
 return n.map((r,i)=>{
   const name=nameFor(r),pct=r.tx*100/d.tx,icon=i===3?'network':/电脑|pc|desktop/i.test(name)?'screen':/nas|存储/i.test(name)?'server':'devices';
   return '<div class="rank"><span class="group">'+symbol(icon)+'<span title="'+esc(name)+'">'+esc(name)+'</span></span><div class="track"><i style="width:'+pct+'%"></i></div><b class="num">'+size(r.tx)+'</b><small>'+pct.toFixed(1)+'%</small></div>'
 }).join('')||blank(d.minutes||d.coarse?'已记录时段内没有设备上传。':'这里还没有设备统计。')
};
async function showRank(){
 const id=++rankOrder;
 periodMenu('deviceBucket',rankPeriod);
 const sig=rankPeriod+'-'+JSON.stringify(deviceRange(rankPeriod,rankPicked));
 const box=$('rank5');if(box.dataset.range!==sig){box.dataset.range=sig;html('rank5',blank('正在读取设备记录…'));text('devicesNote','')}
 try{
  const d=await readWindow(rankPeriod,rankPicked);
  if(rankOrder!==id||disposed)return;
  html('rank5',rankRows(d));
  text('devicesNote',join([rankPeriod==='picked'?pickedLabel(d):periodName(rankPeriod),d.tx?'设备上传 '+size(d.tx):'',windowText(d)]))
 }catch(e){if(rankOrder===id){html('rank5',blank(msg(e)));text('devicesNote','采集恢复后自动重试。')}}
}
function selectChart(n){
 if(!spans.includes(n))return;
 active=-1;try{localStorage.setItem(savedSpan,n)}catch(e){}
 setRange(n)
}
onButtons('range5','range',k=>selectChart(+k));
$('windows5').onclick=e=>{
 const b=e.target.closest('[data-window]');if(!b)return;
 rankPeriod='follow';selectChart(+b.dataset.window);showRank();$('current').scrollIntoView({block:'start'})
};
function chooseDevicePeriod(where){
 const home=where==='deviceBucket',el=$(where),chosen=el.value;
 const set=value=>{if(home){rankPeriod=value;showRank()}else{listPeriod=value;deviceList()}};
 if(chosen!=='custom'){set(chosen);return}
 el.value=home?rankPeriod:listPeriod;
 const end=Math.floor(D.now/60)*60+60,min=end-14*86400;
 const fmtDate=t=>timeFull(t).slice(0,16).replace(' ','T');
 const field=(label,id,value)=>'<label class="lab">'+label+'<input type="datetime-local" min="'+fmtDate(min)+'" max="'+fmtDate(end)+'" id="'+id+'" value="'+fmtDate(value)+'"></label>';
 modal('自选设备时段',blank('使用路由器当地时间，最多回看 14 天。结束时间不计入所选范围。')+field('从','rangeStart',end-3600)+field('到','rangeEnd',end),'查看排行',()=>{
   const offset=Date.parse(fmtDate(end)+'Z')/1000-end;
   const stamp=id=>Date.parse($(id).value+'Z')/1000-offset;
   const begin=stamp('rangeStart'),finish=stamp('rangeEnd');
   if(!(Number.isInteger(begin)&&Number.isInteger(finish)&&begin<finish&&begin>=min&&finish<=end))throw new Error('请选择最近 14 天内的有效时段。');
   if(home)rankPicked={begin,end:finish};else listPicked={begin,end:finish};set('picked')
 })
}
$('deviceBucket').onchange=()=>chooseDevicePeriod('deviceBucket');
$('devPeriod').onchange=()=>chooseDevicePeriod('devPeriod');
$('devSort').onchange=deviceList;
function openDevices(period,picked=rankPicked){
 listPicked=picked;listPeriod=period;sub='devices';$('devSort').value='tx';page('usage')
}
$('whoLink').onclick=()=>openDevices(rankPeriod);
let pointRequest=0;
async function inspectWindow(q,title,summary){
 const seq=++pointRequest;
 modal(title,blank(summary)+blank('正在核对设备账…'),'关闭');
 try{
  const d=await withTimeout(history('window',q),7500);
  if(seq!==pointRequest||!$('modal').open||$('modalTitle').textContent!==title)return;
  const help=d.expanded?'升级前只有整小时统计。这里列的是这一小时的设备排名，不能据此认定峰值来自某一台设备。':
     '设备约每 30 秒采集，按分钟汇总。设备账与公网采样口径不同，不能精确定位到秒。';
  modal(title,blank(summary)+'<div class="inspectMeta"><b>'+esc(pickedLabel(d))+'</b><small>'+esc(d.expanded?'整小时参考':windowText(d))+'</small></div>'+
   '<div class="mm"><div class="ranklist">'+rankRows(d)+'</div></div>'+blank(help),'看完整排行',()=>{
     openDevices('picked',q)
   })
 }catch(e){if(seq===pointRequest&&$('modal').open&&$('modalTitle').textContent===title)text('dialogNotice',msg(e))}
}
$('inspectPeak').onclick=()=>{
 const t=trendState;if(!t?.peakAt)return;
 const begin=Math.floor(t.peakAt/60)*60;
 inspectWindow({begin,end:begin+60,point:t.peakAt},'峰值附近的设备',ts(t.peakAt)+' · 全家上行 '+unit(t.peak))
};
function inspectPoint(i){
 const p=points[i];if(!p||!trendState||p[1]==null)return;
 const begin=Math.floor(p[0]/60)*60,end=Math.min(begin+Math.max(1,trendState.step)*60,Math.floor(edge/60)*60+60);
 inspectWindow({begin,end,point:p[5]||p[0]},'所选时段的设备',chartSelectText(i).join(' · '))
}
let touchStart=null;
$('graph').addEventListener('pointerdown',e=>{touchStart=[e.clientX,e.clientY]});
$('graph').onclick=e=>{
 if(!touchStart||Math.hypot(e.clientX-touchStart[0],e.clientY-touchStart[1])>10)return;
 focusAt(e);inspectPoint(active);touchStart=null
};
async function deviceList(){
 if(!D)return;
 const id=++deviceOrder,byEl=$('devSort');
 periodMenu('devPeriod',listPeriod);
 const scoped=listPeriod!=='month'&&listPeriod!=='recent';
 byEl.querySelector('[value="peak"]').disabled=!scoped;
 if(!scoped&&byEl.value==='peak')byEl.value='tx';
 const by=byEl.value,wrap=$('deviceRows'),signature=listPeriod+'-'+JSON.stringify(deviceRange(listPeriod,listPicked));
 if(wrap.dataset.range!==signature){
   wrap.dataset.range=signature;wrap._key='';html('deviceRows',blank('正在读取设备记录…'));show('devPicked',false);
   text('devSummary','')
 }
 let d;
 try{d=await readWindow(listPeriod,listPicked)}
 catch(e){if(deviceOrder===id){wrap._key='';html('deviceRows',blank(msg(e)));text('devSummary','设备记录读取失败')}return}
 if(id!==deviceOrder||disposed)return;
 const known=!!(d.minutes||d.coarse),live=new Map(D.devices.map(r=>[r.mac,r]));
 const book=new Map(d.rows.map(r=>[r.mac,r]));
 const devices=[...new Set([...book.keys(),...live.keys()])].map(k=>{
   const v=book.get(k),r=live.get(k);
   return {...(r||{mac:k,name:v.name,pref:{}}),canManage:!!r&&/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(k),
     sent:v?v.tx:known&&d.devices<=d.rows.length?0:null,received:v?v.rx:known&&d.devices<=d.rows.length?0:null,
     score:v?(by==='all'?v.tx+v.rx:v[by])??-1:-1,windowPeak:v?.peak}
 }).sort((a,b)=>b.score-a.score||(b.sent||0)-(a.sent||0));
 text('devSummary',join([periodName(listPeriod),known?'上传 '+size(d.tx)+' / 下载 '+size(d.rx):'',windowText(d)]));
 show('devPicked',listPeriod==='picked');
 if(listPeriod==='picked')text('devPicked',join([pickedLabel(d),d.point?'选中 '+ts(d.point):'',d.expanded?'仅供整点参考':'按分钟统计']));
 const key=JSON.stringify([by,devices,d.tx,D.plan.mac,scoped,stale]);
 if(wrap._key===key)return;
 wrap._key=key;
 html('deviceRows',devices.map((r,i)=>{
  const info=join([r.mac===D.plan.mac?'单机保护中':'',r.until>D.now?'放行至 '+ts(r.until).slice(-8):'',r.pref?.exempt?'免单机限制':'',r.warn?'已超设备参考值':'']);
  const pct=d.tx&&r.sent!=null?r.sent/d.tx*100:null;
  return '<div class="item"><div class="idHead"><b>'+esc(r.name)+'</b><small>'+esc(r.ip||r.mac)+'</small>'+(info?'<small class="notice">'+esc(info)+'</small>':'')+'</div>'+
   '<div class="sentCol"><small>上传'+(pct!=null?' · '+pct.toFixed(1)+'%':'')+'</small><b>'+size(r.sent)+'</b><div class="track"><i style="width:'+(pct||0)+'%"></i></div></div>'+
   '<div><small>下载</small><b>'+size(r.received)+'</b>'+(scoped?'<small>峰值 '+unit(r.windowPeak)+'</small>':'')+'</div>'+
   '<div class="deviceActions"><button class="textbtn" data-details="'+i+'">历史</button>'+(r.canManage?'<button class="textbtn" data-edit="'+i+'">管理</button>':'')+'</div></div>'
 }).join('')||blank('暂时没有设备记录。'));
 wrap.querySelectorAll('button[data-details]').forEach(b=>b.onclick=()=>deviceHistory(devices[+b.dataset.details]));
 wrap.querySelectorAll('button[data-edit]').forEach(b=>b.onclick=()=>editDevice(devices[+b.dataset.edit]))
}
function deviceHistory(r){
 modal(r.name+' · 设备日账','<select id="deviceDays" aria-label="设备历史天数"><option value="7">近 7 天</option><option value="30" selected>近 30 天</option><option value="90">近 90 天</option><option value="365">近一年</option></select>'+blank('仅列已采集的设备增量，首尾日期可能不完整。')+'<div id="dailyItems"></div>','关闭');
 const target=$('dailyItems'),sel=$('deviceDays');
 const read=async()=>{
  const days=Number(sel.value);target.textContent='正在读取…';
  try{
    const rows=await history('deviceDaily',{mac:r.mac,days});
    if(Number(sel.value)!==days||!target.isConnected)return;
    const max=Math.max(1,...rows.map(v=>v[1]));
    target.innerHTML=rows.reverse().map(([date,up,down])=>noteCell(date,'↑ '+size(up)+'　↓ '+size(down))+'<div class="track"><i style="width:'+100*up/max+'%"></i></div>').join('')||blank('暂无设备历史。')
  }catch(e){target.textContent=msg(e)}
 };
 sel.onchange=read;read()
}

 // One configuration strip, one measurement panel. Persist selectors but never consent.
const pickStore='broadband.speed.selections.v2';
const routeLabel=s=>s==='wan'?'绑定 WAN 地址':s==='system'?'系统默认路径':'旧版接口绑定';
const durationText=r=>r?.ended&&r?.started?'用时 '+Math.max(0,r.ended-r.started)+' 秒':'';
const phasesFor=['probe','small','full'];
const defaultDuke={id:30852,name:'昆山杜克大学',region:'中国大陆 · 昆山',local:true};
const autoStation={id:0,name:'Ookla 自动选择',region:'可能跨区',local:false};
let restored=false,sessionSeen=0,savedFull={wan:30852,system:30852},nodeListKey='',cachedPrefs='';
function restoreModes(){
 if(restored||!D)return;
 restored=true;
 let saved={};try{saved=JSON.parse(localStorage.getItem(pickStore))||{}}catch(e){}
 const use=(id,v)=>{if([...$(id).options].some(a=>a.value===v))$(id).value=v};
 if(['up','down','both'].includes(saved.direction))direction=saved.direction;
 use('profile',saved.profile);use('depth',saved.depth);use('family',saved.family);use('fullRoute',saved.route);
 if(allNodes().some(s=>s.id===saved.up))preference=saved.up;
 catalogOptions();uploadOptions();
 use('upNode',saved.up);use('mirror',saved.mirror);use('secondNode',saved.second);
 for(const key of ['wan','system']){
   const id=saved.full?.[key];
   if(Number.isInteger(id)&&id>=0&&id<=999999999)savedFull[key]=id
 }
}
function saveModes(){
 if(!restored||D.testing)return;
 const data=JSON.stringify({direction,profile:$('profile').value,up:$('upNode').value,second:$('secondNode').value,
    mirror:$('mirror').value,depth:$('depth').value,family:$('family').value,route:$('fullRoute').value,full:savedFull});
 if(cachedPrefs!==data){try{localStorage.setItem(pickStore,data);cachedPrefs=data}catch(e){}}
}
function followJob(){
 const task=D.testing;
 root.querySelectorAll('#testModes button').forEach(el=>el.disabled=!!task);
 if(!task){if(sessionSeen)$('cal').checked=false;sessionSeen=0;return}
 const index=task.kind==='latency'?1:phasesFor.indexOf(task.kind);
 if(index<0)return;
 testKind=index;mark('testModes','t',index);
 if(sessionSeen===task.started)return;
 sessionSeen=task.started;
 if(index===0){
   $('family').value=task.family||'both';$('depth').value=task.depth||'standard'
 }else if(index===2){
   $('fullRoute').value=task.source||'wan';savedFull[$('fullRoute').value]=task.node??30852;$('cal').checked=!!task.calibration
 }else if(task.kind==='small'){
   if(task.direction)direction=task.direction;
   if(direction!=='up'&&task.mirror)$('mirror').value=task.mirror;
   if(direction!=='down'&&task.upload){preference=task.upload;$('upNode').value=task.upload}
   if(direction==='up'&&task.profile)$('profile').value=task.profile;
   uploadOptions();if(task.second)$('secondNode').value=task.second
 }
}
const currentRoute=()=>$('fullRoute').value;
const directory=()=>D.directory?.[currentRoute()]||{};
const fullRows=()=>directory().rows?.length?directory().rows:[defaultDuke];
const currentStation=()=>[...fullRows(),autoStation].find(v=>v.id===savedFull[currentRoute()]);
function delayOf(v){
 const a=directory().measured;
 if(!v.id||!a?.at||D.now-a.at>1800||!Object.hasOwn(a.values||{},v.id))return '';
 return a.values[v.id]==null?'未连通':a.values[v.id]+' ms'
}
const shortStation=v=>!v?'请选择节点':v.id?v.name+' · '+v.id:v.name;
function fullTools(){
 const a=directory(),rows=fullRows(),route=currentRoute(),key=JSON.stringify([route,rows]),selected=currentStation();
 if(key!==nodeListKey){
   html('node',[...rows,autoStation].map(v=>'<option value="'+v.id+'">'+esc(v.region+' · '+shortStation(v))+'</option>').join(''));
   nodeListKey=key
 }
 $('node').value=String(savedFull[route]);
 const known=selected&&delayOf(selected);
 html('selectFull','<small>'+rows.length+' 站</small><span>'+esc(shortStation(selected))+'</span>'+(known?'<b>'+esc(known)+'</b>':'')+'<span aria-hidden="true">⌄</span>');
 $('selectFull').title=selected?selected.region+' · '+shortStation(selected):'此前选择的站点已离开目录，请重新选择';
 const disabled=!!(D.testing||D.directory?.loading);
 for(const id of ['selectFull','node','fullRoute','cal'])$(id).disabled=disabled;
 for(const id of ['directoryRefresh','directoryPing'])$(id).disabled=disabled||stale||!D.online||!!D.trial||D.directory?.installed===false;
 text('directoryRefresh',D.directory?.loading?'更新中…':'刷新节点');
 text('testDesc',route==='wan'?'Ookla · 绑定当前 WAN 的 IPv4 地址，实际出口受路由影响。':'Ookla · 由路由器选择出口，可能经过代理。');
 const status=D.directory?.installed===false?'未安装 Ookla CLI':D.directory?.loading?'正在获取目录或检查节点 TCP 延迟…':
    a.error?a.error+'。已保留可用列表。':!selected?'先前选择的编号已离开列表，请重新选站。':!a.at?'仅有内置站，点「刷新节点」获取官方列表。':
    join(['官方目录 '+a.count+' 站',ts(a.at),D.now-a.at>86400?'建议刷新':'',selected.local?'':'可能跨区']);
 text('directoryState',status);
 $('directoryState').classList.toggle('attention',!!a.error||!selected||!a.at);
}
function modeTools(){
 const k=testKind,small=k===1,full=k===2,disabled=!!D.testing;
 for(const [i,id] of ['probeOptions','compactNodes','fullOptions'].entries())show(id,k===i);
 show('setupHeadline',!small);show('smallOptions',small);show('testDesc',!small);show('directoryState',full);
 text('cost',['少量探测','限定载荷','可能数 GB'][k]);
 $('bench').dataset.mode=kinds[k];
 if(small){drawSmall();conciseNodes()}
 else{
   show('pingProgress',false);
   if(full)fullTools();
   else{
     const v6=$('family').value==='v6';
     text('probeScope',(v6?'DNS · IPv6 公网':'DNS · 网关 · 公网')+'　56 B / 1400 B');
     text('testDesc','对比小包和大包的回包情况。单个目标未回应时，建议换时段再测。');
     $('family').disabled=$('depth').disabled=disabled
   }
 }
 saveModes()
}
$('aboutProbe').onclick=()=>modal('体检怎么看',blank('检查 DNS 解析和公网连通性。IPv4 会同时检查可用的运营商网关。每个目标分别发送 56 和 1400 字节的探测包。')+blank('回包偏少时，延迟只能代表已收到的回应。单次体检无法确认运营商限速。'),'知道了');
$('family').onchange=$('depth').onchange=$('fullRoute').onchange=drawTest;
$('node').onchange=()=>{if($('node').value!==''){savedFull[currentRoute()]=+$('node').value;drawTest()}};
function askDirectory(latency=false){
 const route=currentRoute(),n=fullRows().length;
 modal(latency?'检查 '+n+' 个节点的 TCP 延迟？':'刷新官方节点？',
   blank(routeLabel(route)+'。'+(latency?'逐站建立 TCP 连接，可能访问境外站点。只比较连接时间，不传输测速文件。':'向 Ookla 请求当前可用的官方站点列表。失败时保留已有目录，不会开始测速。')),
   latency?'测延迟':'刷新列表',()=>control('directory',{source:route,latency,confirm:true,confirm_region:latency},latency?'正在检查节点延迟':'正在读取官方目录'))
}
$('directoryRefresh').onclick=()=>askDirectory();
$('directoryPing').onclick=()=>askDirectory(true);
function openDirectory(){
 const route=currentRoute(),rows=fullRows().slice(),selected=savedFull[route],a=directory();
 const measured=a.measured&&D.now-a.measured.at<=1800?a.measured.values||{}:{};
 rows.sort((x,y)=>(measured[x.id]??Infinity)-(measured[y.id]??Infinity));
 modal('选择完整测速节点',
 '<div class="stationFilters fullFilter"><input id="stationFilter" type="search" aria-label="筛选完整节点" placeholder="地区、站名或编号"><select id="stationArea" aria-label="节点区域"><option value="all">全部地区</option><option value="home">中国大陆</option><option value="away">其他地区</option></select></div>'+
 '<div class="row"><small id="stationMeta"></small><button type="button" class="textbtn" id="pingList">测延迟</button></div><div class="stations" id="stationList"></div>'+
 '<p class="small">完整测速只列 Ookla 站点。连接延迟保留 30 分钟，自动选择可能跨区。</p>','关闭');
 function results(){
   const term=$('stationFilter').value.trim().toLowerCase(),scope=$('stationArea').value;
   const list=rows.filter(v=>(scope==='all'||v.local===(scope==='home'))&&[v.name,v.region,v.location,v.country,v.id].join(' ').toLowerCase().includes(term));
   text('stationMeta',join([list.length+' / '+rows.length+' 站',Object.keys(measured).length?'按建连时间排序':routeLabel(route)]));
   const line=v=>'<button type="button" data-full="'+v.id+'" aria-pressed="'+(v.id===selected)+'"><span><b>'+esc(v.name)+'</b><small>'+esc(join([v.region,v.id?'#'+v.id:'']))+'</small></span><span class="'+(measured[v.id]!=null?'passNode':'')+'">'+esc(v.id?delayOf(v)||'未测':'自动')+'</span></button>';
   html('stationList',(list.map(line).join('')||blank('没有符合条件的官方站点。'))+(!term&&scope==='all'?line(autoStation):''))
 }
 $('stationList').onclick=e=>{
   const b=e.target.closest('button[data-full]');if(!b||route!==currentRoute()||D.testing)return;
   savedFull[route]=+b.dataset.full;$('modal').close();drawTest()
 };
 $('pingList').disabled=$('directoryPing').disabled;
 $('pingList').onclick=()=>{$('modal').close();askDirectory(true)};
 $('stationFilter').oninput=$('stationArea').onchange=results;results()
}
$('selectFull').onclick=openDirectory;
function confirmFull(body,cal){
 const selected=currentStation(),route=currentRoute();
 if(!selected||D.testing||D.directory?.loading||!D.online||stale)return;
 Object.assign(body,{source:route,node:selected.id,confirm_full:true,confirm_region:!selected.local});
 const option=join([selected.region,shortStation(selected),routeLabel(route)]);
 modal(cal?'确认单次校准？':'确认完整测速？',blank(option)+
   '<div class="tip caution">会实际测试下载和上传，可能产生数 GB 流量，短时占满家中带宽。'+(!selected.local?'本次允许跨区，结果受跨境路径影响。':'')+'</div>'+
   blank('测试将向 Ookla 与测速服务器发送必要的网络测试数据。'+(route==='system'?'系统路径可能经过代理。':'绑定源地址，实际出口由路由决定。'))+
   (cal?blank($('calInfo').textContent):''),'开始完整测速',async()=>{
    if(currentRoute()!==route||currentStation()?.id!==selected.id||stale)throw new Error('路径或节点已变化，请重新确认。');
    await control('test',body,'已开始完整测速');$('cal').checked=false
   })
}
function sameSelection(t){
 if(!t||t.kind!==kinds[testKind])return false;
 if(testKind===0)return (t.family||'both')===$('family').value&&(t.depth||'standard')===$('depth').value;
 if(testKind===2)return !!currentStation()&&t.node===currentStation().id&&t.source===currentRoute()&&!!t.calibration===$('cal').checked;
 const p=smallPlan();
 if(t.direction!==direction||(t.profile||'normal')!==p.profile)return false;
 if(p.down&&(t.mirror||t.down_id)!==p.key)return false;
 if(p.up&&(t.upload?t.upload!==p.upload:!t.up_name||t.up_name!==labelByKey(p.upload)))return false;
 return (t.second||'')===p.second
}
function recentRecords(){
 // Keep the freshest status visible until the asynchronous archive read catches up.
 const seen=new Set();
 return [...(D.last||[]),...records].filter(v=>v&&!seen.has(v.started)&&seen.add(v.started)).sort((a,b)=>b.started-a.started)
}
function relevant(){
 if(!D)return null;
 if(D.testing)return D.testing;
 return recentRecords().find(sameSelection)||null
}

const meterNumber=v=>Number.isFinite(v)?String(+v.toFixed(v<10?3:v<100?2:1)):'—';
function probeTiles(m,running){
 const family=$('family').value;
 const parts=m?.probes||[],ok=m?.dns_ok;
 const q=(test,bytes)=>parts.find(p=>p.target===test&&p.size===bytes);
 const empty=running?'探测中':m?'无记录':'待检测';
 const addr=family==='v6'?'国内 IPv6':'国内 IPv4';
 const chosen=q(addr,56)?.mean!=null?addr:family==='both'&&q('国内 IPv6',56)?.mean!=null?'国内 IPv6':addr;
 const value=q(chosen,56)?.mean??null;
 const packet=(v,short=false)=>v?v.received+'/'+v.sent+(short?'':' 回包'):empty;
 const delay=v=>v?.mean!=null?meterNumber(v.mean)+' ms':v?'未响应':'—';
 const dns='<div class="dialCell testDns"><label>DNS 解析</label><b>'+(ok==null?'—':ok?'正常':'未通过')+'</b><p>'+(ok==null?empty:'耗时 '+(m.dns_ms??'—')+' ms')+'</p></div>';
 const gw=q('运营商网关',56),big=q('运营商网关',1400);
 const gateway=family==='v6'?'<div class="dialCell"><label>探测范围</label><b>IPv6</b><p>不检查 IPv4 网关</p></div>':
    '<div class="dialCell"><label>运营商网关</label><b>'+delay(gw)+'</b><p>'+(gw?'56 B · '+packet(gw)+'<br>1400 B · '+delay(big)+' · '+packet(big,true):m&&!running?'未取得网关样本':empty)+'</p></div>';
 const panel=target=>{
   const rows=[q(target,56),q(target,1400)];
   const lost=rows.some(v=>v&&v.received<v.sent);
   return '<div class="dialCell packetTile"><div class="row"><label>'+target+'</label><span class="'+(lost?'attention':'')+'">'+(lost?'回包不全':rows.every(v=>v?.received)?'已连通':empty)+'</span></div>'+
    rows.map((v,i)=>'<div class="sampleRow"><span>'+(i?'1400':'56')+' B</span><b>'+delay(v)+'</b><span>'+packet(v)+'</span></div>').join('')+'</div>'
 };
 const markup=dns+gateway+(family!=='v6'?panel('国内 IPv4'):'')+(family!=='v4'?panel('国内 IPv6'):'');
 if($('probeMetrics')._html!==markup){html('probeMetrics',markup);$('probeMetrics')._html=markup}
 return {value,chosen}
}
function stepLabels(m,side,running,error){
 const p=$('profile').value,probe=testKind===0,full=testKind===2;
 const list=probe?[['dns','DNS'],...($('family').value==='v6'?[]:[['probe','网关']]),
    ...($('family').value==='v6'?[]:[['probe','IPv4']]),...($('family').value==='v4'?[]:[['probe','IPv6']])]:
   [...(full?[['config','配置']]:[]),['probe',full?'节点延迟':'公网延迟'],
    ...(full||direction!=='up'?[['down','下载']]:[]),...(full||direction!=='down'?[['up',!full&&direction==='up'&&p==='compare'?'双站上传':'上传']]:[])];
 const duringConfig=full&&running&&side==='probe'&&!m?.idle;
 const selected=duringConfig?'config':probe&&running&&m?.dns_ok==null?'dns':side;
 const signature=JSON.stringify([list,selected,running,error,!!m]);
 if($('steps')._key===signature)return;
 $('steps')._key=signature;
 html('steps',list.map(([tag,name],i)=>'<span class="'+(!error&&m&&tag===selected&&(!probe||running||name===($('family').value==='v6'?'IPv6':'IPv4'))?'on':'')+'">0'+(i+1)+'　'+name+'</span>').join(''))
}
function errorCard(m){
 const full=testKind===2,probe=testKind===0,cancelled=m.state==='cancelled';
 const note=m.detail||(probe?'未收到目标回应，可更换地址族或稍后重试。':'本次没有可用结果，请检查连接后再试。');
 const title=cancelled?'本次已停止':m.station_mismatch?'站点编号未能核对':/超时/.test(note)?'连接超时':'请检查连接';
 const signature=JSON.stringify([title,note,m.started]);
 if($('errorPane')._key===signature)return;
 $('errorPane')._key=signature;
 html('errorPane','<div class="failCard"><p>'+esc(join([full?'Ookla':perfName(m),durationText(m)]))+'</p><h3>'+title+'</h3><p>'+esc(note)+'</p>'+
  (full?'<div class="repair"><button type="button" id="switchStation">换个节点</button><button type="button" id="retryDirectory">刷新节点</button></div>':'')+'</div>');
 if(full){
  $('switchStation').onclick=()=>$('selectFull').click();
  $('retryDirectory').onclick=()=>$('directoryRefresh').click()
 }
}

function speedTiles(m,running,side){
 const full=testKind===2,compare=!full&&direction==='up'&&$('profile').value==='compare';
 const showUp=full||direction!=='down',showDown=full||direction!=='up';
 const k=showDown?'down':'up';
 const flat=!full&&direction!=='both'&&!compare&&!m?.trace?.[k]?.length;
 const cells=$('speedMetrics');
 cells.classList.toggle('plainSample',flat);
 show('singleFacts',flat);
 if(flat){
   const bytes=m?.[k+'_bytes'],elapsed=m?.[k+'_sec'],before=k==='up'?'upload':'download';
   const amount=m?size(bytes):k==='up'?$('profile').value==='micro'?'256 KiB':'低于 29 MiB':(smallPlan().sel?.mib||8)+' MiB';
   const ceiling=m?.limits?.[before]??(m?null:D.hardware[before]);
   const facts=[[m?'已确认样本':'样本预算',amount],[m?'传输用时':'测速方向',m?elapsed!=null?fmt(elapsed)+' 秒':'—':dirLabels[direction]],[m?'当时 SQM':'当前 SQM',ceiling?rate(ceiling):'—']];
   html('singleFacts',facts.map(([a,b])=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b></div>').join(''))
 }
 const tt=full?'节点':'公网 IPv4 ';
 txtMeter('pingName',tt+'延迟');txtMeter('jitterName',tt+'抖动');
 txtMeter('meterPing',meterNumber(m?.idle?.mean));txtMeter('meterJitter',meterNumber(m?.idle?.jitter));
 $('speedMetrics').classList.toggle('single',!showDown||!showUp);
 show('compareMetrics',compare);
 if(compare){
   const a=[smallPlan().upload,smallPlan().second];
   html('compareMetrics','<label>分别上传 512 KiB</label>'+a.map((id,i)=>{
     const s=m?.samples?.find(q=>q.id===id)||m?.samples?.[i];
     return '<div class="stationValue"><span>'+esc(labelByKey(id))+'</span><b>'+esc(s?.up!=null?meterNumber(s.up)+' Mbps':s?.error?'未完成':running?'等待结果':'—')+'</b></div>'
   }).join(''))
 }
 for(const [k,n] of [['down','Down'],['up','Up']]){
   const visible=!compare&&(k==='down'?showDown:showUp);
   show('cell'+n,visible);
   if(!visible)continue;
   const active=running&&k===side;
   const value=active?m?.rate??m?.[k]:m?.[k];
   const data=m?.trace?.[k]||[],num=meterNumber(value);
   $('cell'+n).classList.toggle('current',active);
   txtMeter('meter'+n,num);
   txtMeter('tag'+n,active?'实时估算':value==null?'':m?.changed?'仅供参考':'实测');
   const amount=m?.[k+'_bytes'];
   const empty=running?'等待该阶段数据':m?'未取得结果':full?(k==='up'?'上传到所选站点':'从所选站点下载'):'等待开始';
   const label=value!=null?join(['约 '+fmt(value/8)+' MB/s',amount&&!flat?size(amount):'']):empty;
   txtMeter('convert'+n,label);
   const canvas=$('line'+n);
   canvas.hidden=!data.length;
   if(data.length)spark('line'+n,data,k)
 }
}
function testTarget(m){
 if(m?.kind==='latency')return 'TCP 建连检查';
 if(testKind===2)return join([m?.actual_node&&m.actual_node!==m.node?(m.server||'实连站')+' #'+m.actual_node:shortStation(currentStation()),routeLabel(currentRoute())]);
 if(!testKind)return join([$('family').selectedOptions[0]?.textContent,$('depth').selectedOptions[0]?.textContent]);
 const plan=smallPlan();
 return join([plan.down?(m?.down_name||plan.sel?.name||'自动选站'):'',plan.up?plan.stations.join(' / '):''])
}
function renderMeter(){
 if(!D||tab!=='test')return;
 const r=relevant(),running=!!D.testing;
 const m=running&&liveMeter?.started===r?.started?Object.assign({},r,liveMeter):r;
 const checking=m?.kind==='latency',probe=testKind===0,full=testKind===2;
 const failed=!running&&['failed','cancelled'].includes(m?.state);
 const warn=!running&&(m?.state==='partial'||m?.changed||probe&&m&&(m.dns_ok===false||m.probes?.some(p=>p.received<p.sent)));
 const empty=!m||checking;
 const s=running?m.side||(m.phase?.startsWith('下载')?'down':/^(上传|对比上传)/.test(m.phase)?'up':'probe'):
   probe?'probe':m?.up!=null?'up':m?.down!=null?'down':!full&&direction==='up'?'up':'down';
 let value=failed||empty?null:running&&s!=='probe'?m.rate??m[s]:s==='probe'?m.idle?.mean:m[s];
 const tone=failed?m.state==='cancelled'?'ready':'error':warn?'warn':empty?'ready':s;
 $('bench').dataset.stage=tone;
 show('probeMetrics',probe&&!failed);show('speedMetrics',!probe&&!failed);show('errorPane',failed);
 show('partialResult',!!warn&&!failed);
 const warning=m?.detail|| (probe?'有目标未回应，请结合其他目标和时段复核。':'测试条件有变化，仅供参考。');
 if(warn)txtMeter('partialResult',warning);
 let desc='';
 if(failed){errorCard(m);if(full){$('switchStation').disabled=$('selectFull').disabled;$('retryDirectory').disabled=$('directoryRefresh').disabled}}
 else if(probe){
   const h=probeTiles(m,running);value=h.value;desc=h.chosen+' · 56 B'
 }else speedTiles(checking?null:m,running,s);
 if(checking)txtMeter('pingProgress',m.phase+' · 延迟为 TCP 建连耗时');
 stepLabels(checking?null:m,s,running,failed);
 let scale=s==='probe'?200:s==='up'?D.cfg.plan_up:D.cfg.plan_down;
 if(value!=null&&value>scale)scale=[10,20,50,100,200,500,1000,2500,5000,10000].find(n=>n>=value)||Math.ceil(value/100)*100;
 if(!(scale>0))scale=100;
 const label=stale?'状态待更新':running?m.phase||'准备中':failed?m.state==='cancelled'?'已停止':'测试失败':
   !m?full&&!currentStation()?'请重新选站':full&&D.directory?.installed===false?'测速工具未安装':'准备就绪':warn?'请检查结果':probe?'最近体检':s==='up'?m.profile==='compare'?'末次成功样本':'上次上传':'上次下载';
 const shortLabel=running&&label.length>11?(label.split(' · ')[0]||'测试中'):label;
 txtMeter('dialValue',meterNumber(value));
 $('dialValue').classList.toggle('longNumber',meterNumber(value).length>6);
 txtMeter('dialUnit',failed||empty?'':s==='probe'?'ms':'Mbps');
 txtMeter('dialAlt',failed?'未记录有效读数':checking?'TCP 建连':!m?'':s==='probe'?desc||(full?'节点延迟':'公网 IPv4'):(value!=null?'约 '+fmt(value/8)+' MB/s':''));
 txtMeter('dialLabel',shortLabel);
 txtMeter('dialSource',testTarget(m));
 const sent=join([m?.down_bytes?'↓ '+size(m.down_bytes):'',m?.up_bytes?'↑ '+size(m.confirmed_bytes||m.up_bytes):'']);
 const live=running?join(['已用 '+Math.floor(Math.max(0,stampTime()-m.started))+' 秒',m.expected?size(m.transferred)+' / '+size(m.expected):m.fraction!=null?Math.round(m.fraction*100)+'%':sent]):'';
 txtMeter('dialUse',running?live:m?join([ts(m.started),failed?'':sent||durationText(m)]):full?'此节点和路径暂无同条件记录':probe?'当前设置暂无体检记录':'当前组合暂无测速记录');
 updateDial(value??null,scale,tone);
 if(failed&&!running)html('run',symbol('speed')+(m.state==='failed'?'重试':'重新开始')+(full&&$('cal').checked?'单次校准':labels[testKind]))
}

 function editDevice(r){
    const p=r.pref||{};
    modal('设备设置',blank(join([r.name,r.ip,r.mac]))+
        '<label class="lab">设备备注<input id="nickname" maxlength="30" type="text" value="'+esc(p.name||'')+'"></label>'+
        '<label class="lab">设备提醒线（GB）<input id="dailyLimit" type="number" min="0" max="1000" value="'+(p.daily||0)+'"></label>'+
        '<label class="lab">保护时单机最高 Mbps<input id="deviceCap" type="number" min="0" step=".5" value="'+((p.cap||0)/1000)+'"></label>'+
        '<p class="small">0 表示不另设上限或不提醒。设备用量按最近 24 个整点时段估算。</p>'+
        '<label class="checkline"><input id="exempt" type="checkbox" '+(p.exempt?'checked':'')+'>免单机限制，保留公共保护</label>'+
        '<label class="lab">临时放行<select id="mins"><option value="-1">维持当前状态</option><option value="0">取消放行</option><option value="15">15 分钟</option><option value="30">30 分钟</option><option value="60">1 小时</option></select></label>'+
        '<p class="small">放行只撤销针对这台设备的单独限速。所有上传继续计入公网总量。</p>','保存',async()=>{
            const patch={mac:r.mac,name:$('nickname').value,daily:+$('dailyLimit').value,cap:Math.round(1000*+$('deviceCap').value),exempt:+$('exempt').checked};
            const mins=+$('mins').value;
            await control('device',patch,'设备设置已保存');
            if(mins>=0)await control('pass',{mac:r.mac,minutes:mins},mins?'已开始临时放行':'放行已取消');
            deviceList()
        })
 }
 async function loadPC(display){
    try{
     const pick=pcPicker(),n=++pcLoadId;
     lastPcKey=pick?.id+'-'+pick?.updated;
     const rec=pick?await history('pc',{id:pick.id}):{days:[]};
     if(n!==pcLoadId)return;
     pc=rec.days||[];
     if(display){
       text('pcNote',pc.length?'Windows 日账 · '+pc[0].day+' 至 '+pc.at(-1).day+' · 同步时间 '+ts(rec.updated):'尚无日账。只使用路由器的上行监测和保护时，可以跳过电脑配对。');
       show('pcChartWrap',!!pc.length);
       if(pc.length){
         slots.daily.i=pc.length-1;
         draw('daily');
         text('pcSummary','这 '+pc.length+' 天中有 '+pc.filter(x=>x.gb>50e9).length+' 天发送量超过 50 GB。电脑统计与公网流量不可相加。')
       }
     }
     if(tab==='rules')model()
    }catch(e){if(display)text('pcNote',msg(e))}
 }
 $('pcReload').onclick=()=>loadPC(true);
 async function days(){
   try{
    const a=await history('days',{days:+$('span').value});
    html('histBody','<p class="plain">本机累计记录 '+a.length+' 天，共上传 '+size(sum(a.map(v=>v[1])))+'。点击日期可看各小时记录。</p><div class="scrollbox"><table><thead><tr><th>日期</th><th>上传</th><th>下载</th><th>记录时长</th></tr></thead><tbody>'+a.reverse().map(v=>'<tr><td><button class="textbtn" data-date="'+esc(v[0])+'">'+esc(v[0])+'</button></td><td>'+size(v[1])+'</td><td>'+size(v[2])+'</td><td>'+Math.min(24,v[3]/3600).toFixed(1)+' h</td></tr>').join('')+'</tbody></table></div><p class="subhead">按本地日期统计，首日和今天可能不满 24 小时。最近 180 天保留小时记录。</p>');
    $('histBody').querySelectorAll('[data-date]').forEach(x=>x.onclick=async()=>{
      try{const v=await history('hours',{date:x.dataset.date});
        modal(x.dataset.date+' 分时记录',v.length?'<table><thead><tr><th>时段起点</th><th>上传</th><th>下载</th></tr></thead><tbody>'+v.map(q=>'<tr><td>'+ts(q[0]*3600).slice(-8,-3)+'</td><td>'+size(q[1])+'</td><td>'+size(q[2])+'</td></tr>').join('')+'</tbody></table>':blank('没有小时数据。'),'关闭')
      }catch(e){notify(msg(e),true)}
    })
   }catch(e){html('histBody',blank(msg(e)))}
 }
 $('span').onchange=days;
 async function usage(n){
    sub=n;mark('usubs','u',n);root.querySelectorAll('.usection').forEach(s=>s.hidden=s.id!==n);
    if(n==='devices')deviceList();if(n==='pc')loadPC(true);if(n==='history'){days();draw('wan')}if(n==='bills'){months();protocols(true)}
    if(n==='events'){try{events('eventRows',await history('events'))}catch(e){html('eventRows',blank(msg(e)))}}
 }
 $('reloadEvents').onclick=()=>usage('events');onButtons('usubs','u',usage);
 const kinds=['probe','small','full'],labels=['线路体检','小流量测速','完整测速'];
 const desc=[
   '对比网关与国内公网 IPv4、IPv6 的 56 和 1400 字节探测，检查 DNS。部分节点可能少回包，不能单独据此判断运营商限速。',
   '比较不同镜像时，选「只测下载」就能省去上传测试。',
   '使用路由器上已装的 Ookla Speedtest CLI。完整测试可能产生数 GB 流量。使用自动选点时可能连接境外服务器。测试会向 Ookla 及节点发送必要的网络测试数据。'];
 function tests(i){
    testKind=+i;mark('testModes','t',i);
    if(+i!==2)$('cal').checked=false;
    if(D)drawTest()
 }
 let direction='up',catalog='',records=[],recentMarkup='',countTimer,coolEnd=0,lastEnded=0;
 function countDown(){
    clearTimeout(countTimer);
    if(!D||tab!=='test'||!host.isConnected)return;
    const ended=D.last_test_time||(D.last[0]||{}).ended||0,now=performance.now();
    const until=now+Math.max(0,Math.min(15,ended+15-D.now))*1000;
    if(ended!==lastEnded){coolEnd=until;lastEnded=ended}
    else if(ended)coolEnd=Math.min(until,coolEnd);
    const rest=D.testing?0:Math.max(0,Math.ceil((coolEnd-now)/1000));
    $('latencyQuick').disabled=stale||!!D.trial||!!D.testing||rest>0;
   $('run').disabled=stale||!!D.trial||!D.online||!!D.testing||rest>0||(testKind===2&&(!currentStation()||!!D.directory?.loading||D.directory?.installed===false))||(testKind===1&&((direction!=='up'&&!D.mirrors?.length)||(direction!=='down'&&!D.uploads?.length)));
    text('testTime',D.testing?'可主动停止':rest?rest+' 秒后可再测':testKind===2?'完整测速可能消耗数 GB 流量':'两次测试间隔 15 秒');
    if(rest>0)countTimer=setTimeout(countDown,1000)
 }
 function showRecent(){
    const seen=new Set(),rows=[];
    for(const r of records){
       if(r.kind!=='small'||!r.down_id||!r.down_bytes||!(r.down>0)||!['ok','partial'].includes(r.state)||r.changed||seen.has(r.down_id))continue;
       seen.add(r.down_id);rows.push(r);if(rows.length===5)break
    }
    const visible=testKind===1&&direction!=='up'&&rows.length>0;
    show('recentMirrors',visible);if(!visible)return;
    const high=Math.max(...rows.map(r=>r.down));
    const comparable=rows.length>1&&rows.every(r=>r.down_bytes===rows[0].down_bytes&&(r.limits||{}).download===(rows[0].limits||{}).download);
    const body=rows.map(r=>'<div class="recSite"><div class="row"><b>'+esc(r.down_name)+'</b><strong>'+esc(r.down)+' Mbps</strong></div>'+
       '<small>'+esc(ts(r.started))+' · '+esc(mib(r.down_bytes))+'</small>'+
       (comparable?'<div class="track"><i style="width:'+(100*r.down/high).toFixed(2)+'%"></i></div>':'')+'</div>').join('');
    if(recentMarkup!==body){
        html('recentSites',body);recentMarkup=body
    }
    text('recentNote',rows.length===1?'再测一个镜像，就能在这里对比下载结果。':comparable?'每站取最近一次结果，短测速度包含建连时间。':'样本大小或下载上限不同，建议在相同条件下复测。')
 }
 const dirLabels={both:'双向测速',down:'只测下载',up:'只测上传'};
 const mib=n=>(Number(n)/1048576).toFixed(2).replace(/\.00$/,'')+' MiB';
 function catalogOptions(){
    const rows=D.mirrors||[],key=JSON.stringify([rows,D.node_times||{}]);
    if(key===catalog)return;
    const before=$('mirror').value,groups=new Map();
    for(const src of rows){
      if(!groups.has(src.group))groups.set(src.group,[]);
      groups.get(src.group).push('<option value="'+esc(src.id)+'">'+esc(src.name)+esc(latencyLabel('down',src.id))+(src.mib<8?' · '+src.mib+' MiB':'')+'</option>');
    }
    html('mirror','<option value="auto">自动选择</option>'+Array.from(groups,([area,items])=>'<optgroup label="'+esc(area)+'">'+items.join('')+'</optgroup>').join(''));
    if(rows.some(m=>m.id===before))$('mirror').value=before;
    text('mirrorCount',rows.length?'可选 '+rows.length+' 站':'请刷新页面获取列表');
    catalog=key
 }
 function smallPlan(){
    const key=$('mirror').value,sel=(D.mirrors||[]).find(row=>row.id===key);
    const down=direction!=='up',up=direction!=='down';
    const target=down?(sel?sel.name+'（仅此站）':'自动选站，失败时最多尝试 3 站'):'';
    const profile=direction==='up'?$('profile').value:'normal';
    const upload=up?$('upNode').value:'duke';
    const second=profile==='compare'?(($('secondNode').value!==upload&&$('secondNode').value)||otherNode(upload)):'';
    const stations=[upload,second].filter(Boolean).map(k=>(D.uploads||[]).find(q=>q.id===k)?.name||(k==='duke'?'昆山杜克大学':'中国移动香港'));
    const budget=join([down?'下载最多 '+(sel?sel.mib:8)+' MiB':'',up?(profile==='compare'?'上传共 1 MiB':profile==='micro'?'上传 256 KiB':'上传低于 29 MiB'):'']);
    return {key:down?key:'auto',target,sel,down,up,budget,profile,upload,second,stations}
 }
 function drawSmall(){
    catalogOptions();uploadOptions();
    const plan=smallPlan();
    show('downloadOptions',plan.down);show('uploadOptions',plan.up);
    text('mirrorHelp',plan.sel?plan.sel.host+' · 只测此站，失败不切换':'失败时自动换站，最多 3 站共用一次下载额度。');
    text('smallBudget',plan.budget);
    show('sampleLine',direction==='up');
    show('secondLine',plan.profile==='compare');
    text('regionHint',plan.second?'依次向'+plan.stations.join('和')+'各传 512 KiB。跨区域结果只用于对照。':plan.upload!=='duke'?'已选跨区上传站。仅供路径对照，不能用于判断本地带宽上限。':plan.profile==='micro'?'仅确认小样本能否上传，结果含建连时间。':'路由器发起，按对端确认量计速。');
    $('upNode').disabled=$('profile').disabled=$('secondNode').disabled=!!D.testing;
    text('testDesc',direction==='up'?'更改样本规格和上传站。上行结果按对端确认量计算。':desc[1]);
    show('testDesc',direction!=='down');
    $('mirror').disabled=!!D.testing;
    show('testDesc',false);
 }
 $('mirror').onchange=$('upNode').onchange=$('secondNode').onchange=$('profile').onchange=drawTest;
 function sampleDetails(r){
    if(r.kind!=='small'||!r.direction)return '';
    const list=r.mirror_failures||[];
    const extra=list.map(f=>f.name+' · '+f.reason+'（'+size(f.bytes)+'）');
    const details=join([r.down_id?(r.mirror==='auto'?'自动选站':'指定镜像'):'',r.down_bytes?'下载样本 '+mib(r.down_bytes):'',r.up_bytes?'上传样本 '+mib(r.up_bytes):'']);
    let body=details?'<p class="small sample">'+esc(details)+'</p>':'';
    if(list.length&&(r.down_id||list.length>1)){
       const note=r.down_id?'已换站，下载共用 '+mib(r.down_total_bytes):'未完成的镜像请求';
       body+='<div class="tip caution">'+esc(note)+'<br>'+extra.map(esc).join('<br>')+'</div>'
    }
    if(r.samples?.length)body+='<div class="inset spaced-sm">'+r.samples.map(s=>noteCell(s.name,s.up==null?(s.error||'无结果'):s.up+' Mbps · '+mib(s.bytes))).join('')+'</div>';
    if(r.profile==='micro')body+=blank('微量预检只验证可用性，不能说明套餐峰值。');
    return body
 }
 function displayTest(r){
   if(!r)return blank('尚无测试记录。');
   const state={ok:'已完成',partial:'部分完成',cancelled:'已停止',failed:'未完成',running:'测试中'};
   let body='<div class="row"><b>'+esc(labels[kinds.indexOf(r.kind)]||'测试')+' · '+esc(state[r.state])+'</b><small>'+ts(r.started)+'</small></div>';
   if(r.state==='running')return body+'<div class="spinner"></div>'+blank(r.phase+' · 已用 '+Math.max(0,D.now-r.started)+' 秒');
   if(r.kind==='probe'){
     body+='<p class="plain">DNS '+(r.dns_ok?'成功，约 '+r.dns_ms+' ms':'解析未通过')+'</p>';
     if(r.probes)body+='<table><thead><tr><th>目标 · 字节</th><th>回包</th><th>平均延迟</th></tr></thead><tbody>'+r.probes.map(q=>'<tr><td>'+esc(q.target)+' · '+q.size+'</td><td>'+q.received+'/'+q.sent+'</td><td>'+(q.mean==null?'无回包':q.mean+' ms')+'</td></tr>').join('')+'</tbody></table>';
     if(r.probes&&r.probes.some(q=>q.received<q.sent))body+='<div class="tip caution">存在丢包或节点不响应，建议换时段复测并结合真实上传判断。</div>';
   }else{
     if(r.kind==='full')body+=blank(join([routeLabel(r.source),r.node?'指定 '+r.node:'自动选择','实连 '+(r.actual_node||'未确认'),durationText(r)]));
     if(r.server)body+=blank(r.server);body+=sampleDetails(r);
     body+='<div class="kpis">'+infoPair('下载',r.down!=null?r.down+' Mbps':r.direction==='up'?'未测试':'未取得')+infoPair('上传',r.up!=null?r.up+' Mbps':r.direction==='down'?'未测试':'未取得')+infoPair(r.kind==='small'?'公网 IPv4 延迟':'节点延迟',r.idle&&r.idle.mean!=null?r.idle.mean+' ms':'—')+infoPair('抖动',r.idle&&r.idle.jitter!=null?r.idle.jitter+' ms':'—')+'</div>';
     if(r.up_latency!=null||r.down_latency!=null)body+=blank('负载延迟 · 下载 '+(r.down_latency??'—')+' ms，上传 '+(r.up_latency??'—')+' ms');
     if(r.loss!=null)body+=blank('节点丢包率 '+Number(r.loss).toFixed(2)+'%');
     if(r.changed&&!r.station_mismatch)body+='<div class="tip caution">测试中保护档位发生变化，此次结果不用于校准。</div>';
     if(r.calibration)body+=blank('本次为临时下载校准，实际恢复状态以首页的 SQM 上限为准。');
     if(r.limits)body+='<p class="small">测试时 SQM 下载 '+rate(r.limits.download)+'，上传 '+rate(r.limits.upload)+'</p>'
   }
   if(r.detail)body+='<div class="tip caution">'+esc(r.detail)+'</div>';
   return body+'<p class="small spaced-sm">期间全家公网 ↑ '+size(r.wan_tx)+'　↓ '+size(r.wan_rx)+'<br>路由器最高单核 '+(r.peak||0)+'% · 路由器本地 TCP 重传增加 '+(r.retrans||0)+' 段</p>'
 }
 function drawTest(){
   restoreModes();followJob();
   text('testTag',stale?'状态待更新':D.testing?'测试中':D.online?'宽带已连接':'宽带未连接');
   const h=D.hardware,cal=$('cal').checked&&testKind===2;
   show('run',!D.testing);show('cancel',!!D.testing);
   show('calInfo',cal);
   modeTools();
   text('calInfo','本次将下载上限从 '+rate(h.download)+' 临时调到 '+Math.min(2500,D.cfg.plan_down*1.1).toFixed(0)+' Mbps，结束后自动恢复。不会解除上传限制。');
   html('run',symbol('speed')+(cal?'确认校准':testKind===1?'开始'+({both:'双向测速',down:'下载测速',up:'上传测速'})[direction]:'开始'+labels[testKind]));
   countDown();showRecent();renderMeter();syncMeter();
   const last=relevant();
   const old=testKind===2&&currentStation()&&!last&&recentRecords().find(t=>t.kind==='full'&&t.node===currentStation().id&&!t.source&&t.state==='failed');
   html('result',old?'<p class="eyebrow">旧版记录 · 接口绑定方式已更换</p>'+displayTest(old):
     last?(D.testing?'':'<p class="eyebrow">同条件记录</p>')+displayTest(last):blank('当前条件暂无记录。可在下方查看全部测速历史。'));
   html('upgrade',[
    '当前套餐记录为 '+D.cfg.plan_down+'M 下行、'+D.cfg.plan_up+'M 上行。套餐改变后先到保护设置中更新。',
    '宽带侧 '+link(h.wan)+'，局域网最快 '+link(Math.max(0,...h.lan.map(x=>x[1]||0)))+'。网口协商速度不能替代实际测速。',
    'SQM 限制为下载 '+rate(h.download)+'、上传 '+rate(h.upload)+'。当前 CPU 最忙单核约 '+D.cpu+'%。'
   ].map((s,i)=>'<div><b>'+(i+1)+'</b><span>'+esc(s)+'</span></div>').join(''));
   const m=D.last.find(t=>t.kind==='full'&&t.state==='ok'&&t.calibration&&!t.changed&&t.down);
   text('calSuggestion',m?'最近一次下载校准结果 '+m.down+' Mbps。参考下载上限 '+Math.floor(Math.min(m.down,D.cfg.plan_down)*.93)+' Mbps，需结合其他节点和满载延迟复核。':'建议先做线路体检。升级千兆后，若日常速度仍卡在旧上限，可主动选择下载校准。');
   if((D.last[0]?.started||0)!==seenTest){seenTest=(D.last[0]||{}).started;testLog()}
 }
 $('cal').onchange=drawTest;onButtons('testModes','t',tests);
 $('run').onclick=()=>{
    const i=testKind,cal=i===2&&$('cal').checked;
    const body={kind:kinds[i],node:i===2?+$('node').value:0,calibration:cal,confirm_calibration:cal,confirm:true};
    if(!i){Object.assign(body,{family:$('family').value,depth:$('depth').value});control('test',body,'开始体检').catch(()=>{});return}
    if(i===1){
       const plan=smallPlan();
       body.mirror=plan.key;body.direction=direction;
       Object.assign(body,{profile:plan.profile,upload:plan.upload,second:plan.second,confirm_region:!!plan.second||plan.upload!=='duke'});
       const routes=[plan.down?'下载 · '+plan.target:'',plan.up?'上传 · '+plan.stations.join(' 和 '):''].filter(Boolean);
       const descText=routes.map(blank).join('')+(body.confirm_region?blank(regionInfo([plan.upload,plan.second])):'')+'<div class="tip">'+esc(plan.budget)+'</div>'+blank('短时测速包含建连时间，结果会受节点和线路影响。流量照常计入全家用量。');
       modal('确认'+dirLabels[direction]+'？',descText,'开始测速',()=>control('test',body,'测速已启动'));return
    }
    confirmFull(body,cal)
 };
 $('cancel').onclick=()=>control('cancel',{},'正在停止').catch(()=>{});
 function historyTitle(r){
    const label=perfName(r);
    const site=r.kind==='full'?join([r.actual_node||r.node||'自动',routeLabel(r.source)]):r.down_name||(r.direction==='up'?r.up_name:'');
    const numbers=join([r.down!=null?'↓ '+r.down+' Mbps':'',r.up!=null?'↑ '+r.up+' Mbps':'']);
    const state={ok:numbers?'':'完成',failed:'未完成',partial:'部分完成',cancelled:'已停止'};
    return '<span>'+esc(join([ts(r.started),label,site]))+'</span><span>'+esc(join([numbers,state[r.state]]))+'</span>'
 }
 function paintLog(){
   const a=records;
   html('testLog',a.map(r=>'<details><summary>'+historyTitle(r)+'</summary><div class="dash">'+displayTest(r)+'</div></details>').join('')||blank('暂时没有测速历史。'));
   renderUpHistory();showRecent()
 }
 let logRequest=0;
 async function testLog(){
    const n=++logRequest;
    try{const a=await history('tests');if(n!==logRequest)return;records=a;allRead=false;paintLog();if(tab==='test')drawTest()}
    catch(e){records=[];showRecent();html('testLog',blank(msg(e)))}
 }
 $('reloadTests').onclick=testLog;


 const thresholds=[['hour','近 1 小时',2,25],['six','近 6 小时',4,65],['day','近 24 小时',6,120],['budget','紧急保护',8,200]];
 const fields=[['plan_down','套餐下载',500],['plan_up','套餐上传',100],['rate1','一级单机',12],['rate2','二级单机',4],['rate3','三级单机',2],['group','三级合计',4],['emergency','紧急合计',2]];
 const defaults={hour:8,six:18,day:35,budget:40,week:150,cooldown:10,rate1:12000,rate2:4000,rate3:2000,group:4000,emergency:2000,strict:0};
 html('ranges',thresholds.map(([key,label,min,max])=>'<label class="lab spaced">'+label+'<output id="v'+key+'" for="'+key+'"></output><input class="range" type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="1"></label>').join(''));
 html('caps',fields.map(([key,name])=>'<label class="lab">'+name+'<input id="'+key+'" type="number" min="0.5" step="'+(key.startsWith('plan')?1:.5)+'"></label>').join(''));
 function edit(){editing=true;model()}
 function loadRules(input){
    const c=input||D.cfg;editing=!!input;strict=c.strict;
    for(const [k] of thresholds){$(k).max=Math.max(+$(k).max,c[k]);$(k).value=c[k]}
    for(const [k] of fields)$(k).value=c[k]/(k.startsWith('plan')?1:1000);
    $('enabled').checked=!!c.enabled;$('week').value=c.week;$('cooldown').value=c.cooldown;model()
 }
 function readRules(){
    let o={strict,enabled:+$('enabled').checked,week:+$('week').value,cooldown:+$('cooldown').value};
    for(const [k] of thresholds)o[k]=+$(k).value;
    for(const [k] of fields)o[k]=Math.round(+$(k).value*(k.startsWith('plan')?1:1000));
    return o
 }
 function model(){
    const c=readRules();
    for(const [k] of thresholds)text('v'+k,c[k]+' GB');
    mark('strict','s',strict);
    const labels=[['触发用量','主要设备',strict?'全家总上限':'大包合计'],['1 小时 '+c.hour+' GB',rate(c.rate1),'不另限'],['6 小时 '+c.six+' GB',rate(c.rate2),'不另限'],['24 小时 '+c.day+' GB',rate(c.rate3),rate(c.group)],['24 小时 '+c.budget+' GB','共享上限',rate(c.emergency)]];
    html('policy',labels.map((q,i)=>'<div class="rule '+(i?'':'head')+'">'+q.map(a=>'<span>'+esc(a)+'</span>').join('')+'</div>').join(''));
    text('ruleTip',strict?'严格模式会调整全家 CAKE 上限，可能影响下载、语音和 NAS 远程访问。':'先限制近 5 分钟上传占比至少一半且发送了 2 MB 的主要设备。三级和紧急档限制可识别的局域网外发大包。小包及路由器自身流量仍计入公网总量。软预算不会断网。');
    $('ruleTip').classList.toggle('caution',!!strict);
    text('recoveryText','提醒线为 1 小时 '+Number((c.hour*.75).toFixed(2))+' GB 或 24 小时 '+Number((c.budget*.5).toFixed(2))+' GB。恢复线依次为 '+[c.hour/2,c.six*2/3,c.day*6/7,c.budget*.9].map(x=>Number(x.toFixed(2))).join(' / ')+' GB。连续满足恢复条件后逐级解除。');
    let stats=estimate(c);
    if(!(c.hour<c.six&&c.six<c.day&&c.day<c.budget&&c.budget<=c.week))stats='门槛需按小时、6 小时、24 小时、紧急保护、7 天依次调高。';
    text('prediction',(editing?'未保存 · ':'')+stats)
 }
 $('rules').querySelectorAll('input:not(#sqmDown):not(#sqmUp)').forEach(k=>k.oninput=edit);
 onButtons('strict','s',x=>{strict=+x;edit()});
 $('reset').onclick=()=>loadRules(Object.assign({},D.cfg,defaults));
 $('undo').onclick=()=>loadRules();
 function commit(){
   const patch=readRules(),info=patch.enabled?'将根据现有滚动流量立即判断档位。':'将撤销临时限速，保留统计。';
   modal('保存上行保护设置？',blank(info)+blank(patch.strict?'已选择严格模式，三级或紧急档可能限制全家的上行速度。':'普通模式优先限制持续上传的设备。')+blank('套餐输入只用于比较，原有 SQM 配置不变。'),'保存并应用',async()=>{
       await control('config',patch,'设置已保存');loadRules();if(D.problem)notify(D.problem,true)
   })
 }
 $('commit').onclick=commit;$('commit2').onclick=commit;
 $('release').onclick=()=>modal('关闭自动限速？',blank('撤销本插件限速并停止正在进行的测速。继续记录用量，不关闭原有 SQM。'),'关闭并恢复',async()=>{await control('release',{},'已切为仅统计');loadRules()});
 async function refresh(forced){
   const serial=++refreshId;
   try{
      const state=check(await withTimeout(UGstatus(),7500));
      if(serial!==refreshId)return;
      const t=performance.now();
      if(!D||state.now!==D.now||!lastProgress)lastProgress=t;
      stale=t-lastProgress>20000;lastRead=t;
      D=state;restoreModes();
      const notes=[D.problem,D.deviceError,!D.watchdog?'保护看门狗尚未就绪':'',stale?'数据可能延迟，请核对电脑和路由器时钟':'',D.coverage[2]<1400?'记录还未覆盖完整 24 小时，未记录部分不会被估算。':''];
      text('alert',join(notes));show('alert',!!notes.some(Boolean));text('topState',stale?'数据延迟':D.online?'宽带在线':'离线');
      text('version','宽带管家 '+D.version+' · 记录起点 '+ts(D.origin)+' · 空闲空间 '+size(D.system.free));
      if(tab==='home')home();else if(tab==='usage'&&sub==='devices')deviceList();else if(tab==='test')drawTest();
      if(tab==='rules'){if(!editing)loadRules();showSqm()}
      if(tab==='usage'&&sub==='history')draw('wan');
      if(tab==='usage'&&sub==='bills')months();
      if(tab==='usage'&&sub==='pc'){const chosen=pcPicker();if(lastPcKey!==chosen?.id+'-'+chosen?.updated)loadPC(true)}
      clockTrial();show('retryState',stale)
   }catch(e){
     if(serial!==refreshId)return;
     stale=true;show('retryState',true);if(D){if(tab==='home')home();$('run').disabled=true;$('tryRates').disabled=true;$('persist').disabled=true}
     text('alert','数据暂不可用 · '+msg(e)+'。请稍后刷新或检查服务状态。');show('alert',true);text('topState','未取得状态')
   }
 }
 // Keep a single in-flight status read. LuCI may call a poll callback during rendering
// before the new host is attached, or suspend a request while the tab is hidden.
let lastProgress=0,lastKick=0,refreshing=null,connected=false,disposed=false,guardTimer;
function withTimeout(promise,ms){
 let id;return Promise.race([promise,new Promise((resolve,reject)=>{id=setTimeout(()=>reject(new Error('路由器没有及时回复')),ms)})]).finally(()=>clearTimeout(id))
}
function cleanup(){
 if(disposed)return;
 disposed=true;clearInterval(guardTimer);clearTimeout(countTimer);clearTimeout(quickTimer);clearTimeout(trialTimer);clearTimeout(meterTimer);stopAnimation();stopCode();
 poll.remove(updateView);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('pageshow',onVisible);
 window.removeEventListener('online',onVisible);window.removeEventListener('focus',onVisible)
}
function updateView(force=false){
 if(disposed)return;
 if(!host.isConnected){if(connected)cleanup();return}
 connected=true;
 if(document.hidden&&!force)return;
 const now=performance.now();
 if(refreshing&&!force)return refreshing;
 if(!force&&lastKick&&now-lastKick<(D?.testing?850:3100))return;
 lastKick=now;
 const work=refresh(!!force).finally(()=>{if(refreshing===work)refreshing=null;mount.querySelector('main').inert=false});
 refreshing=work;return work
}
function onVisible(){
 if(document.hidden)return;
 // Only invalidate a read that has actually stopped advancing.
 if(refreshing&&performance.now()-lastKick<2200)return;
 if(host.isConnected){trendKey='';updateView(true)}
}
$('retryState').onclick=()=>updateView(true);
document.addEventListener('visibilitychange',onVisible);
window.addEventListener('pageshow',onVisible);window.addEventListener('online',onVisible);window.addEventListener('focus',onVisible);
guardTimer=setInterval(()=>{
 if(!host.isConnected){if(connected)cleanup();return}
 connected=true;
 if(document.hidden)return;
 const elapsed=performance.now()-lastKick;
 if(!refreshing&&(!D||elapsed>(D.testing?1500:6300)))updateView();
 if(D&&!stale&&!refreshing&&performance.now()-lastRead>20000){
  stale=true;text('topState','正在重新读取');show('retryState',true);
  text('alert','未能取得当前数据，正在重连。');show('alert',true);
  if(tab==='home')home();$('tryRates').disabled=true;$('persist').disabled=true;$('run').disabled=true
 }
},1000);
mount.querySelector('main').inert=true;
poll.add(updateView,5);
setTimeout(()=>{if(!host.isConnected&&!connected)return;updateView()},0);

 return host;
}
});

