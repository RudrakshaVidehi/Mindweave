async function mountLinkedOptions(form) {
  const options = form.querySelector('#available-apps');
  const apps = await api('/apps');
  if (!form.isConnected) return;
  if (apps.gmail) options.insertAdjacentHTML('beforeend',
    '<label><input type="checkbox" name="gmail_oauth" value="true"> Connected Gmail · ' + esc(apps.gmail.account) + '</label>');
  if (apps.whatsapp?.can_receive) options.insertAdjacentHTML('beforeend',
    '<label><input type="checkbox" name="whatsapp_inbox" value="true"> WhatsApp Business inbox · ' + esc(apps.whatsapp.account) + '</label>');
  if (apps.whatsapp) options.insertAdjacentHTML('beforeend', '<label>WhatsApp send recipient (optional)<input name="whatsapp_recipient" inputmode="numeric" pattern="[0-9]{7,15}" placeholder="Country code and number"></label>');
  if (!options.hasChildNodes()) options.textContent = 'Connect a Gmail or WhatsApp account from the sidebar to reuse it here.';
}

function launchExternal(url, popup) {
  if (window.pywebview?.api?.open_external) {
    return window.pywebview.api.open_external(url);
  }
  if (popup && !popup.closed) {
    popup.opener = null;
    popup.location.replace(url);
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

async function linkedApps() {
  selected = null;
  page('Connect your accounts', 'Connect Gmail for reading and WhatsApp Business for order messages.', 'Connectors');
  sidebar();
  const state = await api('/apps');
  const container = $('#content');
  container.innerHTML = `
    <form class="card" id="google-app">
      <div class="cardhead"><h2>Gmail</h2><span>${state.gmail ? esc(state.gmail.account) : 'Disconnected'}</span></div>
      <p>Authorize read-only Gmail access. Enable the Gmail API and use a Google OAuth ${state.hosted ? 'Web application' : 'Desktop app'} client.</p>
      <label>OAuth client JSON<textarea name="credentials" maxlength="16000" placeholder="Paste the JSON downloaded from Google Cloud" required></textarea></label>
      <p class="connection-note" role="status"></p>
      <footer><button type="button" data-refresh>Refresh status</button><button type="submit" class="primary">Sign in with Google</button></footer>
    </form>
    <form class="card" id="meta-app">
      <div class="cardhead"><h2>WhatsApp Business</h2><span>${state.whatsapp ? esc(state.whatsapp.account) : 'Disconnected'}</span></div>
      <p>${state.hosted ? 'Verify your Cloud API number, then register the webhook to pull text messages into your workflow.' : 'Verify your Cloud API number. Receiving messages requires a hosted Mindweave server reachable from Meta over HTTPS.'}</p>
      <label>Phone number ID<input name="phone" inputmode="numeric" pattern="[0-9]{5,25}" placeholder="From WhatsApp Cloud API setup" required></label>
      <label>Business access token<input name="token" type="password" autocomplete="off" required></label>
      ${state.hosted ? '<label>Meta app secret for webhooks<input name="app_secret" type="password" autocomplete="off"></label>' : ''}
      <p class="connection-note" role="status"></p>
      <footer><button type="button" data-refresh>Refresh status</button><button type="submit" class="primary">Verify and connect</button></footer>
    </form>`;
  for (const button of container.querySelectorAll('[data-refresh]')) {
    button.onclick = () => linkedApps().catch(e => message(e.message));
  }
  const google = $('#google-app');
  const meta = $('#meta-app');

  function disconnect(form, id) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Disconnect';
    button.onclick = () => busy(button, async () => {
      await api('/apps/' + id + '/disconnect', {});
      await linkedApps();
    });
    form.querySelector('footer').prepend(button);
  }
  if (state.gmail) disconnect(google, 'app-gmail');
  if (state.whatsapp) disconnect(meta, 'app-whatsapp');

  google.onsubmit = event => {
    event.preventDefault();
    const popup = window.pywebview?.api?.open_external ? null : window.open('about:blank', '_blank');
    busy(event.submitter, async () => {
      try {
        const r = await api('/apps/gmail/authorize', Object.fromEntries(new FormData(google)));
        await launchExternal(r.url, popup);
        google.reset();
        google.querySelector('.connection-note').textContent = 'Complete Google sign-in, then choose Refresh status.';
      } catch (error) {
        popup?.close();
        google.querySelector('.connection-note').textContent = error.message;
      }
    });
  };
  if (state.whatsapp?.webhook) {
    meta.querySelector('.connection-note').textContent = 'Webhook callback URL: ' + state.whatsapp.webhook;
  }
  meta.onsubmit = event => {
    event.preventDefault();
    busy(event.submitter, async () => {
      try {
        const result = await api('/apps/whatsapp', Object.fromEntries(new FormData(meta)));
        meta.reset();
        const { whatsapp } = await api('/apps');
        meta.querySelector('.cardhead span').textContent = result.account;
        meta.querySelector('.connection-note').textContent = result.verify_token && whatsapp.webhook
          ? 'Webhook URL: ' + whatsapp.webhook + '\nVerification token: ' + result.verify_token + '\nIn Meta, subscribe the webhook to messages.'
          : 'Number verified. To send messages from an existing agent, supply the recipient in its WhatsApp settings.';
      } catch (error) {
        meta.querySelector('.connection-note').textContent = error.message;
      }
    });
  };
}

async function editAgentApps(agent) {
  const assign = $('#assign');
  const state = await api('/apps');
  if (selected !== agent.id || !assign?.isConnected) return;
  const panel = document.createElement('form');
  panel.className = 'card schedule-card';
  panel.innerHTML = '<details><summary>Connected apps for this agent</summary><div class="agent-options"></div><footer><button class="primary">Save connections</button></footer></details>';
  const options = panel.querySelector('.agent-options');
  for (const [name, label, available] of [
    ['gmail_oauth', 'Use the connected Gmail inbox', !!state.gmail],
    ['whatsapp_inbox', 'Use the connected WhatsApp Business inbox', !!state.whatsapp?.can_receive],
  ]) {
    const row = document.createElement('label');
    row.className = 'check-line';
    row.innerHTML = '<input type="checkbox" name="' + name + '"> ' + esc(label) + (available ? '' : ' · Setup needed');
    row.firstElementChild.disabled = !available && !agent.linked_apps?.[name];
    row.firstElementChild.checked = !!agent.linked_apps?.[name];
    options.append(row);
  }
  if (state.whatsapp || agent.linked_apps?.whatsapp_recipient) {
    const row = document.createElement('label');
    row.innerHTML = 'WhatsApp send recipient (optional)<input name="whatsapp_recipient" inputmode="numeric" pattern="[0-9]{7,15}" placeholder="Country code and number">';
    row.querySelector('input').value = agent.linked_apps?.whatsapp_recipient || '';
    options.append(row);
  }
  panel.onsubmit = e => {
    e.preventDefault();
    busy(e.submitter, async () => {
      const settings = Object.fromEntries([...panel.querySelectorAll('input')].map(i => [i.name, i.type === "checkbox" ? i.checked : i.value]));
      const saved = await api('/agents/' + encodeURIComponent(agent.id) + '/apps', settings);
      workspace.agents = workspace.agents.map(a => a.id === saved.id ? saved : a);
      detail('agent', saved);
      message('Connected apps saved.');
    });
  };
  assign.after(panel);
}
