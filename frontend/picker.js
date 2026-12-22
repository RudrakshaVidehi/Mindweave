const cards = {
 gateway:["Gateway","OpenCompany","Connect with your OpenCompany gateway key."],
 openai:["OpenAI","OpenAI","GPT models for reasoning and everyday tasks."],
 anthropic:["Anthropic","Anthropic","Claude models for writing, analysis and code."],
 google:["Gemini","Google","Connect Google's Gemini model family."],
 groq:["Groq","Groq","Fast inference for open models."],
 cerebras:["Cerebras","Cerebras","Low-latency inference for open models."],
 openrouter:["OpenRouter","OpenRouter","Access multiple model families with one key."],
 deepseek:["DeepSeek","DeepSeek","DeepSeek chat and reasoning models."],
 moonshot:["Kimi","Moonshot AI","Connect the Kimi model family."],
 mistral:["Mistral","Mistral AI","Chat and coding models from Mistral."],
 xai:["xAI","xAI","Connect Grok models."],
 sarvam:["Sarvam AI","Sarvam AI","Models for Indian languages."],
 ollama:["Ollama","Ollama","Use models installed on this computer."],
 lmstudio:["LM Studio","LM Studio","Use your local LM Studio server."],
 compatible:["OpenAI-compatible","Custom server","Connect llama.cpp or another compatible API."],
 perplexity:["Perplexity","Perplexity","Search-informed responses with Sonar."],
 cohere:["Cohere","Cohere","Command models for language tasks."]
};
function brandIcon(id){
  if(id==='compatible'||id==='sarvam')return '<span class="provider-icon">'+(id==='compatible'?'⌘':'✺')+'</span>';
  return '<span class="provider-icon"><img alt="" src="/assets/icons/'+id+'.svg"></span>';
}
async function openModelPicker(selectConnection, currentId, currentModel, initial){
  const modal=$('#picker'), root=$('#pickerBody');
  let saved=await api('/connections'),mode=saved.length?'yours':'discover',search='';
  modal.showModal();
  function close(){modal.close();}
  function layout(title){
    root.innerHTML='<div class="pickerbar"><h2 id="picker-title">'+esc(title)+'</h2><button aria-label="Close model picker" id="dismiss">×</button></div><div id="pickerView"></div>';
    $('#dismiss').onclick=close;
  }
  function browse(){
    layout('Connect an AI model');
    $('#pickerView').innerHTML='<div class="catalogtools"><div class="segments"><button id="yours">Yours · '+saved.length+'</button><button id="discover">Discover</button></div><input id="findModel" type="search" aria-label="Search AI models" placeholder="Search AI models"></div><h3 id="count"></h3><div id="catalog"></div>';
    $('#findModel').value=search;
    function draw(){
      $('#yours').classList.toggle('active',mode==='yours');$('#discover').classList.toggle('active',mode==='discover');
      const entries=Object.entries(cards).filter(([id,info])=>{
        const connection=saved.find(c=>c.provider===id);
        return providers.some(p=>p.id===id) && (mode==='discover'||connection) &&
          [...info,id,...(connection?.models || [])].join(' ').toLowerCase().includes(search.trim().toLowerCase());
      });
      $('#count').textContent=(mode==='discover'?'All providers':'Connected providers')+' · '+entries.length;
      $('#catalog').replaceChildren();
      for(const [id,[name,publisher,description]] of entries){
        const c=saved.find(x=>x.provider===id), card=document.createElement('button');
        card.className='providerCard'+(c?' connected':'');card.setAttribute('aria-label',(c?'Manage ':'Connect ')+name);
        card.innerHTML=brandIcon(id)+'<span><strong>'+esc(name)+'</strong><small>'+esc(description)+'</small><em>by '+esc(publisher)+'</em></span><b>'+(c?'Manage':'+')+'</b>';
        card.onclick=()=>configure(id);$('#catalog').append(card);
      }
      if(!entries.length)$('#catalog').textContent=search?'No matching providers.':'Your connected providers will appear here.';
    }
    $('#yours').onclick=()=>{mode='yours';draw();};$('#discover').onclick=()=>{mode='discover';draw();};
    $('#findModel').oninput=e=>{search=e.target.value;draw();};draw();$('#findModel').focus();
  }
  function configure(id,replacing=false){
    const c=saved.find(x=>x.provider===id),[name]=cards[id], local=['ollama','lmstudio'].includes(id),custom=id==='compatible';
    layout(name);
    const v=$('#pickerView');
    v.innerHTML='<button id="catalogback">← All providers</button><div class="connectform"></div>';
    $('#catalogback').onclick=browse;
    const panel=v.querySelector('.connectform');
    if(!c || replacing){
      panel.innerHTML='<form id="connectForm">'+(custom?'<label>API base URL<input name="base_url" type="url" required placeholder="http://127.0.0.1:8080/v1"></label>':'')+
        (local?'<p>Start '+esc(name)+' and load a model on this computer.</p>':'')+
        '<label>API key'+(local||custom?' (optional)':'')+'<input type="password" autocomplete="off" name="api_key" '+(local||custom?'':'required')+'></label>'+
        (['sarvam','perplexity'].includes(id)?'<p>Connecting uses one short billable model request.</p>':'')+
        '<p class="connection-error" role="status"></p><button class="primary">Connect provider</button></form>';
      const form=$('#connectForm');
      if(custom&&c)form.elements.base_url.value=c.base_url;
      form.onsubmit=async e=>{
        e.preventDefault();const btn=form.querySelector('button');btn.disabled=true;btn.textContent='Connecting…';
        try{const result=await api('/connections',{...Object.fromEntries(new FormData(form)),provider:id});
          saved=[...saved.filter(x=>x.provider!==id),result];if(form.isConnected&&modal.open)configure(id);
        }catch(err){form.querySelector('[role=status]').textContent=err.message;}
        finally{btn.disabled=false;btn.textContent='Connect provider';}
      };
    }else{
      panel.innerHTML='<label>Search available models<input type="search" id="filterModels" placeholder="Filter models…"></label><label>Model<select id="actualModel"></select></label><div class="actions"><button id="refreshModels" type="button">Refresh models</button><button id="replaceKey">Reconnect</button><button id="disconnect">Disconnect</button><button class="primary" id="useModel">Use model</button></div><p role="status"></p>';
      const select=$('#actualModel');
      function options(){
        const list=c.models.filter(m=>m.toLowerCase().includes($('#filterModels').value.toLowerCase()));
        select.replaceChildren(...list.map(m=>new Option(m,m)));
        const preferred=c.id===currentId?currentModel:providers.find(p=>p.id===id).suggestion;
        if(list.includes(preferred))select.value=preferred;$('#useModel').disabled=!list.length;
      }
      options();$('#filterModels').oninput=options;
      $('#refreshModels').onclick=()=>{
        const button=$('#refreshModels');
        busy(button,async()=>{
          const refreshed=await api('/connections/'+id+'/refresh',{});
          saved=saved.map(entry=>entry.id===refreshed.id?refreshed:entry);
          if(button.isConnected) configure(id);
        });
      };$('#replaceKey').onclick=()=>configure(id,true);
      $('#useModel').onclick=()=>{selectConnection({...c,label:name},select.value);close();};
      $('#disconnect').onclick=async()=>{
        if(!confirm('Disconnect '+name+'? Agents using this connection will need it reconnected before their next run.'))return;
        try{await api('/connections/'+id+'/disconnect',{});saved=saved.filter(x=>x.provider!==id);if(c.id===currentId)selectConnection(null,'');browse();}
        catch(err){panel.querySelector('[role=status]').textContent=err.message;}
      };
    }
  }
  if (initial) configure(initial); else browse();
}
