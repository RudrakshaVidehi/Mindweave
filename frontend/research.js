const researcherPrompt = "Read the supplied company documents. Answer the assignment in plain language, cite each finding by filename and location, explain its business implications, and list missing evidence or conflicting figures. Never make up a fact.";

function openResearcher() {
  const existing = workspace.agents.find(a => !a.archived && a.role === 'Researcher' && a.name === 'Researcher');
  if (existing) return detail('agent', existing);
  create();
  $('#specialty').value = 'Researcher';
  $('#specialty').onchange();
  $('#title').textContent = 'Create your Researcher';
  $('#subtitle').textContent = 'Choose a model, then add your company documents.';
}

function documentPanel(agent) {
  const panel = document.createElement('section');
  panel.className = 'card docs';
  panel.innerHTML = '<div class="cardhead"><h2>Company documents</h2><span class="micro">RESEARCHER</span></div><label class="upload">＋ Add documents<input type="file" multiple accept=".txt,.md,.csv,.docx,.xlsx,.pptx,.pdf"></label>' +
    '<p>PDF, Word, Excel, PowerPoint, TXT, CSV or Markdown · 8 MB each · 12 files</p><small>Text is indexed in this workspace. Running a task shares selected passages with this agent’s model. Removing a source leaves past results and experience intact.</small><p role="status"></p><div class="sources"></div>';
  $('#assign').before(panel);
  const input = panel.querySelector('input');
  const list = panel.querySelector('.sources');
  const note = panel.querySelector('[role=status]');
  const url = '/agents/' + agent.id + '/documents';
  const project = currentProject;
  async function render() {
    const docs = await api(url);
    list.replaceChildren();
    for (const doc of docs) {
      const row = document.createElement('div');
      row.className = 'linked';
      row.innerHTML = '<div><strong>' + esc(doc.name) + '</strong><small>' + doc.characters.toLocaleString() + ' characters indexed · ' + doc.passages + ' passages</small></div><button>Remove</button>';
      row.querySelector('button').onclick = e => busy(e.target, async () => {
        if (!confirm('Remove ' + doc.name + ' from this agent’s document index?')) return;
        await api(url + '/' + doc.id + '/remove', {});
        note.textContent = 'Removed from the index.';
        await render();
      });
      list.append(row);
    }
  }
  input.onchange = async () => {
    input.disabled = true;
    const failures = [];
    for (const file of input.files) {
      if (!panel.isConnected) break;
      note.textContent = 'Indexing ' + file.name + '…';
      try {
        if (file.size > 8388608) throw Error('Larger than 8 MB.');
        const response = await fetch(url + '?name=' + encodeURIComponent(file.name), {
          method: 'POST', headers: {'X-Mindweave-Project': project, 'Content-Type':'application/octet-stream'}, body:file
        });
        if (!response.ok) throw Error((await response.json()).detail || 'Upload failed');
      } catch (e) { failures.push(file.name + ' · ' + e.message); }
    }
    input.value = '';
    input.disabled = false;
    note.textContent = failures.join('\n') || 'Ready. Ask a question or assign a task below.';
    if (panel.isConnected) render().catch(e => note.textContent = e.message);
  };
  render().catch(e => note.textContent = e.message);
}
