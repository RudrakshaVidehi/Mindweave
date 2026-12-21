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
  async function launch(id){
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
  function render(){
    for(const b of libraryDialog.querySelectorAll('[data-tab]')){
      b.classList.toggle('active',b.dataset.tab===kind);b.onclick=()=>{kind=b.dataset.tab;render();};
    }
    const list=library[kind].filter(x=>[x.name,x.group,x.description,...x.apps].join(' ').toLowerCase().includes(find('input').value.toLowerCase()));
    feedback.textContent=list.length+' '+kind;
    const grid=find('.lib-grid');grid.replaceChildren();
    for(const x of list){const el=document.createElement('button');
      el.className='lib-card';el.innerHTML='<span class="lib-icon">'+esc(x.name.slice(0,2))+'</span><span><strong>'+esc(x.name)+'</strong><small>'+esc(x.description)+'</small><em>'+esc(kind==='plugins'?x.apps.join(' · '):x.group)+'</em></span><b>↗</b>';el.onclick=()=>launch(x.id);grid.append(el);}
  }
  find('input').oninput=render;render();if(!libraryDialog.open)libraryDialog.showModal();find('input').focus();
}
document.addEventListener('click',e=>{
  const id=e.target.closest('button')?.id;
  if(['browse-all','catalog-apps','catalog-plugins'].includes(id))openLibrary(id==='catalog-plugins'?'plugins':'connectors').catch(err=>message(err.message));
});
