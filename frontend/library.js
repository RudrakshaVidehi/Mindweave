const libraryDialog=document.createElement('dialog');
libraryDialog.id='library';
document.body.append(libraryDialog);
let libraryGeneration=0;
libraryDialog.addEventListener('close',()=>{libraryGeneration++;});
async function openLibrary(kind){
  const seq=++libraryGeneration;
  const library=await api('/assets/library.json');
  if(seq!==libraryGeneration)return;
  libraryDialog.innerHTML='<div class="lib-shell"><div class="pickerbar"><h2>Integration library</h2><button aria-label="Close integration library">×</button></div><div class="catalogtools"><div class="segments"><button data-tab="connectors">Connectors</button><button data-tab="plugins">Plugins</button></div><input type="search" placeholder="Search apps and tools" aria-label="Search integration library"></div><p class="lib-feedback" role="status"></p><div class="lib-grid"></div></div>';
  const find=s=>libraryDialog.querySelector(s);
  find('.pickerbar button').onclick=()=>libraryDialog.close();
  const feedback=find('.lib-feedback');
  let opening=false;
  const appState = await api('/apps');
  const alias = {opencompany_gateway:"gateway", gemini:"google", kimi:"moonshot", openai_compatible:"compatible"};
  const direct = id => id === "whatsapp_business" ? "whatsapp" : id === "whatsapp" ? (appState.desktop ? "personal" : null) : nativeApps[id] ? id : null;
  const model = id => id !== "google" && cards[alias[id] || id] ? alias[id] || id : null;
  async function launch(id){
    if(kind==="connectors" && (direct(id) || model(id))){
      libraryDialog.close();
      if(direct(id)) return linkedApps(direct(id));
      const chooser = $("#choose");
      return openModelPicker((c,m)=>{
        if (!chooser?.isConnected) return;
        const form = $("#agentForm");
        for(const [k,v] of Object.entries({connection_id:c?.id,provider:c?.provider,model_id:m})) form.elements[k].value=v||"";
        chooser.textContent=c?c.label+" / "+m:"Choose a model +";
        form.querySelector("[type=submit]").disabled=!c;
      },"","",model(id));
    }
    if(opening)return;
    opening=true;const tab=window.pywebview?.api?.open_external ? null : window.open('about:blank','_blank');
    if(tab){tab.document.title='Mindweave integrations';tab.document.body.textContent='Preparing the Mindweave integration workspace…';tab.opener=null;}
    try{
      let status=await api('/integrations/start',{});
      while(status.status!=='ready'){
        if(status.status==='failed')throw Error(status.message);
        if(tab?.closed || seq!==libraryGeneration){tab?.close();return;}
        feedback.textContent=status.message||'Starting integrations…';
        if(tab)tab.document.body.textContent=feedback.textContent;
        await new Promise(r=>setTimeout(r,1200));
        status=await api('/integrations/status');
      }
      const url=new URL(status.url);url.hash=new URLSearchParams({library:kind,item:id}).toString();
      await launchExternal(url.toString(),tab);
      feedback.textContent='Opened the integration workspace.';
    }catch(e){tab?.close();feedback.textContent=e.message;}finally{opening=false;}
  }
  library.connectors.unshift({name:"Gmail",id:"gmail",group:"Email",apps:[],description:"Connect Google or verify an app password."});
  function render(){
    for(const b of libraryDialog.querySelectorAll('[data-tab]')){
      b.classList.toggle('active',b.dataset.tab===kind);b.onclick=()=>{kind=b.dataset.tab;render();};
    }
    const list=library[kind].filter(x=>[x.name,x.group,x.description,...x.apps].join(' ').toLowerCase().includes(find('input').value.toLowerCase()));
    feedback.textContent=list.length+' '+kind;
    const grid=find('.lib-grid');grid.replaceChildren();
    for(const x of list){const el=document.createElement('button');
      el.className='lib-card';el.innerHTML='<span class="lib-icon">'+esc(x.name.slice(0,2))+'</span><span><strong>'+esc(x.name)+'</strong><small>'+esc(x.description)+'</small><em>'+esc(kind==='plugins'?'Companion · '+x.apps.join(' · '):(direct(x.id)||model(x.id)?'Studio':'Companion')+' · '+x.group)+'</em></span><b>↗</b>';el.onclick=()=>launch(x.id).catch(e=>message(e.message));grid.append(el);}
  }
  find('input').oninput=render;render();if(!libraryDialog.open)libraryDialog.showModal();find('input').focus();
}
document.addEventListener('click',e=>{
  const id=e.target.closest('button')?.id;
  if(['browse-all','catalog-apps','catalog-plugins'].includes(id))openLibrary(id==='catalog-plugins'?'plugins':'connectors').catch(err=>message(err.message));
});
