export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return cors(new Response(null, {status:204}));
    const origin=request.headers.get('Origin')||'';
    if(origin!== 'https://4hswnv6hp9-source.github.io')return cors(new Response(JSON.stringify({error:'Origin not allowed'}),{status:403,headers:{'Content-Type':'application/json'}}));
    if(request.method!=='POST')return cors(new Response(JSON.stringify({error:'POST required'}),{status:405,headers:{'Content-Type':'application/json'}}));
    let body;try{body=await request.json()}catch(e){return cors(new Response(JSON.stringify({error:'Invalid JSON'}),{status:400,headers:{'Content-Type':'application/json'}}))}
    if(!body.episodeId)return cors(new Response(JSON.stringify({error:'episodeId required'}),{status:400,headers:{'Content-Type':'application/json'}}));
    // Configure authorised provider adapters here. Bind AI_API_KEY and TRANSCRIPT_PROVIDER_KEY as Wrangler secrets.
    // Do not use undocumented YouTube endpoints or scraping.
    return cors(new Response(JSON.stringify({transcript:[],summary:null,availability:{transcript:false,summary:false},message:'Configure an authorised transcript/AI provider in this worker.'}),{headers:{'Content-Type':'application/json'}}));
  }
};
function cors(r){const h=new Headers(r.headers);h.set('Access-Control-Allow-Origin','https://4hswnv6hp9-source.github.io');h.set('Access-Control-Allow-Headers','Content-Type');h.set('Access-Control-Allow-Methods','POST,OPTIONS');return new Response(r.body,{status:r.status,headers:h})}
