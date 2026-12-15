// Las claves salen del entorno del site. No hay archivo de secretos.
const cfg=(k)=>process.env[k];
// Tanda 1 (30 nov): suelos de VAD como Schär (_schaer-vad.js). Un valor más
// agresivo que mande el cliente se rechaza: silencio >= 2.2 s, sensibilidad
// <= 0.35 y mejora de voz fija en 0.8 (0.85 cortaba el final de las palabras).
const MSD_VAD={SILENCE_MIN:2.2,SENS_MAX:0.35,ENHANCE:0.8};
function num(v,d){const n=Number(v);return Number.isFinite(n)?n:d;}
function msdVad(vd){
  const silence=Math.max(MSD_VAD.SILENCE_MIN,Math.min(10,num(vd.silenceBeforeAutoEndTurnSeconds,MSD_VAD.SILENCE_MIN)));
  const sens=Math.min(MSD_VAD.SENS_MAX,Math.max(0,num(vd.endOfSpeechSensitivity,MSD_VAD.SENS_MAX)));
  return {silenceBeforeAutoEndTurnSeconds:silence,endOfSpeechSensitivity:sens,speechEnhancementLevel:MSD_VAD.ENHANCE};
}
// Campos de error de Anam que se pueden registrar y devolver (sin tokens ni claves).
function safeAnamDetail(data){
  if(data==null||data==='')return null;
  if(typeof data==='number'||typeof data==='boolean')return data;
  if(typeof data!=='object'){const s=String(data);if(/sessiontoken|api[_-]?key|bearer\s+[a-z0-9._-]+|sk-|authorization/i.test(s))return '[redacted]';return s.slice(0,240);}
  const out={};
  for(const k of ['error','message','code','status','statusCode','reason','limit','limit_reached','errorCode','type','detail']){if(data[k]==null)continue;out[k]=safeAnamDetail(data[k]);}
  return Object.keys(out).length?out:null;
}
exports.safeAnamDetail=safeAnamDetail;
exports.msdVad=msdVad;
exports.handler=async(event)=>{
  const key=cfg('ANAM_API_KEY');
  if(!key) return {statusCode:204,body:''};
  let fromClient={}, label='';
  try{const b=JSON.parse(event.body||'{}')||{}; fromClient=b.persona||{}; label=String(b.label||'').slice(0,80);}catch(e){fromClient={};}
  const languageCode=fromClient.languageCode||'de';
  let anamBrain=null;
  if(fromClient.brain==='v2'){
    try{anamBrain=require('./msd-anam.js');}catch(e){anamBrain=null;}
    const build=anamBrain&&anamBrain.BUILD||'';
    if(build&&String(fromClient.build||'')!==String(build)){
      return {statusCode:409,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify({error:'stale_page',build})};
    }
  }
  const raw=fromClient.fillerPhrases||['Alles klar.','Moment.','Ja.','Mhm.','Gut.'];
  const fillerPhrases=(Array.isArray(raw)?raw:String(raw).split('|')).map(s=>String(s).trim()).filter(Boolean);
  const personaConfig={name:fromClient.name||'LOVI', llmId:(anamBrain&&anamBrain.LLM_ID)||'CUSTOMER_CLIENT_V1', languageCode, useFillerPhrases:!anamBrain, fillerPhrases:anamBrain?[]:fillerPhrases};
  if(anamBrain){
    personaConfig.systemPrompt=anamBrain.PROMPT;
    personaConfig.tools=anamBrain.TOOLS;
    personaConfig.skipGreeting=true;
  }
  // Ids del servicio (persona propia de MSD). El config público solo rellena si faltan.
  const personaId=cfg('ANAM_PERSONA_ID')||fromClient.personaId;
  const avatarId=cfg('ANAM_AVATAR_ID')||fromClient.avatarId;
  const voiceDe=cfg('ANAM_VOICE_ID')||fromClient.voiceId;
  const voiceEs=cfg('ANAM_VOICE_ID_ES')||fromClient.voiceIdEs||'8f90e9ac-4fc0-11f1-84b0-52bacf74fa75';
  const asked=fromClient.voiceId;
  const voiceId=(asked===voiceEs||asked===voiceDe)?asked:(voiceDe||asked);
  const avatarModel=fromClient.avatarModel||cfg('ANAM_AVATAR_MODEL')||'cara-4';
  if(avatarId) personaConfig.avatarId=avatarId;
  if(voiceId) personaConfig.voiceId=voiceId;
  if(avatarModel) personaConfig.avatarModel=avatarModel;
  const vd=fromClient.voiceDetection||{};
  const langs=Array.isArray(vd.sttLanguages)&&vd.sttLanguages.length?vd.sttLanguages:['de','es'];
  personaConfig.voiceDetectionOptions={
    sttProvider:vd.sttProvider||'deepgram',
    sttLanguages:langs,
  };
  Object.assign(personaConfig.voiceDetectionOptions,msdVad(vd));
  if(anamBrain) personaConfig.voiceDetectionOptions.silenceBeforeSkipTurnSeconds=180;
  try{
    const body={personaConfig};
    // La persona guardada tiene la voz alemana. En español no la reutilizamos.
    if(personaId&&voiceId!==voiceEs) body.personaId=personaId;
    if(label) body.clientLabel=label;
    const res=await fetch('https://api.anam.ai/v1/auth/session-token',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
    const data=await res.json().catch(()=>({}));
    const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
    if(data&&data.sessionToken){
      console.log('[session-token]',JSON.stringify({demo:'msd',status:res.status,ok:true}));
      return {statusCode:200,headers,body:JSON.stringify({sessionToken:data.sessionToken})};
    }
    const detail=safeAnamDetail(data);
    console.warn('[session-token]',JSON.stringify({demo:'msd',status:res.status,ok:false,detail}));
    return {statusCode:502,headers,body:JSON.stringify({error:'anam',status:res.status,detail})};
  }catch(e){
    const detail=safeAnamDetail({error:String((e&&e.message)||e)});
    console.warn('[session-token]',JSON.stringify({demo:'msd',status:0,ok:false,detail}));
    return {statusCode:502,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify({error:'network',status:0,detail})};
  }
};
