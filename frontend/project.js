async function bootProjects() {
  const list = $('#project');
  let projects;
  try {
    projects = await api('/projects');
  } catch (error) {
    if (currentProject === 'default') throw error;
    currentProject = 'default';
    projects = await api('/projects');
  }
  for (const p of projects) list.add(new Option(p.name, p.id));
  list.value = currentProject;
  [workspace, providers] = await Promise.all([api('/workspace'), api('/providers')]);
  list.onchange = () => switchProject(list.value).catch(error => message(error.message));
  $('#new-task').onclick = newTaskPage;
  $('#manage-agents').onclick = manageAgents;
}

async function switchProject(id) {
  const previous = currentProject;
  currentProject = id;
  try {
    workspace = await api('/workspace');
  } catch (error) {
    currentProject = previous;
    $('#project').value = previous;
    throw error;
  }
  localStorage.setItem('mindweave-project', id);
  $('#project').value = id;
  create();
}

function newTaskPage() {
  selected = null;
  page('New task space', 'Start with an empty workspace. Switch back to a saved task space from the sidebar.', 'New task');
  sidebar();
  $('#content').innerHTML = '<form id="create-space" class="card"><label>Task space name<input name="name" required maxlength="80" placeholder="e.g. Supplier operations"></label><footer><small>Existing workflows and history stay in their task space.</small><button class="primary">Create task space</button></footer></form>';
  const form = $('#create-space');
  form.onsubmit = e => {
    e.preventDefault();
    busy(form.querySelector('.primary'), async () => {
      const p = await api('/projects', { name: form.elements.name.value.trim() });
      $('#project').add(new Option(p.name, p.id));
      await switchProject(p.id);
    });
  };
}

function manageAgents() {
  selected = null;
  page('Manage agents', 'Archive agents to remove them from the sidebar, or restore them when needed.', 'Agents');
  sidebar();
  $('#content').innerHTML = '<form id="agent-list" class="card"><h2>Select agents</h2><div class="agent-options"></div><footer><button type="submit" value="archive">Archive selected</button><button type="submit" value="restore">Restore selected</button></footer></form>';
  const form = $('#agent-list');
  for (const agent of workspace.agents) {
    const label = document.createElement('label');
    label.className = 'check-line';
    label.innerHTML = '<input type="checkbox" name="agent"><span>' + esc(agent.name) + (agent.archived ? ' · Archived' : '') + '</span>';
    label.firstElementChild.value = agent.id;
    form.querySelector('.agent-options').append(label);
  }
  if (!workspace.agents.length) form.querySelector('.agent-options').textContent = 'No agents in this task space.';
  form.onsubmit = e => {
    e.preventDefault();
    const ids = new FormData(form).getAll('agent');
    if (!ids.length) return message('Select at least one agent.');
    busy(e.submitter, async () => {
      await api('/agents/archive', { ids, archived: e.submitter.value === 'archive' });
      workspace = await api('/workspace');
      manageAgents();
    });
  };
}

function scheduleFields(container, schedule = {}) {
  container.innerHTML = '<label>When should this agent run?<select name="trigger_mode"><option value="manual">When I click Run</option><option value="daily">Every day</option></select></label><div class="schedule-detail"><div class="pair"><label>Local time<input name="trigger_time" type="time"></label><label>Time zone<input name="trigger_zone" placeholder="Asia/Kolkata"></label></div><label>Scheduled task<textarea name="trigger_task" rows="3" maxlength="24000"></textarea></label><small>Runs while the desktop app or hosted service is running.</small></div>';
  const mode = container.querySelector('[name=trigger_mode]');
  const time = container.querySelector('[name=trigger_time]');
  const zone = container.querySelector('[name=trigger_zone]');
  const task = container.querySelector('[name=trigger_task]');
  mode.value = schedule.mode || 'manual';
  time.value = schedule.time || '10:00';
  zone.value = schedule.zone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  task.value = schedule.task || '';
  const update = () => {
    const daily = mode.value === 'daily';
    container.querySelector('.schedule-detail').hidden = !daily;
    for (const field of [time, zone, task]) field.required = daily;
  };
  mode.onchange = update;
  update();
  return () => ({ mode: mode.value, time: time.value || '10:00', zone: zone.value || 'UTC', task: task.value });
}

function addScheduleEditor(agent) {
  const form = document.createElement('form');
  form.className = 'card schedule-card';
  form.innerHTML = '<details><summary>Schedule</summary><div class="schedule-fields"></div><footer><button class="primary">Save schedule</button></footer></details>';
  const read = scheduleFields(form.querySelector('.schedule-fields'), agent.schedule);
  $('#assign').after(form);
  form.onsubmit = e => {
    e.preventDefault();
    busy(form.querySelector('button'), async () => {
      const saved = await api('/agents/' + encodeURIComponent(agent.id) + '/schedule', read());
      workspace.agents = workspace.agents.map(a => a.id === saved.id ? saved : a);
      message('Schedule saved.');
    });
  };
}
