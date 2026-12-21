(() => {
  const $ = (s) => document.querySelector(s);
  const status = $("#connectionStatus");
  const authPanel = $("#authPanel");
  const appPanel = $("#appPanel");
  const client = window.supabase.createClient(
    window.DNS_CONTROL_CONFIG.supabaseUrl,
    window.DNS_CONTROL_CONFIG.supabaseKey
  );
  let currentUser = null;

  function message(target, text, isError = false) {
    target.textContent = text;
    target.classList.toggle("error", isError);
    target.hidden = !text;
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function domainIsValid(value) {
    return /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value);
  }
  function setConnected(user) {
    currentUser = user;
    authPanel.hidden = !!user;
    appPanel.hidden = !user;
    $("#signOut").hidden = !user;
    status.textContent = user ? "SUPABASE CONNECTED" : "SIGN IN REQUIRED";
    status.classList.toggle("connected", !!user);
    $("#signedInAs").textContent = user ? user.email : "";
  }
  async function loadDashboard() {
    if (!currentUser) return;
    const [rulesRes, devicesRes, logsRes] = await Promise.all([
      client.from("dns_domain_rules").select("*").order("created_at", {ascending:false}).limit(100),
      client.from("dns_devices").select("*").order("created_at", {ascending:false}).limit(100),
      client.from("dns_query_logs").select("domain,client_label,action,queried_at").order("queried_at", {ascending:false}).limit(100)
    ]);
    for (const result of [rulesRes, devicesRes, logsRes]) {
      if (result.error) throw result.error;
    }
    renderRules(rulesRes.data || []);
    renderDevices(devicesRes.data || []);
    renderLogs(logsRes.data || []);
    const logs = logsRes.data || [];
    const blocked = logs.filter(x => x.action === "blocked").length;
    $("#statQueries").textContent = logs.length.toLocaleString();
    $("#statBlocked").textContent = blocked.toLocaleString();
    $("#statRate").textContent = logs.length ? Math.round(blocked / logs.length * 100) + "%" : "—";
    $("#statDevices").textContent = (devicesRes.data || []).filter(x => x.is_enabled).length.toLocaleString();
    $("#activityCaption").textContent = logs.length ? "Latest " + logs.length + " recorded queries" : "No query events recorded yet";
  }
  function renderRules(rows) {
    const body = $("#rules"); body.replaceChildren();
    if (!rows.length) body.append(rowMessage(3, "No saved domain rules yet."));
    rows.forEach(rule => {
      const tr = document.createElement("tr");
      tr.append(element("td", rule.domain), element("td", rule.rule_type === "block" ? "Block" : "Allow", "tag " + rule.rule_type));
      const td = element("td");
      const btn = element("button", "Delete", "textButton");
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        const {error} = await client.from("dns_domain_rules").delete().eq("id", rule.id);
        if (error) { btn.disabled = false; alert(error.message); return; }
        await loadDashboard();
      });
      td.append(btn); tr.append(td); body.append(tr);
    });
  }
  function renderDevices(rows) {
    const body = $("#devices"); body.replaceChildren();
    if (!rows.length) body.append(rowMessage(3, "No devices added yet."));
    rows.forEach(device => {
      const tr = document.createElement("tr");
      tr.append(element("td", device.name), element("td", device.device_type), element("td", device.is_enabled ? "Active" : "Paused", "tag " + (device.is_enabled ? "allow" : "")));
      body.append(tr);
    });
  }
  function renderLogs(rows) {
    const body = $("#logs"); body.replaceChildren();
    if (!rows.length) body.append(rowMessage(4, "No DNS events yet. These will appear when a resolver integration is added."));
    rows.slice(0,15).forEach(log => {
      const tr = document.createElement("tr");
      tr.append(element("td", log.domain), element("td", log.client_label || "—"), element("td", log.action, "tag " + (log.action === "blocked" ? "block" : "allow")), element("td", new Date(log.queried_at).toLocaleString()));
      body.append(tr);
    });
  }
  function rowMessage(span, text) {
    const tr = document.createElement("tr"), td = element("td", text);
    td.colSpan = span; td.className = "emptyCell"; tr.append(td); return tr;
  }

  $("#authForm").addEventListener("submit", async event => {
    event.preventDefault();
    const email = $("#email").value.trim();
    const password = $("#password").value;
    const mode = $("#authMode").value;
    const button = $("#authSubmit");
    button.disabled = true; message($("#authMessage"), "Connecting…");
    try {
      const result = mode === "signup"
        ? await client.auth.signUp({email, password})
        : await client.auth.signInWithPassword({email, password});
      if (result.error) throw result.error;
      if (result.data.session) {
        setConnected(result.data.user);
        await client.from("dns_profiles").upsert({user_id:result.data.user.id,name:"Home network"},{onConflict:"user_id",ignoreDuplicates:true});
        await loadDashboard();
        message($("#appMessage"), "Signed in successfully.");
      } else {
        message($("#authMessage"), "Check your email to confirm your account, then sign in.");
      }
    } catch (error) { message($("#authMessage"), error.message || "Could not sign in.", true); }
    finally { button.disabled = false; }
  });
  $("#authMode").addEventListener("change", () => {
    $("#authSubmit").textContent = $("#authMode").value === "signup" ? "Create account" : "Sign in";
  });
  $("#signOut").addEventListener("click", async () => {
    await client.auth.signOut(); setConnected(null);
  });
  $("#ruleForm").addEventListener("submit", async event => {
    event.preventDefault();
    const domain = $("#domain").value.trim().toLowerCase();
    if (!domainIsValid(domain)) { message($("#ruleMessage"), "Enter a valid domain, such as example.com.", true); return; }
    const rule_type = $("#ruleType").value;
    const {error} = await client.from("dns_domain_rules").insert({user_id:currentUser.id,domain,rule_type});
    if (error) { message($("#ruleMessage"), error.code === "23505" ? "That domain already has a rule." : error.message, true); return; }
    $("#domain").value = ""; message($("#ruleMessage"), "Rule saved to Supabase.");
    await loadDashboard();
  });
  $("#deviceForm").addEventListener("submit", async event => {
    event.preventDefault();
    const name = $("#deviceName").value.trim();
    if (!name) return;
    const {error} = await client.from("dns_devices").insert({user_id:currentUser.id,name,device_type:$("#deviceType").value});
    if (error) { message($("#deviceMessage"), error.message, true); return; }
    $("#deviceName").value = ""; message($("#deviceMessage"), "Device saved.");
    await loadDashboard();
  });
  $("#refresh").addEventListener("click", async () => {
    try { await loadDashboard(); message($("#appMessage"), "Data refreshed."); }
    catch (error) { message($("#appMessage"), error.message, true); }
  });

  client.auth.onAuthStateChange((_event, session) => {
    setConnected(session?.user || null);
    if (session?.user) setTimeout(() => loadDashboard().catch(e => message($("#appMessage"), e.message, true)), 0);
  });
  client.auth.getSession().then(({data,error}) => {
    if (error) throw error;
    setConnected(data.session?.user || null);
    if (data.session?.user) loadDashboard().catch(e => message($("#appMessage"), e.message, true));
  }).catch(error => {
    status.textContent = "CONNECTION ERROR";
    message($("#authMessage"), error.message, true);
  });
})();