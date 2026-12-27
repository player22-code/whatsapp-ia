import wwebjs from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import {parseCommand,appendHistory,sourceFooter} from './logic.mjs';
const {Client,LocalAuth,MessageMedia}=wwebjs;
const env=process.env;
const endpoint=env.AI_ENDPOINT;
const apiToken=env.BOT_API_TOKEN;
if(!endpoint||!apiToken||apiToken.length<32||new URL(endpoint).protocol!=='https:') throw new Error('Configure AI_ENDPOINT (HTTPS) e BOT_API_TOKEN com 32+ caracteres.');
const client=new Client({authStrategy:new LocalAuth({dataPath:env.WA_AUTH_DIR||'./.wwebjs_auth'}),puppeteer:{
  headless:true,
  ...(env.CHROMIUM_PATH?{executablePath:env.CHROMIUM_PATH}:{}),
  args:['--disable-dev-shm-usage',...(env.CHROMIUM_NO_SANDBOX==='true'?['--no-sandbox','--disable-setuid-sandbox']:[])]
}});
const history=new Map(), busy=new Set(), rate=new Map(), seen=new Map(), notices=new Map();
const maxDaily=Math.max(1,Math.min(100,Number(env.MAX_DAILY_REQUESTS)||20));
let currentDay='',requestsToday=0, active=0;
const GROUPS=env.ALLOW_GROUPS==='true';
const HELP='🤖 Sou um assistente virtual. Use /bot + sua pergunta.\nEx.: /bot gere uma imagem de um gato\n/bot pesquise notícias sobre ciência\n/bot limpar — apaga a memória desta conversa.\nSomente mensagens com /bot serão processadas. A IA utiliza serviços externos; não envie dados pessoais ou segredos.';
function allow(id){
  const now=Date.now(),day=new Date().toISOString().slice(0,10);
  if(day!==currentDay){currentDay=day;requestsToday=0;}
  const old=(rate.get(id)||[]).filter(x=>now-x<60_000);
  if(old.length>=3||requestsToday>=maxDaily||active>=2||busy.has(id))return false;
  rate.set(id,[...old,now]);requestsToday++;active++;busy.add(id);return true;
}
function prune(){
  const now=Date.now();
  for(const [id,value] of history)if(now-value.at>3_600_000)history.delete(id);
  for(const [id,times] of rate)if(!times.some(t=>now-t<60_000))rate.delete(id);
  for(const [id,at] of seen)if(now-at>3_600_000)seen.delete(id);
  for(const [id,at] of notices)if(now-at>3_600_000)notices.delete(id);
  while(history.size>100)history.delete(history.keys().next().value);
}
async function searchWeb(query){
  if(!env.SEARCH_URL)return [];
  // Only the configured SearXNG host receives the query; no user-supplied URLs.
  const url=new URL('/search',env.SEARCH_URL);
  url.searchParams.set('q',query.slice(0,400));url.searchParams.set('format','json');
  url.searchParams.set('language','pt-BR');url.searchParams.set('safesearch','2');
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(12_000)});
    if(!response.ok)return [];
    const data=await response.json();
    return (data.results||[]).slice(0,5).map(r=>({title:String(r.title||'').slice(0,140),url:String(r.url||'').slice(0,600),excerpt:String(r.content||'').slice(0,750)})).filter(r=>/^https?:\/\//.test(r.url));
  } catch {return [];}
}
async function callAI(payload){
  const response=await fetch(new URL('/v1/assistant',endpoint),{method:'POST',headers:{'Authorization':`Bearer ${apiToken}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(120_000)});
  if(!response.ok)throw new Error('AI_HTTP_'+response.status);
  return response.json();
}
client.on('qr',qr=>{console.log('Leia o QR no WhatsApp > Dispositivos conectados. Não compartilhe o QR.');qrcode.generate(qr,{small:true});});
client.once('ready',()=>console.log('WhatsApp conectado; aguardando /bot.'));
client.on('auth_failure',()=>{console.error('Falha de autenticação: confira dispositivos vinculados.');process.exit(1);});
client.on('disconnected',reason=>{console.error('WhatsApp desconectado:',String(reason).slice(0,100));process.exit(1);});
client.on('message',async msg=>{
  if(msg.fromMe||msg.isStatus||msg.from?.endsWith('@broadcast')||msg.from?.endsWith('@newsletter'))return;
  if(!GROUPS&&msg.from?.endsWith('@g.us'))return;
  let cmd=parseCommand(msg.body);
  if(!cmd)return;
  prune();
  const id=msg.id?._serialized;
  if(id&&seen.has(id))return;
  if(id)seen.set(id,Date.now());
  const key=msg.from+'|'+(msg.author||msg.from);
  try {
    if(cmd.mode==='clear'){history.delete(key);await msg.reply('Memória desta conversa apagada.');return;}
    if(cmd.mode==='help'&&!msg.hasMedia){await msg.reply(HELP);return;}
    if(!allow(key)){
      if(Date.now()-(notices.get(key)||0)>60_000){notices.set(key,Date.now());await msg.reply('🤖 Limite temporário atingido. Tente mais tarde.');}
      return;
    }
    try {
      let image;
      if(msg.hasMedia&&cmd.mode!=='image'){
        const media=await msg.downloadMedia();
        if(media&&/^image\/(jpeg|png|webp)$/.test(media.mimetype)&&media.data.length<=2_000_000){
          image=`data:${media.mimetype};base64,${media.data}`;
          cmd={mode:'vision',prompt:cmd.prompt||'Descreva o conteúdo desta imagem.'};
        }else{
          await msg.reply('🤖 Nesta versão, anexos devem ser imagens JPEG, PNG ou WebP de até aproximadamente 1,5 MB.');return;
        }
      }
      const sources=cmd.search?await searchWeb(cmd.prompt):[];
      const prior=history.get(key)?.messages||[];
      const result=await callAI({mode:cmd.mode,prompt:cmd.prompt,history:prior,sources,searchRequested:!!cmd.search,...(image?{image}:{})});
      if(result.type==='image'&&typeof result.base64==='string'){
        await msg.reply(new MessageMedia(result.mime||'image/jpeg',result.base64,'imagem-ia.jpg'),undefined,{caption:'🤖 Imagem gerada por IA.'});
      }else if(result.type==='text'&&typeof result.text==='string'){
        const output='🤖 '+result.text+sourceFooter(result.sources);
        for(let start=0;start<output.length;start+=3500)await msg.reply(output.slice(start,start+3500));
        history.set(key,{at:Date.now(),messages:appendHistory(prior,cmd.prompt,result.text)});
      }else throw new Error('Resposta inválida');
    }finally{busy.delete(key);active--;}
  }catch(e){console.warn('Falha ao processar /bot:',e?.name||'Error');try{await msg.reply('🤖 A IA está indisponível neste momento. Pode ser limite gratuito, falha de conexão ou configuração. Tente novamente mais tarde.');}catch{}}
});
process.on('SIGTERM',async()=>{try{await client.destroy();}finally{process.exit(0);}});
client.initialize().catch(()=>{console.error('Não foi possível iniciar WhatsApp.');process.exit(1);});
