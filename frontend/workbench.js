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
  const draftKey = 'mindweave-graph:' + currentProject + ':' + (saved?.id || 'new');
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
      <label>Workflow name<input name="name" required maxlength="80"></label>
      <label>Master prompt<textarea name="instructions" rows="5" required maxlength="16000" placeholder="Explain the steps, which agents should do them, and when a handoff should happen."></textarea></label>
      <details id="planner"><summary>Choose agents for the diagram</summary><div class="plan-agents"></div></details>
      <div class="graph-toolbar"><button type="button" id="plan">Generate diagram</button><button type="button" id="planner-model">Planner model: first selected agent</button></div>
      <p id="graph-status" role="status"></p>
      <div class="graph-palette">
        <label>Step<select id="kind"></select></label><label>Agent<select id="actor"></select></label>
        <button type="button" id="addnode">＋ Add step</button>
      </div>
      <div class="board-scroll" tabindex="0" aria-label="Workflow diagram"><div class="board"><svg aria-hidden="true"></svg></div></div>
      <p id="wireHelp" role="status"></p><div id="node-settings"></div>
      <details id="edge-settings"><summary>Handoff conditions</summary><div id="links"></div></details>
      <footer><small>Drag a step to move it. Drag Output to Input to connect two steps.</small><button class="primary">Save workflow</button></footer>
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

  function remember() {
    graph.name = form.elements.name.value;
    graph.instructions = form.elements.instructions.value;
    localStorage.setItem(draftKey, JSON.stringify(graph));
  }
  form.elements.name.oninput = remember;
  form.elements.instructions.oninput = remember;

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
  }

  function wires(pointer) {
    const svg = board.querySelector('svg');
    svg.replaceChildren();
    for (const edge of graph.edges) {
      const a = graph.nodes.find(n => n.id === edge.source);
      const b = graph.nodes.find(n => n.id === edge.target);
      path(svg, a.x + 180, a.y + 54, b.x, b.y + 54);
    }
    if (source && pointer) {
      const a = graph.nodes.find(n => n.id === source);
      path(svg, a.x + 180, a.y + 54, pointer.x, pointer.y, true);
    }
  }

  function connect(target) {
    if (!source || source === target || graph.edges.some(e => e.source === source && e.target === target)) return;
    graph.edges.push({ source, target, contains: '' });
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
    board.style.width = Math.max(680, ...graph.nodes.map(n => n.x + 200)) + 'px';
    board.style.height = Math.max(300, ...graph.nodes.map(n => n.y + 125)) + 'px';
    help.textContent = source ? 'Choose another step’s Input to finish the connection.' : 'Select a step’s Settings to edit it.';
    for (const node of graph.nodes) {
      const el = document.createElement('article');
      el.className = 'graph-node' + (source === node.id ? ' wiring' : '');
      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';
      el.innerHTML = '<div class="node-grip">' + jellyAvatar(workspace.agents.find(a => a.id === node.agent)?.role) +
        '<strong>' + esc(name(node)) + '</strong><button type="button" aria-label="Remove step">×</button></div>' +
        '<div class="ports"><button type="button" class="node-port" data-in>◉ Input</button><button type="button" class="node-port">Output ◉</button></div>' +
        '<button type="button" class="node-settings">Settings</button>';
      board.append(el);
      const [remove, input, output, settings] = el.querySelectorAll('button');
      input.dataset.in = node.id;
      input.onclick = () => connect(node.id);
      settings.onclick = () => { editing = node; showSettings(); };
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
          wires({ x: move.clientX - bounds.left, y: move.clientY - bounds.top });
        };
        output.onpointerup = up => {
          output.onpointermove = null;
          const target = document.elementFromPoint(up.clientX, up.clientY)?.closest('[data-in]')?.dataset.in;
          if (target) connect(target);
          else wires();
          help.textContent = 'Choose another step’s Input to finish the connection.';
        };
        output.onpointercancel = () => { source = null; draw(); };
      };
      const grip = el.firstElementChild;
      grip.onpointerdown = e => {
        if (e.button !== 0 || e.target.closest('button')) return;
        const [sx, sy, ox, oy] = [e.clientX, e.clientY, node.x, node.y];
        grip.setPointerCapture(e.pointerId);
        grip.onpointermove = move => {
          node.x = Math.max(0, Math.min(4000, ox + move.clientX - sx));
          node.y = Math.max(0, Math.min(4000, oy + move.clientY - sy));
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
        '<input placeholder="Always, or text the upstream output must contain" maxlength="160"></label><button type="button" aria-label="Remove connection">×</button>';
      row.querySelector('input').value = edge.contains;
      row.querySelector('input').oninput = e => { edge.contains = e.target.value; remember(); };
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
    const index = graph.nodes.length;
    const node = { id: crypto.randomUUID(), kind: type, plugin, agent: actor.disabled ? '' : actor.value,
                   x: 24 + (index % 3) * 224, y: 24 + Math.floor(index / 3) * 125 };
    graph.nodes.push(node);
    remember();
    draw();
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
}
