const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'dist');
const PORT=Number(process.env.PORT)||8080;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
function readBody(req,max=32768){return new Promise((res,rej)=>{const c=[];let n=0;req.on('data',x=>{n+=x.length;if(n>max){rej(Object.assign(new Error('too-large'),{status:413}));req.destroy();return;}c.push(x);});req.on('end',()=>res(Buffer.concat(c).toString('utf8')));req.on('error',rej);});}
const notify=require('./lib/msd-notify.js');
const translateCache=new Map();
function cleanEs(value){const es=String(value||'').replace(/\s+/g,' ').trim();if(!es||/^</.test(es)||/MYMEMORY WARNING/i.test(es))return '';return es;}
async function translateDeEs(text){
  const q=encodeURIComponent(text);
  const headers={'user-agent':'Mozilla/5.0'};
  const urls=[
    'https://translate.google.com/translate_a/single?client=gtx&sl=de&tl=es&dt=t&q='+q,
    'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=de&tl=es&q='+q,
  ];
  for(const url of urls){
    try{
      const tr=await fetch(url,{headers,signal:AbortSignal.timeout(4000)});
      if(!tr.ok)continue;
      const data=await tr.json().catch(()=>null);
      if(!Array.isArray(data))continue;
      if(Array.isArray(data[0])&&Array.isArray(data[0][0])){
        const es=cleanEs(data[0].map(part=>part&&part[0]||'').join(''));
        if(es)return es;
      }else{
        const first=data[0];
        const es=cleanEs(Array.isArray(first)?first[0]:first);
        if(es)return es;
      }
    }catch(e){}
  }
  return '';
}
function clientIp(req){return String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();}
async function readJson(req){try{return JSON.parse(await readBody(req)||'{}');}catch(e){if(e&&e.status===413)throw e;return null;}}
const json=(res,status,obj)=>send(res,status,JSON.stringify(obj));
function send(res,status,body,headers){res.writeHead(status,headers||{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(body||'');}
function fileFor(urlPath){let rel=decodeURIComponent((urlPath||'/').split('?')[0]);if(rel==='/')rel='/index.html';const file=path.normalize(path.join(ROOT,rel));if(file!==ROOT&&!file.startsWith(ROOT+path.sep))return null;return file;}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url||'/','http://localhost');
    if(req.method==='GET'&&url.pathname==='/api/health'){send(res,200,JSON.stringify({status:'ok',service:'msd-demo',notify:notify.allowlistOpen()?'open':'restricted'}));return;}
    if(req.method==='POST'&&url.pathname==='/api/translate'){
      const b=await readJson(req);
      const text=String(b&&b.text||'').replace(/\s+/g,' ').trim().slice(0,450);
      if(!text){json(res,400,{ok:false,error:{code:'empty'}});return;}
      const hit=translateCache.get(text);
      if(hit){json(res,200,{ok:true,es:hit});return;}
      try{
        const es=await translateDeEs(text);
        if(!es){json(res,502,{ok:false,error:{code:'translate'}});return;}
        if(translateCache.size>200)translateCache.clear();
        translateCache.set(text,es);
        json(res,200,{ok:true,es});
      }catch(e){json(res,502,{ok:false,error:{code:'translate'}});}
      return;
    }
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
server.listen(PORT,()=>{process.stdout.write('msd-demo listening on '+PORT+' notify '+(notify.allowlistOpen()?'open':'restricted')+'\n');});
