/** Cloudflare Pages Function: POST /api/cargo */
export async function onRequestPost({request,env}) {
  const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  const url=(env.CARGO_APPS_SCRIPT_URL||'').trim();
  const key=(env.CARGO_API_SECRET||'').trim();
  if (!url.startsWith('https://script.google.com/macros/s/')||!url.endsWith('/exec'))return json({ok:false,error:'CARGO_APPS_SCRIPT_URL not configured or invalid'},500);
  if(key.length<24)return json({ok:false,error:'CARGO_API_SECRET not configured (minimum 24 characters)'},500);
  let payload;
  try {payload=await request.json()} catch {return json({ok:false,error:'Invalid JSON'},400)}
  const allowed=new Set(["getAppState", "getDashboardData", "addGoodFromWeb", "createBatchFromWeb", "attachManualToBatchFromWeb", "attachPasteToBatchFromWeb", "setBatchFreightFromWeb", "setShipmentArchivedFromWeb", "updateGoodFromWeb", "moveGoodToBatchFromWeb", "updateBatchCategoryFromWeb", "deleteBatchFromWeb", "deleteEmptyBatchFromWeb", "refreshTrackingFromWeb", "getRefreshSettingsFromWeb", "setRefreshSettingsFromWeb", "saveBatchCostsFromWeb", "moveGoodsToBatchesFromWeb", "deleteGoodFromWeb", "updateShipmentNicknameFromWeb", "saveAiLogisticsCacheFromWeb"]);
  if(!payload||!allowed.has(payload.method)||!Array.isArray(payload.args)||payload.args.length>12)return json({ok:false,error:'Method not allowed or invalid arguments'},400);
  try {
    const upstream=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key,method:payload.method,args:payload.args}),redirect:'follow',signal:AbortSignal.timeout(110000)});
    const raw=await upstream.text();
    let result;
    try {result=JSON.parse(raw)}catch{return json({ok:false,error:'Apps Script returned non-JSON (HTTP '+upstream.status+'). Check Web App deployment and access permissions.'},502)}
    if(!upstream.ok)return json({ok:false,error:result.error||'Apps Script HTTP '+upstream.status},502);
    return json(result,result.ok?200:400);
  }catch(err){return json({ok:false,error:'Apps Script request failed: '+String(err.message||err)},502)}
}
export function onRequestGet(){return new Response('Method Not Allowed',{status:405})}
