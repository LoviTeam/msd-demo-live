const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'dist');
const PORT=Number(process.env.PORT)||8080;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
function readBody(req,max=32768){return new Promise((res,rej)=>{const c=[];let n=0;req.on('data',x=>{n+=x.length;if(n>max){rej(Object.assign(new Error('too-large'),{status:413}));req.destroy();return;}c.push(x);});req.on('end',()=>res(Buffer.concat(c).toString('utf8')));req.on('error',rej);});}
const notify=require('./lib/msd-notify.js');
function clientIp(req){return String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();}
async function readJson(req){try{return JSON.parse(await readBody(req)||'{}');}catch(e){if(e&&e.status===413)throw e;return null;}}
const json=(res,status,obj)=>send(res,status,JSON.stringify(obj));
function send(res,status,body,headers){res.writeHead(status,headers||{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(body||'');}
function fileFor(urlPath){let rel=decodeURIComponent((urlPath||'/').split('?')[0]);if(rel==='/')rel='/index.html';const file=path.normalize(path.join(ROOT,rel));if(file!==ROOT&&!file.startsWith(ROOT+path.sep))return null;return file;}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url||'/','http://localhost');
    if(req.method==='GET'&&url.pathname==='/api/health'){send(res,200,JSON.stringify({status:'ok',service:'msd-demo',notify:notify.allowlistOpen()?'open':'restricted'}));return;}
    if(req.method==='POST'&&url.pathname==='/api/session-token'){
      const result=await require('./netlify/functions/session-token.js').handler({httpMethod:'POST',body:await readBody(req),headers:{}});
      send(res,result.statusCode||200,result.body||'',result.headers);return;
    }
    // Cierre de la selección: nota + WhatsApp real con el resumen.
    if(req.method==='POST'&&url.pathname==='/api/place-order'){
      const b=await readJson(req);
      if(!b||b.demo!=='msd'){json(res,400,{ok:false,error:{code:'bad-request',message:'demo msd erwartet'}});return;}
      const c=b.customer||{};const items=notify.itemsFrom(b.items);
      if(!items.length){json(res,400,{ok:false,error:{code:'empty',message:'Auswahl ist leer'}});return;}
      const orderId=notify.newOrderId();
      const out={ok:true,orderId,items:items.length,whatsapp:false};
      if(b.notifyWhatsApp&&c.phone){
        const wa=await notify.sendWhatsApp({phone:c.phone,name:c.name,items,fulfill:c.fulfill,address:c.address,orderId,ip:clientIp(req)});
        out.whatsapp=!!wa.ok;if(wa.ok)out.whatsappVia=wa.via;else out.whatsappError=Object.assign({status:wa.status},wa.error);
      }
      console.log('[msd order]',orderId,'items',items.length,'wa',out.whatsapp?'ok':(out.whatsappError?out.whatsappError.code:'no'));
      json(res,200,out);return;
    }
    // Llamada del asesor (la página la lanza al terminar la despedida).
    if(req.method==='POST'&&(url.pathname==='/api/advisor-call'||url.pathname==='/api/abandon-call')){
      const b=await readJson(req);
      if(!b||b.demo!=='msd'){json(res,400,{ok:false,error:{code:'bad-request',message:'demo msd erwartet'}});return;}
      const r=await notify.placeAdvisorCall({phone:b.phone,name:b.name,items:notify.itemsFrom(b.items),fulfill:b.fulfill,address:b.address,orderId:b.orderId,ip:clientIp(req)});
      console.log('[msd call]',r.ok?'ok':r.error.code);
      json(res,r.ok?200:r.status,r.ok?r:{ok:false,error:r.error});return;
    }
    // Registros de voz/sesión: no se guardan en este servicio (204 a propósito).
    if(req.method==='POST'&&(url.pathname==='/api/voice-log'||url.pathname==='/api/anam-archive')){send(res,204,'');return;}
    if(url.pathname.startsWith('/api/')){json(res,404,{ok:false,error:{code:'not-found',message:url.pathname}});return;}
    if(req.method!=='GET'&&req.method!=='HEAD'){send(res,405,JSON.stringify({error:'method'}));return;}
    const file=fileFor(url.pathname);
    if(!file||!fs.existsSync(file)||!fs.statSync(file).isFile()){send(res,404,'Not found',{'content-type':'text/plain; charset=utf-8'});return;}
    const ext=path.extname(file).toLowerCase();
    const cache=ext==='.html'?'no-cache':(/\.(js|css)$/.test(ext)?'no-store':'public, max-age=86400');
    res.writeHead(200,{'content-type':MIME[ext]||'application/octet-stream','cache-control':cache});
    if(req.method==='HEAD'){res.end();return;}
    fs.createReadStream(file).pipe(res);
  }catch(e){if(e&&e.status===413){send(res,413,JSON.stringify({ok:false,error:{code:'too-large'}}));return;}console.error('[server]',e&&e.message);send(res,500,JSON.stringify({ok:false,error:{code:'server'}}));}
});
server.listen(PORT,()=>{process.stdout.write('msd-demo listening on '+PORT+' notify '+(notify.allowlistOpen()?'open':'restricted')+'\n');dumpLastTalk();});

function redact(s){return String(s||'').replace(/\d[\d\s().-]{5,}\d/g,'[num]');}
async function dumpLastTalk(){
  const key=process.env.ANAM_API_KEY;
  if(!key){console.log('[msd talk] no anam key');return;}
  const headers={Authorization:'Bearer '+key};
  try{
    const list=await fetch('https://api.anam.ai/v1/sessions?perPage=8&includePersonaConfig=false&from=2026-12-22T10:00:00Z',{headers});
    const body=await list.json().catch(()=>({}));
    if(!list.ok){console.log('[msd talk] list',list.status,redact(JSON.stringify(body)).slice(0,240));return;}
    const rows=(body.data||[]).filter(s=>String(s.clientLabel||'').startsWith('msd_')||true).slice(0,4);
    console.log('[msd talk] sessions',rows.length);
    for(const s of rows){
      console.log('[msd talk] session',s.id,s.clientLabel||'-',s.startTime,s.endTime||'open',s.exitStatus||'-',(s.transcript&&s.transcript.status)||'-');
      const det=await fetch('https://api.anam.ai/v1/sessions/'+s.id,{headers});
      const d=await det.json().catch(()=>({}));
      const calls=d.toolCalls||[];
      console.log('[msd talk] tools',calls.length);
      for(const c of calls){
        if((c.name||c.toolName)==='place_note') console.log('[msd talk] place_note raw', redact(JSON.stringify(c)).slice(0,1500));
        const args=redact(JSON.stringify(c.arguments||c.args||{})).slice(0,300);
        const result=redact(String(c.result||c.error||c.status||'')).slice(0,400);
        console.log('[msd talk] tool',c.name||c.toolName||'-',c.status||'-',args,'=>',result);
      }
      const tr=await fetch('https://api.anam.ai/v1/sessions/'+s.id+'/transcript',{headers});
      const t=await tr.json().catch(()=>({}));
      if(!tr.ok){console.log('[msd talk] transcript',tr.status,redact(JSON.stringify(t)).slice(0,200));continue;}
      for(const m of (t.messages||[])) console.log('[msd talk] line',m.timestamp||'',m.role||'',redact(m.message||'').slice(0,500));
    }
  }catch(e){console.log('[msd talk] error',e&&e.message);}
}
