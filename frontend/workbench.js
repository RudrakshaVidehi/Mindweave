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
async function graphEditor(saved) {
  const library = await api('/assets/library.json');
  const scope = (await api('/runtime')).scope;
  const draftKey = 'mindweave-graph:' + (scope ? scope + ':' : '') + currentProject + ':' + (saved?.id || 'new');
  const empty = { name: '', instructions: '', nodes: [], edges: [] };
  let graph = structuredClone(saved?.graph || empty);
  try { graph = JSON.parse(localStorage.getItem(draftKey)) || graph; } catch {}
  const agents = workspace.agents.filter(a => !a.archived);
  const choices = [
    ['agent', 'Agent task'], ['model', 'Model step'], ['join', 'Merge context'],
    ['gmail', 'Read Gmail'], ['whatsapp_inbox', 'Read WhatsApp inbox'], ['whatsapp', 'Send WhatsApp'],
    ...library.plugins.map(p => ['plugin:' + p.id, p.name + ' routine']),
  ];
  const toolLabels = Object.fromEntries(choices);
  let source = null;
  let editing = null;
  selected = null;
  page(saved ? 'Edit workflow' : 'Combine agents',
    'Describe the workflow, generate a diagram, then edit its steps and handoffs.', 'Workflow builder');
  document.body.classList.add('diagram');
  sidebar();
  $('#content').innerHTML = `
    <form class="card" id="builder">
      <div class="flow-title"><label>Workflow name<input name="name" placeholder="Untitled workflow" required maxlength="80"></label><button class="primary">Save workflow</button></div>
      <label>Master prompt<textarea name="instructions" rows="2" required maxlength="16000" placeholder="Explain the steps, which agents should do them, and when a handoff should happen."></textarea></label>
      <details id="planner"><summary>Choose agents for the diagram</summary><div class="plan-agents"></div></details>
      <div class="graph-toolbar"><button type="button" id="plan">Generate diagram</button><button type="button" id="planner-model">Planner model: first selected agent</button></div>
      <p id="graph-status" role="status"></p>
      <div class="graph-palette">
        <label>Step<select id="kind"></select></label><label>Agent<select id="actor"></select></label>
        <button type="button" id="addnode">＋ Add step</button>
      </div>
      <section class="canvas">
        <div class="flow-tools">
          <strong id="stats"></strong>
          <button type="button" id="undo" title="Undo">↶</button><button type="button" id="redo" title="Redo">↷</button>
          <button type="button" id="arrange">Auto-layout</button>
          <button type="button" id="zoom-out" aria-label="Zoom out">−</button><button type="button" id="zoom" title="Reset zoom">100%</button><button type="button" id="zoom-in" aria-label="Zoom in">+</button>
          <button type="button" id="fit">Fit</button><button type="button" id="expand">Expand</button>
        </div>
        <div class="board-scroll" tabindex="0" aria-label="Workflow diagram">
          <div id="paper"><div class="board"><svg aria-hidden="true"></svg></div></div>
          <div class="blank-board"><strong>Your workflow starts here</strong><p>Generate a diagram above or add your first step.</p></div>
        </div>
      </section>
      <p id="wireHelp" role="status"></p><div id="node-settings"></div>
      <details id="edge-settings"><summary>Handoff conditions</summary><div id="links"></div></details>
      <footer><small>Drag the canvas to pan. Connect the right port to a left port. Select a line to edit its condition.</small><button type="button" id="save-bottom">Save changes</button></footer>
    </form>`;
  const form = $('#builder');
  const board = form.querySelector('.board');
  const help = $('#wireHelp');
  const status = $('#graph-status');
  const kind = $('#kind');
  const actor = $('#actor');
  const panel = $('#node-settings');
  const planner = { connection: '', model: '' };

  form.elements.name.value = graph.name;
  form.elements.instructions.value = graph.instructions;
  for (const [id, label] of choices) kind.add(new Option(label, id));
  for (const agent of agents) {
    actor.add(new Option(agent.name, agent.id));
    const check = document.createElement('label');
    check.className = 'check-line';
    check.innerHTML = '<input type="checkbox" name="plan_agent" checked> ' + esc(agent.name);
    check.querySelector('input').value = agent.id;
    form.querySelector('.plan-agents').append(check);
  }

  const viewport = form.querySelector('.board-scroll');
  let zoom = 1;
  const past = [], future = [];
  let previous = JSON.stringify(graph);
  function remember() {
    graph.name = form.elements.name.value;
    graph.instructions = form.elements.instructions.value;
    const current = JSON.stringify(graph);
    if (current !== previous) {
      past.push(previous);
      if (past.length > 60) past.shift();
      future.length = 0;
      previous = current;
    }
    $('#undo').disabled = !past.length;
    $('#redo').disabled = !future.length;
    try { localStorage.setItem(draftKey, previous); } catch { status.textContent = 'Draft storage full. Save the workflow before leaving.'; }
  }
  form.elements.name.oninput = remember;
  form.elements.instructions.oninput = remember;

  function restore(from, to) {
    if (!from.length) return;
    to.push(previous);
    graph = JSON.parse(previous = from.pop());
    source = editing = null;
    form.elements.name.value = graph.name;
    form.elements.instructions.value = graph.instructions;
    remember();
    draw();
  }
  $('#undo').onclick = () => restore(past, future);
  $('#redo').onclick = () => restore(future, past);
  $('#save-bottom').onclick = () => form.requestSubmit();
  function scale(next, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    const target = Math.max(.15, Math.min(2, next));
    const left = (viewport.scrollLeft + x) * target / zoom - x;
    const top = (viewport.scrollTop + y) * target / zoom - y;
    zoom = target;
    const width = Math.max(viewport.clientWidth / zoom, ...graph.nodes.map(n => n.x + 300));
    const height = Math.max(viewport.clientHeight / zoom, ...graph.nodes.map(n => n.y + 175));
    Object.assign(board.style, {width: width+'px', height: height+'px', transform: 'scale('+zoom+')'});
    Object.assign($('#paper').style, {width: width*zoom+'px', height: height*zoom+'px'});
    $('#zoom').textContent = Math.round(zoom*100)+'%';
    viewport.scrollTo(left, top);
  }
  function fit() {
    const right = Math.max(1, ...graph.nodes.map(n => n.x + 270));
    const bottom = Math.max(1, ...graph.nodes.map(n => n.y + 160));
    scale(Math.min(1, viewport.clientWidth/right, viewport.clientHeight/bottom));
    viewport.scrollTo(0,0);
  }
  const observer = new ResizeObserver(() => {
    if (!viewport.isConnected) return observer.disconnect();
    scale(zoom);
  });
  observer.observe(viewport);
  $('#zoom-in').onclick = () => scale(zoom * 1.2);
  $('#zoom-out').onclick = () => scale(zoom / 1.2);
  $('#zoom').onclick = () => scale(1);
  $('#fit').onclick = fit;
  $('#expand').onclick = e => {
    const expanded = form.querySelector('.canvas').classList.toggle('expanded');
    e.target.textContent = expanded ? 'Collapse' : 'Expand';
    fit();
    viewport.focus({preventScroll:true});
  };
  viewport.onwheel = e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    scale(zoom * (e.deltaY > 0 ? .9 : 1.1), e.clientX-r.left, e.clientY-r.top);
  };
  viewport.onpointerdown = e => {
    if (e.target.closest('article,button,path') || e.button !== 0) return;
    source = null;
    board.querySelector('.wiring')?.classList.remove('wiring');
    const left = viewport.scrollLeft, top = viewport.scrollTop;
    viewport.setPointerCapture(e.pointerId);
    viewport.onpointermove = m => viewport.scrollTo(left+e.clientX-m.clientX,top+e.clientY-m.clientY);
    viewport.onpointerup = viewport.onpointercancel = () => { viewport.onpointermove = null; };
  };
  form.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (form.querySelector('.expanded')) $('#expand').click();
      source = editing = null; draw();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('textarea,input')) {
      e.preventDefault(); $(e.shiftKey ? '#redo' : '#undo').click();
    }
  });
  function columns() {
    let pending = [...graph.nodes];
    const levels = [];
    while (pending.length) {
      const free = pending.filter(n => !graph.edges.some(e => e.target === n.id && pending.some(p => p.id === e.source)));
      if (!free.length) return null;
      levels.push(free);
      pending = pending.filter(n => !free.includes(n));
    }
    return levels;
  }
  $('#arrange').onclick = () => {
    const levels = columns();
    if (!levels) return message('Remove circular connections before arranging.');
    const rows = Math.max(...levels.map(level => level.length));
    levels.forEach((level,col) => level.forEach((n,row) => {
      n.x = 48 + col*320;
      n.y = 48 + row*160 + (rows-level.length)*80;
    }));
    remember(); draw(); fit();
  };
  function name(node) {
    if (node.kind === 'agent') return workspace.agents.find(a => a.id === node.agent)?.name || 'Missing agent';
    if (node.kind === 'model') return node.model || 'Choose model';
    if (node.kind === 'plugin') return toolLabels['plugin:' + node.plugin] || 'Plugin';
    return toolLabels[node.kind];
  }

  function path(svg, x, y, endX, endY, preview = false) {
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const handle = Math.max(42, Math.abs(endX - x) / 2);
    curve.setAttribute('d', `M ${x} ${y} C ${x + handle} ${y}, ${endX - handle} ${endY}, ${endX} ${endY}`);
    if (preview) curve.classList.add('preview-wire');
    svg.append(curve);
    return curve;
  }

  function wires(pointer) {
    const svg = board.querySelector('svg');
    svg.replaceChildren();
    board.querySelectorAll('.edge-label').forEach(el => el.remove());
    for (const edge of graph.edges) {
      const a = graph.nodes.find(n => n.id === edge.source);
      const b = graph.nodes.find(n => n.id === edge.target);
      const wire = path(svg, a.x + 218, a.y + 52, b.x, b.y + 52);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'edge-label';
      chip.title = edge.contains ? (edge.condition || 'contains')+' '+edge.contains : 'Edit handoff';
      chip.textContent = edge.contains ? (edge.condition === 'excludes' ? '≠ ' : '? ') + edge.contains : '→';
      chip.style.left = (a.x+218+b.x)/2+'px';
      chip.style.top = (a.y+b.y)/2+52+'px';
      chip.onclick = wire.onclick = () => {
        if (form.querySelector('.expanded')) $('#expand').click();
        $('#edge-settings').open = true;
        const row = $('#links').children[graph.edges.indexOf(edge)];
        row.querySelector('input').focus();
        row.scrollIntoView({block:'center'});
      };
      if (edge.contains) wire.classList.add('conditional');
      board.append(chip);
    }
    if (source && pointer) {
      const a = graph.nodes.find(n => n.id === source);
      path(svg, a.x + 218, a.y + 52, pointer.x, pointer.y, true);
    }
  }

  function connect(target) {
    if (!source || source === target || graph.edges.some(e => e.source === source && e.target === target)) return;
    graph.edges.push({ source, target, contains: '' });
    if (!columns()) {
      graph.edges.pop();
      source = null;
      draw();
      help.textContent = 'That would create a cycle. Choose a downstream step.';
      return;
    }
    source = null;
    remember();
    draw();
  }

  function showSettings() {
    panel.replaceChildren();
    if (!editing) return;
    const node = editing;
    const heading = document.createElement('h3');
    heading.textContent = name(node);
    panel.append(heading);
    const last = saved && workspace.runs.find(r => r.target === saved.id);
    const step = last?.steps.find(s => s.node === node.id);
    if (step) {
      const details = document.createElement('details');
      details.innerHTML = '<summary>Last run output</summary><pre>' + esc(step.output) + '</pre>';
      panel.append(details);
    }
    if (node.kind === 'model') {
      const picker = document.createElement('button');
      picker.type = 'button';
      picker.textContent = 'Choose a provider and model';
      picker.onclick = () => editNodeModel(node);
      panel.append(picker);
    } else if (node.agent) {
      const label = document.createElement('label');
      label.textContent = 'Assigned agent';
      const select = document.createElement('select');
      if (!agents.some(a => a.id === node.agent)) select.add(new Option('Archived or missing agent', node.agent));
      for (const a of agents) select.add(new Option(a.name, a.id));
      select.value = node.agent;
      select.onchange = () => { node.agent = select.value; remember(); draw(); };
      label.append(select);
      panel.append(label);
    }
    if (['agent', 'model', 'plugin'].includes(node.kind)) {
      const label = document.createElement('label');
      label.textContent = 'Step instructions';
      const field = document.createElement('textarea');
      field.maxLength = 8000;
      field.value = node.instruction || '';
      field.oninput = () => { node.instruction = field.value; remember(); };
      label.append(field);
      panel.append(label);
    }
  }

  function editNodeModel(node) {
    openModelPicker((connection, model) => {
      if (!connection) return;
      node.connection = connection.id;
      node.model = model;
      remember();
      draw();
    }, node.connection, node.model).catch(e => { status.textContent = e.message; });
  }

  function draw() {
    board.querySelectorAll('article').forEach(el => el.remove());
    scale(zoom);
    $('#stats').textContent = graph.nodes.length + ' steps · ' + graph.edges.length + ' links';
    form.querySelector('.blank-board').hidden = graph.nodes.length > 0;
    $('#undo').disabled = !past.length;
    $('#redo').disabled = !future.length;
    help.textContent = source ? 'Choose another step’s Input to finish the connection.' : 'Select a step’s Settings to edit it.';
    for (const node of graph.nodes) {
      const el = document.createElement('article');
      el.className = 'graph-node' + (source === node.id ? ' wiring' : '');
      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';
      const agent = agents.find(a => a.id === node.agent);
      const icon = {gmail:'✉', whatsapp:'↗', whatsapp_inbox:'↙', join:'⋈', model:'✧', plugin:'⌘'}[node.kind];
      el.dataset.kind = node.kind;
      el.classList.toggle('inspected', editing === node);
      const summary = node.kind === 'agent' ? agent?.model_id : node.kind === 'model' ? node.connection : agent?.name || 'All incoming branches';
      el.innerHTML = '<div class="node-grip">' + (icon ? '<i>' + icon + '</i>' : jellyAvatar(agent?.role)) +
        '<div><small>' + esc(toolLabels[node.kind] || 'Plugin') + '</small><strong>' + esc(name(node)) +
        '</strong></div><button type="button" aria-label="Remove step">×</button></div>' +
        '<button type="button" class="node-port input" data-in aria-label="Input"></button>' +
        '<button type="button" class="node-port output" aria-label="Output"></button>' +
        '<div class="node-bottom"><small>' + esc(summary) + '</small><button type="button" class="node-settings">Settings</button></div>';
      board.append(el);
      const [remove, input, output, settings] = el.querySelectorAll('button');
      input.dataset.in = node.id;
      input.onclick = () => connect(node.id);
      settings.onclick = () => {
        if (form.querySelector('.expanded')) $('#expand').click();
        editing = node; draw(); panel.scrollIntoView({block:'nearest'});
      };
      remove.onclick = () => {
        graph.nodes = graph.nodes.filter(n => n !== node);
        graph.edges = graph.edges.filter(e => e.source !== node.id && e.target !== node.id);
        if (source === node.id) source = null;
        if (editing === node) editing = null;
        remember();
        draw();
      };
      output.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          source = node.id;
          output.closest('article').classList.add('wiring');
          help.textContent = 'Choose a step’s Input to finish the connection.';
        }
      };
      output.onpointerdown = e => {
        if (e.button !== 0) return;
        source = node.id;
        el.classList.add('wiring');
        output.setPointerCapture(e.pointerId);
        output.onpointermove = move => {
          const bounds = board.getBoundingClientRect();
          wires({ x: (move.clientX - bounds.left)/zoom, y: (move.clientY - bounds.top)/zoom });
        };
        output.onpointerup = up => {
          output.onpointermove = null;
          const target = document.elementFromPoint(up.clientX, up.clientY)?.closest('[data-in]')?.dataset.in;
          if (target) connect(target);
          else { wires(); help.textContent = 'Choose a step’s Input to finish the connection.'; }
        };
        output.onpointercancel = () => { source = null; draw(); };
      };
      const grip = el.firstElementChild;
      grip.onpointerdown = e => {
        if (e.button !== 0 || e.target.closest('button')) return;
        const [sx, sy, ox, oy] = [e.clientX, e.clientY, node.x, node.y];
        grip.setPointerCapture(e.pointerId);
        grip.onpointermove = move => {
          node.x = Math.max(16, Math.min(20000, Math.round((ox + (move.clientX - sx)/zoom)/8)*8));
          node.y = Math.max(16, Math.min(20000, Math.round((oy + (move.clientY - sy)/zoom)/8)*8));
          el.style.left = node.x + 'px';
          el.style.top = node.y + 'px';
          wires();
        };
        grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = null; remember(); draw(); };
      };
    }
    wires();
    const links = $('#links');
    links.replaceChildren();
    for (const edge of graph.edges) {
      const row = document.createElement('div');
      row.className = 'edge-row';
      row.innerHTML = '<label>' + esc(name(graph.nodes.find(n => n.id === edge.source))) + ' → ' +
        esc(name(graph.nodes.find(n => n.id === edge.target))) +
        '<select aria-label="Condition"><option value="contains">Contains</option><option value="excludes">Does not contain</option><option value="equals">Equals</option></select><input placeholder="Leave empty to always pass" maxlength="160"></label><button type="button" aria-label="Remove connection">×</button>';
      row.querySelector('select').value = edge.condition || 'contains';
      row.querySelector('select').onchange = e => { edge.condition = e.target.value; remember(); wires(); };
      row.querySelector('input').value = edge.contains;
      row.querySelector('input').oninput = e => { edge.contains = e.target.value; remember(); wires(); };
      row.querySelector('button').onclick = () => { graph.edges = graph.edges.filter(e => e !== edge); remember(); draw(); };
      links.append(row);
    }
    showSettings();
  }

  $('#planner-model').onclick = () => openModelPicker((connection, model) => {
    planner.connection = connection?.id || '';
    planner.model = model || '';
    $('#planner-model').textContent = planner.model || 'Planner model: first selected agent';
  }, planner.connection, planner.model).catch(e => { status.textContent = e.message; });

  $('#plan').onclick = () => busy($('#plan'), async () => {
    remember();
    const ids = new FormData(form).getAll('plan_agent');
    if (!graph.name.trim() || !graph.instructions.trim() || !ids.length) {
      status.textContent = 'Enter a workflow name and master prompt, and select at least one agent.';
      return;
    }
    if (graph.nodes.length && !confirm('Replace this draft diagram with a new one? A saved workflow stays available until you save again.')) return;
    status.textContent = 'Generating the diagram…';
    try {
      const draft = await api('/workflows/plan', { name: graph.name, instructions: graph.instructions, agents: ids, ...planner });
      if (!form.isConnected) return;
      graph = draft;
      source = editing = null;
      remember();
      draw();
      fit();
      viewport.scrollIntoView({block:'nearest'});
      status.textContent = 'Diagram ready. Review the steps and conditions before saving.';
    } catch (error) {
      status.textContent = error.message;
    }
  });

  kind.onchange = () => { actor.disabled = ['join', 'model'].includes(kind.value); };
  $('#addnode').onclick = () => {
    if (graph.nodes.length >= 64) return message('This workflow already has 64 steps.');
    const [type, plugin = ''] = kind.value.split(':');
    if (!actor.value && !['join', 'model'].includes(type)) return message('Create an agent first.');
    let index = 0;
    const slots = Math.max(1, Math.floor(viewport.clientWidth/280));
    function position() { return {x: 48+(index%slots)*304, y:48+Math.floor(index/slots)*152}; }
    while (graph.nodes.some(n => Math.abs(n.x-position().x)<240 && Math.abs(n.y-position().y)<125)) index++;
    const node = { id: crypto.randomUUID(), kind: type, plugin, agent: actor.disabled ? '' : actor.value,
                   ...position() };
    graph.nodes.push(node);
    remember();
    draw();
    viewport.scrollTo(Math.max(0, node.x*zoom - 60), Math.max(0,node.y*zoom - 60));
    if (type === 'model') editNodeModel(node);
  };
  form.onsubmit = event => {
    event.preventDefault();
    busy(form.querySelector('.primary'), async () => {
      remember();
      try {
        const x = await api('/workflows' + (saved ? '/' + saved.id : ''), graph);
        localStorage.removeItem(draftKey);
        workspace.teams = [x, ...workspace.teams.filter(t => t.id !== x.id)];
        detail('team', x);
      } catch (error) {
        status.textContent = error.message;
        status.scrollIntoView({ block: 'nearest' });
      }
    });
  };
  draw();
  fit();
}
