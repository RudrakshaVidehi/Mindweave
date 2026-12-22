const nativeApps = {
  gmail: ['Gmail', 'Read the five most recent inbox messages.'],
  whatsapp: ['WhatsApp Business', 'Send with the Cloud API. Receive on a hosted workspace.'],
  personal: ['WhatsApp Personal', 'Link your phone on desktop, then choose one contact. Agents can read the last ten synced texts. Disconnecting in Studio only removes agent access. Revoke the linked device on your phone to end the session.'],
  github: ['GitHub', 'Read open issues from a repository.', 'Repository', 'owner/repository', 'Fine-grained token · optional for public projects'],
  discord: ['Discord', 'Read recent messages with a bot that can view the channel and read its history. Enable Message Content for the bot.', 'Channel ID', 'Numeric channel ID', 'Bot token'],
  telegram: ['Telegram', 'Read pending updates for one chat. Use a dedicated bot without a webhook. Send the bot a message before testing.', 'Chat ID', 'Numeric chat ID', 'BotFather token']
};

async function mountLinkedOptions(form, agent = null) {
  const options = form.querySelector('.agent-options');
  const state = await api('/apps');
  if (!form.isConnected) return;
  const values = { ...agent?.linked_apps };
  if (options.dataset.loaded) {
    Object.assign(values, linkedValues(form));
  }
  options.dataset.loaded = 'yes';
  options.replaceChildren();
  function check(name, label, available, checked, value = 'true') {
    if (!available && !checked) return;
    const row = document.createElement('label');
    row.className = 'check-line';
    row.innerHTML = '<input type="checkbox"> ' + esc(label) + (available ? '' : ' · Reconnect or uncheck');
    Object.assign(row.firstElementChild, { name, checked: !!checked, value });
    options.append(row);
  }
  check('gmail_oauth', 'Gmail · ' + (state.gmail?.account || 'inbox'), state.gmail, values.gmail_oauth);
  check('whatsapp_inbox', 'WhatsApp Business inbox', state.whatsapp?.can_receive, values.whatsapp_inbox);
  for (const [key, config] of Object.entries(nativeApps).slice(2)) {
    const account = state.feeds[key]?.account;
    check('feeds', config[0] + (account ? ' · ' + account : ''), account, values.feeds?.includes(key), key);
  }
  check('remove_legacy_gmail', 'Remove the saved per-agent Gmail password', agent?.connectors.includes('Gmail') && !agent.linked_apps?.gmail_oauth);
  check('remove_legacy_whatsapp', 'Disable legacy automatic WhatsApp sending', agent?.connectors.includes('WhatsApp') && !agent.linked_apps?.whatsapp_recipient);
  if (state.whatsapp || values.whatsapp_recipient) {
    const row = document.createElement('label');
    row.innerHTML = 'WhatsApp workflow recipient<input name="whatsapp_recipient" type="tel" placeholder="Country code and phone number">';
    row.querySelector('input').value = values.whatsapp_recipient || '';
    options.append(row);
    check('send_on_run', 'Also send each solo and scheduled answer to this number', true, values.send_on_run);
  }
  if (!options.childElementCount) options.innerHTML = '<small>Connect an account, then select the data this agent can access.</small>';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Manage connections';
  button.onclick = () => linkedApps().catch(e => message(e.message));
  options.append(button);
  form.reloadAccounts = () => mountLinkedOptions(form, agent);
}

function linkedValues(form) {
  const data = new FormData(form);
  return {
    feeds: data.getAll('feeds'),
    ...Object.fromEntries(['gmail_oauth','whatsapp_inbox','send_on_run','remove_legacy_gmail','remove_legacy_whatsapp'].map(k => [k, data.has(k)])),
    whatsapp_recipient: (data.get('whatsapp_recipient') || '').replace(/[+\s()-]/g, '')
  };
}

function launchExternal(url, popup) {
  if (window.pywebview?.api?.open_external) return window.pywebview.api.open_external(url);
  if (!popup || popup.closed) throw Error('Allow pop-ups for Mindweave and try again.');
  popup.opener = null;
  popup.location.replace(url);
}

