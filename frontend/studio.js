const $ = (s) => document.querySelector(s);
let workspace, providers, selected, timer;
let currentProject = localStorage.getItem("mindweave-project") || "default";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
async function api(path, body) {
  const options = { headers: { "X-Mindweave-Project": currentProject } };
  if (body !== undefined) {
    options.method = "POST";
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  if (response.status === 401 && path !== "/connections") {
    const reason = await response.clone().json().catch(() => ({}));
    if (reason.detail === 'Please sign in.') location.replace('/login');
  }
  const data = await response.json().catch(() => { throw Error('Studio returned HTTP ' + response.status + '. Check that your workspace is running.'); });
  if (!response.ok) throw Error(data.detail || "Request failed");
  return data;
}
function message(text = "") {
  const notice = $("#notice");
  notice.textContent = text;
}
async function busy(button, action) {
  button.disabled = true;
  const label = button.textContent;
  button.textContent = "Working…";
  message();
  try {
    await action();
  } catch (e) {
    message(e.message);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}
function theme(light) {
  document.documentElement.classList.toggle("light", light);
  $("#theme").textContent = light ? "☾  Dark mode" : "☼  Light mode";
}
theme(
  (localStorage.theme ||
    (matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark")) === "light",
);
$("#theme").onclick = (event) => {
  const light = !document.documentElement.classList.contains("light");
  const apply = () => {theme(light); localStorage.theme = light ? "light" : "dark";};
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {apply(); return;}
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  const radius = Math.hypot(Math.max(x, innerWidth-x), Math.max(y,innerHeight-y));
  const transition = document.startViewTransition(apply);
  transition.ready.then(()=>{
    const timing={duration:760,easing:"cubic-bezier(.65,0,.35,1)"};
    document.documentElement.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]}, {...timing,pseudoElement:"::view-transition-new(root)"});
    document.documentElement.animate({opacity:[1,.6],transform:["scale(1)","scale(.985)"]},{...timing,pseudoElement:"::view-transition-old(root)"});
  }).catch(()=>{});
};
$("#menu").onclick = () => document.body.classList.toggle("open");
function page(title, subtitle, crumb) {
  clearTimeout(timer);
  window.scrollTo(0,0);
  message();
  document.body.classList.remove("open", "diagram");
  $("#title").textContent = title;
  $("#subtitle").textContent = subtitle;
  $("#crumb").textContent = crumb;
}
function sidebar() {
  $("#ac").textContent = workspace.agents.filter(a => !a.archived).length;
  for (const kind of ["agent", "team"]) {
    const rows = workspace[kind + "s"].filter(x => !x.archived),
      nav = $("#" + kind + "s");
    nav.replaceChildren();
    if (!rows.length) {
      nav.innerHTML = '<p class="empty">No ' + kind + "s yet</p>";
      continue;
    }
    for (const x of rows) {
      const b = document.createElement("button");
      b.classList.toggle("active", selected === x.id);
      b.classList.toggle("research-active", x.role === "Researcher" && x.name === "Researcher");
      b.innerHTML =
        '<span class="avatar">' +
        jellyAvatar(x.role || 'Support') +
        "</span><span>" +
        esc(x.name) +
        "<small>" +
        esc(x.model_id || x.members.length + " agents") +
        "</small></span>";
      b.onclick = () => detail(kind, x);
      nav.append(b);
    }
  }
}
function create() {
  selected = null;
  page(
    "Create an agent",
    "Give your agent a role, a model, and the tools to get to work.",
    "New agent",
  );
  sidebar();
  $("#content").replaceChildren($("#agentform").content.cloneNode(true));
  const f = $("#agentForm"),
    field = (k) => f.elements.namedItem(k);
  const submit = f.querySelector("[type=submit]");
  submit.disabled = true;
  const readSchedule = scheduleFields($("#schedule-fields"));
  mountLinkedOptions(f).catch(e => message(e.message));
  for(const role of specialties) field("role").add(new Option(role,role));
  $("#choose").onclick = () => openModelPicker(async (connection, model) => {
    field("connection_id").value = connection?.id || "";
    field("provider").value = connection?.provider || "";
    field("model_id").value = model || "";
    $("#choose").textContent = connection ? connection.label + " / " + model : "Choose a model +";
    submit.disabled = !connection;
  }, field("connection_id").value, field("model_id").value).catch(e => message(e.message));
  const hint = $('#research-hint');
  field("role").onchange = () => {
    hint.hidden = field("role").value !== "Researcher";
    if (!hint.hidden) {
      field("name").value ||= "Researcher";
      field("instructions").value ||= researcherPrompt;
    }
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!field("connection_id").value) return;
    busy(submit, async () => {
      const x = await api("/agents", { ...Object.fromEntries(new FormData(f)), ...linkedValues(f), schedule: readSchedule() });
      workspace.agents.unshift(x);
      detail("agent", x);
    });
  };
}
function renderHistory(runs) {
  const el = $("#history");
  if (!el) return;
  el.innerHTML = runs
    .map(
      (r) =>
        "<details open><summary>" +
        esc(r.task) +
        " · " +
        esc(r.status) +
        "</summary>" +
        r.steps
          .map(
            (s) =>
              "<h3>" + esc(s.agent) + "</h3><pre>" + esc(s.output) + "</pre>",
          )
          .join("") +
        (r.result ? "<h3>Final result</h3><pre>"+esc(r.result)+"</pre>" : "") +
          (r.error ? "<p>" + esc(r.error) + "</p>" : "") +
        "</details>",
    )
    .join("");
}
function detail(kind, x) {
  selected = x.id;
  page(
    x.name,
    kind === "agent"
      ? x.model_id + " · " + x.provider
      : "Team · " +
          x.members
            .map((id) => workspace.agents.find((a) => a.id === id)?.name)
            .join(" / "),
    kind === "agent" ? "Agent workspace" : "Team workspace",
  );
  sidebar();
  $("#content").innerHTML =
    '<form class="card" id="assign"><div class="cardhead"><h2>Assign a task</h2></div><details><summary>Instructions' +
    (kind === "agent" ? " & connectors" : "") +
    "</summary><p>" +
    esc(x.instructions) +
    "</p>" +
    esc((x.connectors || []).join(" · ")) +
    '</details><br><label>Task<textarea name="task" rows="4" required placeholder="What should ' +
    esc(x.name) +
    ' work on?"></textarea></label><footer><small>' +
    (kind === "team"
      ? "Context travels with each handoff"
      : "Output appears below") +
    '</small><button class="primary">Run task ↗</button></footer></form><section class="card history"><h2>Run history</h2><div id="history"></div></section>';
  if (kind === "agent") {
    mountExperience(x.id);
    addScheduleEditor(x);
    if (x.role === "Researcher") documentPanel(x);
    editAgentApps(x).catch(e => message(e.message));
  }
  if(x.graph){
    const edit=document.createElement('button');edit.type='button';edit.textContent='Edit workflow';edit.onclick=()=>graphEditor(x);$('#assign .cardhead').append(edit);
  }
  async function refresh() {
    if (selected !== x.id) return;
    const runs = workspace.runs.filter((r) => r.target === x.id);
    renderHistory(runs);
    if (kind === "agent" || runs.some((r) => r.status === "running")) {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const w = await api("/workspace");
          if (selected === x.id) {
            workspace = w;
            if (kind === "agent" && !w.runs.some(r => r.target === x.id && r.status === "running")) reloadExperience(x.id);
            refresh();
          }
        } catch (e) {
          message(e.message);
        }
      }, runs.some(r => r.status === "running") ? 1500 : 20000);
    }
  }
  refresh();
  $("#assign").onsubmit = (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    busy(f.querySelector(".primary"), async () => {
      const r = await api("/runs", {
        target: x.id,
        kind,
        task: f.elements.task.value,
      });
      workspace.runs.unshift(r);
      f.reset();
      refresh();
    });
  };
}
window.addEventListener("DOMContentLoaded", async () => {
  try {
    await bootProjects();
    $("#new").onclick = create;
    $("#researcher").onclick = openResearcher;
    $("#combine").onclick = combinePulse;
    $("#profile").onclick = profilePage;
    $("#linked-apps").onclick = () => linkedApps().catch(e => message(e.message));
    await loadProfile();
    create();
  } catch (e) {
    message(e.message);
  }
});
