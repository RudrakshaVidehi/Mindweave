function mountExperience(agentId) {
  const panel = document.createElement('details');
  panel.className = 'card memory';
  panel.id = 'experience';
  panel.innerHTML = '<summary>Experience <span class="memory-count"></span></summary><div class="memory-content"></div>';
  $('#assign').after(panel);
  reloadExperience(agentId);
}

async function reloadExperience(agentId) {
  const panel = $('#experience');
  const url = '/agents/' + encodeURIComponent(agentId) + '/experience';
  try {
    const data = await api(url);
    if (!panel?.isConnected || selected !== agentId) return;
    panel.querySelector('.memory-count').textContent = data.entries.length + ' saved';
    const body = panel.querySelector('.memory-content');
    body.innerHTML = '<label class="learn-toggle"><input type="checkbox"> Learn from completed tasks</label><p>On similar assignments, this agent can send up to three past examples or corrections to its selected model. Pause learning to stop saving and using examples.</p>';
    const toggle = body.querySelector('input');
    toggle.checked = data.enabled;
    toggle.onchange = async () => {
      toggle.disabled = true;
      try { await api(url + '/settings', { enabled: toggle.checked }); }
      catch (e) { toggle.checked = !toggle.checked; message(e.message); }
      finally { toggle.disabled = false; }
    };
    if (!data.entries.length) {
      const empty = document.createElement('p');
      empty.textContent = 'After a completed task, you can review its example here.';
      body.append(empty);
    }
    for (const entry of data.entries) {
      const row = document.createElement('details');
      row.className = 'experience-entry';
      row.innerHTML = '<summary></summary><pre></pre><form><label>How was this answer?<select name="rating"><option value="unrated">Unrated</option><option value="helpful">Helpful example</option><option value="revise">Needs improvement</option></select></label><label>What should this agent remember?<textarea name="note" maxlength="800" placeholder="For example, include the invoice due date in the subject line."></textarea></label><div class="memory-actions"><button type="submit">Save feedback</button><button type="button">Forget example</button><small role="status"></small></div></form>';
      row.querySelector('summary').textContent = entry.task;
      row.querySelector('pre').textContent = entry.example;
      const form = row.querySelector('form');
      form.elements.rating.value = entry.rating;
      form.elements.note.value = entry.note;
      form.onsubmit = e => {
        e.preventDefault();
        busy(form.querySelector('[type=submit]'), async () => {
          await api(url + '/' + entry.id + '/review', Object.fromEntries(new FormData(form)));
          form.querySelector('[role=status]').textContent = 'Feedback saved';
        });
      };
      const remove = form.querySelector('[type=button]');
      remove.onclick = () => busy(remove, async () => {
        await api(url + '/' + entry.id + '/forget', {});
        await reloadExperience(agentId);
      });
      body.append(row);
    }
  } catch (e) { if (panel?.isConnected) message(e.message); }
}
