const specialties=["Writer","Designer","Researcher","Coder","Support","Marketer","Analyst","Sales","HR","Accountant"];
function jellyAvatar(role){return '<img class="jelly-avatar" src="/assets/avatars/'+(specialties.includes(role)?role:"Support")+'.svg" alt="">';}
async function loadProfile(){
  const p=await api('/profile');$('#profile-label').textContent=p.name;
  $('#profile i').innerHTML=jellyAvatar(p.role);return p;
}
async function profilePage(){
  const p=await loadProfile();selected=null;page('Your profile','Choose how you appear in this workspace.','Profile');sidebar();
  $('#content').innerHTML='<form class="card" id="pf"><div class="cardhead"><h2>Workspace profile</h2><span id="portrait"></span></div><label>Display name<input name="name" maxlength="80" required></label><label>Email<input name="email" type="email" maxlength="254"></label><label>Jelly avatar<select name="role"></select></label><label>About you<textarea name="bio" maxlength="800"></textarea></label><footer><small>Saved to your workspace</small><button class="primary">Save profile</button></footer></form>';
  const f=$('#pf');for(const s of specialties)f.elements.role.add(new Option(s,s));
  for(const k of ['name','email','role','bio'])f.elements[k].value=p[k]||'';
  if((await api('/runtime')).hosted){
    const exit=document.createElement('button');exit.type='button';exit.textContent='Sign out';
    exit.onclick=async()=>{await api('/logout',{});location.replace('/login');};f.querySelector('footer').prepend(exit);
  }
  const show=()=>$('#portrait').innerHTML=jellyAvatar(f.elements.role.value);f.elements.role.onchange=show;show();
  f.onsubmit=e=>{e.preventDefault();busy(f.querySelector('.primary'),async()=>{await api('/profile',Object.fromEntries(new FormData(f)));await loadProfile();message('Profile saved.');});};
}
async function combinePulse(){
  const b=$('#combine');b.disabled=true;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    b.classList.add('charging');await new Promise(r=>setTimeout(r,540));b.classList.remove('charging');
  }
  b.disabled=false;await graphEditor();
}
async function graphEditor(saved){
  const library=await api('/assets/library.json');
  const g=structuredClone(saved?.graph||{name:'',instructions:'',nodes:[],edges:[]});
  selected=null;page('Combine agents','Connect outputs to inputs. Agents receive the assignment, your team prompt and the outputs that reach them.','Workflow builder');sidebar();
  $('#content').innerHTML='<form class="card" id="builder"><label>Workflow name<input name="name" required maxlength="80"></label><label>Overall prompt<textarea name="instructions" required placeholder="Describe the outcome and how the team should work together."></textarea></label><div class="graph-palette"><label>Agent<select id="actor"></select></label><label>Step<select id="kind"></select></label><button type="button" id="addnode">＋ Add node</button></div><div class="board-scroll"><div class="board"><svg aria-hidden="true"></svg></div></div><small id="wireHelp" role="status"></small><div id="links"></div><footer><small>Drag nodes to arrange them.</small><button class="primary">Save workflow</button></footer></form>';
  const f=$('#builder'),board=f.querySelector('.board'),help=$('#wireHelp');
  f.elements.name.value=g.name;f.elements.instructions.value=g.instructions;
  for(const a of workspace.agents)$('#actor').add(new Option(a.name,a.id));
  for(const [id,name] of [['agent','Agent task'],['join','Merge context'],['gmail','Read Gmail'],['whatsapp','Send WhatsApp'],...library.plugins.map(p=>['plugin:'+p.id,p.name+' routine'])])$('#kind').add(new Option(name,id));
  let source=null;
  const agentName=n=>workspace.agents.find(a=>a.id===n.agent)?.name||'';
  const name=n=>n.kind==='agent'?agentName(n):n.kind==='plugin'?library.plugins.find(p=>p.id===n.plugin)?.name:({join:'Merge context',gmail:'Read Gmail',whatsapp:'Send WhatsApp'})[n.kind];
  function lines(){
    const svg=board.querySelector('svg');svg.replaceChildren();
    for(const e of g.edges){
      const a=g.nodes.find(n=>n.id===e.source),b=g.nodes.find(n=>n.id===e.target),path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',`M ${a.x+160} ${a.y+40} C ${a.x+225} ${a.y+40}, ${b.x-65} ${b.y+40}, ${b.x} ${b.y+40}`);svg.append(path);
    }
  }
  function draw(){
    board.querySelectorAll('article').forEach(el=>el.remove());
    board.style.width=Math.max(680,...g.nodes.map(n=>n.x+250))+'px';board.style.height=Math.max(290,...g.nodes.map(n=>n.y+150))+'px';
    help.textContent=source?'Choose another node’s Input to connect it.':g.nodes.length?'Click Output, then the next node’s Input.':'Choose an agent and add the first node.';
    for(const n of g.nodes){
      const el=document.createElement('article');el.className='graph-node'+(source===n.id?' wiring':'');
      el.style.left=n.x+'px';el.style.top=n.y+'px';el.innerHTML='<div class="node-grip">'+jellyAvatar(workspace.agents.find(a=>a.id===n.agent)?.role)+'<strong>'+esc(name(n))+'</strong><button type="button" aria-label="Remove node">×</button></div><div class="ports"><button type="button">◉ Input</button><button type="button">Output ◉</button></div>';
      board.append(el);const [remove,input,output]=el.querySelectorAll('button');
      remove.onclick=()=>{g.nodes=g.nodes.filter(a=>a!==n);g.edges=g.edges.filter(e=>e.source!==n.id&&e.target!==n.id);if(source===n.id)source=null;draw();};
      output.onclick=()=>{source=source===n.id?null:n.id;draw();};input.onclick=()=>{if(source&&source!==n.id&&!g.edges.some(e=>e.source===source&&e.target===n.id)){g.edges.push({source,target:n.id,contains:''});source=null;draw();}};
      const grip=el.firstElementChild;grip.onpointerdown=e=>{if(e.target.closest('button'))return;
        const sx=e.clientX,sy=e.clientY,ox=n.x,oy=n.y;grip.setPointerCapture(e.pointerId);
        grip.onpointermove=m=>{n.x=Math.max(0,Math.min(4000,ox+m.clientX-sx));n.y=Math.max(0,Math.min(4000,oy+m.clientY-sy));el.style.left=n.x+'px';el.style.top=n.y+'px';lines();};
        grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;draw();};};
    }
    lines();const links=$('#links');links.replaceChildren();
    for(const e of g.edges){const row=document.createElement('div');row.className='edge-row';
      row.innerHTML='<label>'+esc(name(g.nodes.find(n=>n.id===e.source)))+' → '+esc(name(g.nodes.find(n=>n.id===e.target)))+'<input placeholder="Always, or enter text the output must contain" maxlength="160"></label><button type="button" aria-label="Remove connection">×</button>';links.append(row);
      row.querySelector('input').value=e.contains;row.querySelector('input').oninput=t=>e.contains=t.target.value;row.querySelector('button').onclick=()=>{g.edges=g.edges.filter(x=>x!==e);draw();};}
  }
  $('#addnode').onclick=()=>{const [kind,plugin='']=$('#kind').value.split(':');const agent=$('#actor').value;
    if(!agent&&kind!=='join'){message('Create an agent first, then assign it to a workflow step.');return;}
    const i=g.nodes.length;g.nodes.push({id:crypto.randomUUID(),kind,plugin,agent,x:20+(i%3)*205,y:20+Math.floor(i/3)*112});draw();};
  f.onsubmit=e=>{e.preventDefault();busy(f.querySelector('.primary'),async()=>{g.name=f.elements.name.value;g.instructions=f.elements.instructions.value;
    const x=await api('/workflows'+(saved?'/'+saved.id:''),g);workspace.teams=[x,...workspace.teams.filter(t=>t.id!==x.id)];detail('team',x);});};draw();
}