async function linkedApps(initial = 'gmail') {
  const state = await api('/apps');
  const dialog = document.createElement('dialog');
  dialog.id = 'connections';
  dialog.innerHTML = '<div class="lib-shell"><div class="pickerbar"><h2>Connections</h2><button aria-label="Close connections">×</button></div><div class="connection-body"><nav></nav><section></section></div></div>';
  document.body.append(dialog);
  const find = s => dialog.querySelector(s);
  const panel = find('section');
  let polling;
  find('.pickerbar button').onclick = () => dialog.close();
  dialog.onclose = () => {
    clearInterval(polling);
    dialog.remove();
    for (const form of document.querySelectorAll('#content form')) form.reloadAccounts?.().catch(e => message(e.message));
  };
  dialog.showModal();
  function render(key, success = '') {
    clearInterval(polling);
    find('nav').replaceChildren();
    const account = id => state[id] || state.feeds[id];
    for (const [id, [title]] of Object.entries(nativeApps)) {
      if (id === "personal" && !state.desktop) continue;
      const button = document.createElement('button');
      button.innerHTML = '<i class="' + (account(id) ? 'online' : '') + '"></i>' + title;
      button.classList.toggle('active', key === id);
      button.onclick = () => render(id);
      find('nav').append(button);
    }
    const [title, desc, field, hint, token] = nativeApps[key];
    const current = account(key);
    panel.innerHTML = '<h2>' + title + '</h2><p>' + desc + '</p>' +
      (current ? '<div class="linked"><div><strong>' + esc(current.account) + '</strong><small>' + esc(current.method || 'Connected') + '</small></div><button id="test-app">Test connection</button><button id="unlink">Disconnect</button></div>' : '') +
      '<p class="connection-note" role="status"></p><div id="setup"></div>';
    const note = find('[role=status]');
    note.textContent = success;
    function run(button, fn) {
      busy(button, async () => {
        note.textContent = '';
        try { await fn(); } catch (e) { note.textContent = e.message; }
      });
    }
    async function refresh(msg) {
      const updated = await api('/apps');
      if (!panel.isConnected) return;
      Object.assign(state, updated);
      render(key, msg);
    }
    if (current) {
      find('#test-app').onclick = e => run(e.target, async () => {
        const result = await api('/apps/' + current.id + '/test', {});
        await refresh(result.message);
      });
      find('#unlink').onclick = e => run(e.target, async () => {
        if (!confirm('Disconnect ' + title + ' for every agent using this account?')) return;
        await api('/apps/' + current.id + '/disconnect', {});
        await refresh('Disconnected.');
      });
    }
    function setup(id, html, label, submit) {
      const f = document.createElement('form');
      f.id = id;
      f.innerHTML = html + '<button class="primary">' + label + '</button>';
      f.onsubmit = e => {
        e.preventDefault();
        const data = Object.fromEntries([...new FormData(f)].map(([k,v]) => [k, v.trim()]));
        run(e.submitter, () => submit(data, f));
      };
      find('#setup').append(f);
      return f;
    }
    if (key === 'personal') {
      const box = find('#setup');
      box.innerHTML = '<p>First use prepares the desktop companion and its WhatsApp bridge. This may take several minutes.</p><button id="pair">Link device</button>';
      async function pair(data) {
        let deadline = Date.now() + 600000;
        note.textContent = 'Starting WhatsApp…';
        const image = document.createElement('img');
        image.width = 230;
        image.alt = 'Scan to link WhatsApp';
        while (box.isConnected && Date.now() < deadline) {
          let progress;
          if (data.action !== 'poll') {
            const start = Date.now();
            progress = setInterval(async () => {
              if (!box.isConnected) return clearInterval(progress);
              const status = await api('/integrations/status').catch(() => ({}));
              const text = status.status === 'ready' ? 'Waiting for the WhatsApp bridge and your pairing code…' : status.message || 'Starting the companion…';
              note.textContent = text + ' ' + Math.round((Date.now()-start)/1000) + 's';
            }, 2500);
          }
          let result;
          try { result = await api('/apps/personal/pair', data); }
          catch (error) {
            if (box.isConnected) render(key, error.message);
            return;
          }
          finally { clearInterval(progress); }
          if (data.action !== 'poll') deadline = Date.now() + 300000;
          if (!box.isConnected) return;
          if (result.login) {
            box.replaceChildren();
            const fields = '<label>Companion email<input type="email" name="email" required></label><label>Companion password<input type="password" name="password" required></label>';
            setup('local-login', fields, 'Sign in to companion', values => pair({...values, action:'login'}));
            if (result.register) setup('local-register',fields,'Create companion account', values => pair({...values, action:'register'}));
            note.textContent = 'Your desktop companion requires a local sign-in.';
            return;
          }
          if (result.connected) {
            note.textContent = 'Phone linked. Choose the chat your agent can read.';
            box.replaceChildren();
            setup('save-chat', '<label>Contact phone with country code<input name="resource" type="tel" required></label>', 'Verify chat', async values => {
              const result = await api('/apps/feeds/personal', {resource: values.resource.replace(/[+\s()-]/g,'')});
              await refresh('Chat connected. Found ' + result.count + ' synced texts.');
            });
            return;
          }
          if (result.qr) {
            note.textContent = 'Open WhatsApp → Linked devices → Link a device and scan the code. Keep it private.';
            image.src = 'data:image/png;base64,' + result.qr;
            box.replaceChildren(image);
          }
          data = {action:'poll'};
          await new Promise(resolve => setTimeout(resolve, 3500));
        }
        if (box.isConnected) render(key, 'Pairing expired. Please try again.');
      }
      find('#pair').onclick = e => run(e.target, () => pair({action:'status'}));
    } else if (key === 'gmail') {
      const oauth = setup('google-app', state.google_configured ? '' :
        '<p>Use a Google Cloud OAuth ' + (state.hosted ? 'Web application client with redirect ' + location.origin + '/apps/gmail/callback' : 'Desktop app client') + ' with Gmail API enabled.</p><label>Import client JSON<input type="file" accept=".json"></label><label>Or paste client JSON<textarea required name="credentials" maxlength="16000" rows="2"></textarea></label>',
        'Sign in with Google', async (data, form) => {
          const popup = window.pywebview?.api?.open_external ? null : window.open('about:blank', '_blank');
          try {
            const result = await api('/apps/gmail/authorize', data);
            await launchExternal(result.url, popup);
          } catch (e) { popup?.close(); throw e; }
          form.reset();
          note.textContent = 'Finish sign-in in your browser. This panel updates automatically.';
          clearInterval(polling);
          const until = Date.now() + 600000;
          polling = setInterval(async () => {
            if (Date.now() > until) { clearInterval(polling); note.textContent = 'Sign-in expired. Try again.'; return; }
            try {
              const gmail = (await api('/apps')).gmail;
              if (form.isConnected && gmail && gmail.revision !== current?.revision) await refresh('Google sign-in complete.');
            } catch (e) { note.textContent = e.message; }
          }, 1800);
        });
      const file = oauth.querySelector('[type=file]');
      if (file) file.onchange = async () => {
        if (!file.files.length) return;
        if (file.files[0].size > 16000) { note.textContent = 'Choose a Google OAuth client JSON file up to 16 KB.'; return; }
        oauth.elements.credentials.value = await file.files[0].text();
      };
      setup('mail-password', '<h3>Or use a Google app password</h3><p>With two-step verification on, create an app password at myaccount.google.com/apppasswords if available. Never use your normal account password.</p><label>Gmail address<input name="account" type="email" required></label><label>16-character app password<input name="password" type="password" autocomplete="off" required></label>', 'Verify inbox', async data => {
        await api('/apps/gmail/password', data);
        await refresh('Inbox verified. Select Gmail on the agent that should read it.');
      });
    } else if (key === 'whatsapp') {
      if (current?.webhook) {
        const p = document.createElement('p');
        p.textContent = 'Callback URL · ' + current.webhook + (current.can_receive ? ' · Verified' : ' · Awaiting Meta verification. Click Test connection after verifying.');
        find('#setup').append(p);
      }
      setup('meta-app', '<p>Use the Phone number ID in Meta API Setup, separate from your phone number and business ID. Use a token with messaging and management permissions.</p><label>Phone number ID<input name="phone" value="' + esc(current?.phone) + '" inputmode="numeric" required></label><label>Access token<input name="token" type="password" autocomplete="off" required></label>' +
        (state.hosted ? '<label>App secret for incoming messages<input name="app_secret" type="password" autocomplete="off"></label>' : '<small>Desktop supports sending. Incoming texts require a public HTTPS Studio webhook. Personal WhatsApp uses the companion library.</small>'),
        'Verify number', async data => {
          const result = await api('/apps/whatsapp', data);
          await refresh(result.verify_token ? 'Use this verification token in Meta, then subscribe to messages. Copy it now.\n' + result.verify_token : 'Number verified. Set a recipient in the agent settings.');
        });
    } else {
      setup('feed-app', '<label>' + field + '<input name="resource" value="' + esc(current?.account) + '" placeholder="' + hint + '" required></label><label>' + token + '<input name="token" type="password" autocomplete="off" ' + (key === 'github' ? '' : 'required') + '></label>', 'Verify and connect', async data => {
        const result = await api('/apps/feeds/' + key, data);
        await refresh('Connected. Found ' + result.count + ' matching records.');
      });
    }
  }
  render(initial);
}

async function editAgentApps(agent) {
  const assign = $('#assign');
  const panel = document.createElement('form');
  panel.className = 'card schedule-card';
  panel.innerHTML = '<details><summary>Connected apps for this agent</summary><div class="agent-options"></div><footer><button class="primary" disabled>Save connections</button></footer></details>';
  assign.after(panel);
  await mountLinkedOptions(panel, agent);
  panel.querySelector('.primary').disabled = false;
  panel.onsubmit = e => {
    e.preventDefault();
    busy(e.submitter, async () => {
      const saved = await api('/agents/' + agent.id + '/apps', linkedValues(panel));
      workspace.agents = workspace.agents.map(a => a.id === saved.id ? saved : a);
      sidebar();
      message('Connected apps saved.');
      agent = saved;
      await mountLinkedOptions(panel, saved);
    });
  };
}
