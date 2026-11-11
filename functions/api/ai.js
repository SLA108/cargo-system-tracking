/** Cloudflare Pages Function — OpenAI logistics normalization.
 * Protect /api/ai with Cloudflare Access or a WAF rate-limit rule before enabling.
 */
export async function onRequestPost({request,env}) {
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const key=String(env.OPENAI_API_KEY||'').trim();
 if(!key)return reply({ok:false,error:'OPENAI_API_KEY is not configured'},503);
 const origin=request.headers.get('Origin');
 if(origin && new URL(origin).origin!==new URL(request.url).origin)return reply({ok:false,error:'Cross-origin requests not allowed'},403);
 let input;try{input=await request.json()}catch{return reply({ok:false,error:'Invalid JSON'},400)}
 const trace=String(input?.trace||'').slice(0,16000),mode=String(input?.transport||'').toLowerCase();
 if(!['road','sea','air'].includes(mode)||trace.length<10)return reply({ok:false,error:'Invalid transport or trace'},400);
 const schema={type:'object',additionalProperties:false,properties:{stage:{type:'string',enum:['received','domestic','border','international','destination','customs','delivery','delivered','waiting_departure','departed','arrived','unknown']},confirmed_country:{type:['string','null'],enum:['CN','KZ','RU','BY','LV','LT','PL','DE','HU','OTHER',null]},confirmed_city:{type:['string','null']},confirmed_event_time:{type:['string','null']},last_known_location:{type:['string','null']},is_confirmed_departure:{type:'boolean'},estimated_next_event:{type:['string','null']},summary_zh:{type:'string'},confidence:{type:'string',enum:['high','medium','low']},evidence:{type:'string'}},required:['stage','confirmed_country','confirmed_city','confirmed_event_time','last_known_location','is_confirmed_departure','estimated_next_event','summary_zh','confidence','evidence']};
 const system=`你是物流轨迹标准化解析器。只依据用户提供的历史轨迹和运输方式，按时间顺序判断最后一个已确认的运输事件。物流时间默认北京时间。严禁把“预计到达/预计出境/预计开船/预计到港”当成实际发生。严禁把 UPS/DHL 电子标签的目的国当成实物所在国。不能确定国家则返回 null。confirmed_event_time 必须来自真实物流事件的时间戳，格式 YYYY-MM-DD HH:mm:ss，不得使用预测时间。对于“国内运输中”且先前明确上海/深圳仓库收货，confirmed_country=CN，confirmed_city 为最后明确城市，但城市是最后确认地点，不是当前实时地点。stage 为简短状态；road 在中国为 domestic、确认边境为 border、确认国外运输为 international。sea/air 使用 waiting_departure/departed/arrived。不要凭日期推测已跨境。summary_zh 不超过 90 汉字。evidence 是原文中支持判断的简短片段。`;
 try{
  const res=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:String(env.OPENAI_MODEL||'gpt-4.1-mini'),temperature:0,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify({transport:mode,trace})}],response_format:{type:'json_schema',json_schema:{name:'cargo_logistics',strict:true,schema}}}),signal:AbortSignal.timeout(25000)});
  const raw=await res.json();if(!res.ok)return reply({ok:false,error:'OpenAI HTTP '+res.status+': '+String(raw.error?.message||'Request failed').slice(0,220)},502);
  const parsed=JSON.parse(raw.choices?.[0]?.message?.content||'{}');
  return reply({ok:true,data:parsed});
 }catch(e){return reply({ok:false,error:'AI request failed: '+String(e.message||e)},502)}
}
export function onRequestGet(){return new Response('Method Not Allowed',{status:405})}
