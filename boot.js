/* Pack It — accounts. Runs before the game: picks who is playing in this tab, signs up new
   players with a unique, friendly username, asks the admin for their password, and blocks
   players the admin paused or deleted. Each player keeps their own coins and things, so two
   tabs can be two different players. */
(() => {
  const VER = (document.currentScript && document.currentScript.src.split("?")[1]) || "";
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const raw = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };
  const tab = {
    get() { try { return sessionStorage.getItem("packit.tab") || ""; } catch { return ""; } },
    set(v) { try { v ? sessionStorage.setItem("packit.tab", v) : sessionStorage.removeItem("packit.tab"); } catch {} }
  };
  // Settings that belong to this device, not to one player.
  const DEVICE = new Set(["packit.accounts", "packit.lastAcc", "packit.adminOk", "packit.adminpwLocal", "packit.legacyDone", "packit.build", "packit.muted", "packit.musicOff"]);
  const isDevice = k => DEVICE.has(k) || k.startsWith("packit.open.") || !k.startsWith("packit.");

  /* ---------------- usernames ---------------- */
  const tidy = n => String(n || "").trim().replace(/\s+/g, " ");
  const keyOf = n => tidy(n).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const BAD = ["fuck", "fuk", "shit", "bitch", "cunt", "dick", "nigg", "nigga", "fag", "slut", "whore", "porn", "sex", "rape", "nazi", "hitler", "kill", "penis", "vagina", "boob", "tits", "anal", "cum", "horny", "nude", "naked", "pussy", "cock", "bastard", "asshole", "arse", "wank", "twat", "retard", "suicide", "murder", "cocaine", "heroin", "weed", "kkk", "isis", "terror", "pedo", "nonce", "piss", "bollock", "prick", "slag", "thot", "dildo", "fetish", "kys", "stfu", "wtf", "milf", "incest", "molest", "hentai", "xxx", "damn", "crap", "butt", "hoe", "dumb", "stupid", "idiot", "loser"];
  const OK_WORDS = ["skill", "essex", "sussex", "cucumber", "circum", "document", "canal", "analy", "banal", "shoe", "buttercup", "button", "butterfly", "scrap", "cumber", "therapist", "grape", "drape", "scunthorpe", "assassin", "classic", "pass", "glass", "grass", "class", "bass", "mass", "kissing", "titan", "title", "petit", "hoedown", "phoenix", "butter", "accum", "cumul", "parse", "announce", "torpedo", "peacock", "cockatoo", "cockroach", "hancock", "shoes", "mississippi", "crisis", "basis", "oasis"];
  const RESERVED = ["admin", "administrator", "owner", "moderator", "anthropic", "claude", "packit", "system", "official", "staff", "support", "helper", "mod", "god", "everyone", "nobody", "null", "undefined", "player", "guest"];
  function nameProblem(n) {
    if (n.length < 3 || n.length > 16) return "Use 3 to 16 characters.";
    if (!/^[A-Za-z0-9_ ]+$/.test(n)) return "Use only letters, numbers, spaces and _.";
    if (!/[A-Za-z]/.test(n)) return "Put at least one letter in it.";
    if (/(.)\1{4,}/i.test(n)) return "That has too many of the same letter in a row.";
    const low = n.toLowerCase();
    // Catch sneaky spellings too: n0ob → noob, 5h1t → shit, fuuuck → fuck.
    const leet = low.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/8/g, "b").replace(/9/g, "g");
    let flat = leet.replace(/[^a-z]/g, "");
    OK_WORDS.forEach(w => (flat = flat.split(w).join("")));
    const squash = flat.replace(/(.)\1+/g, "$1");
    if (BAD.some(w => flat.includes(w) || squash.includes(w))) return "Please pick a friendlier name. Keep it kind!";
    if (/\b(69|420|666|1488)\b/.test(low)) return "Please pick a different name.";
    const k = keyOf(n), word = k.replace(/_/g, "");
    if (RESERVED.includes(k) || RESERVED.includes(word) || ["admin", "owner", "moderator", "anthropic", "claude"].some(w => word.includes(w))) return "That name is saved for the game. Pick another one.";
    return "";
  }

  /* ---------------- players on this device ---------------- */
  const accounts = () => raw.get("packit.accounts", []).filter(a => a && a.key);
  const findAcc = k => accounts().find(a => a.key === k);
  function saveAcc(a) { const l = accounts().filter(x => x.key !== a.key); l.push(a); raw.set("packit.accounts", l); }
  const openElsewhere = k => Date.now() - (+raw.get("packit.open." + k, 0) || 0) < 6000;

  // Before accounts, the game kept one player per device. Turn that player into the first account.
  (function migrate() {
    if (raw.get("packit.legacyDone", false)) return;
    raw.set("packit.legacyDone", true);
    const p = raw.get("packit.profile", null); if (!p || !p.name) return;
    const key = keyOf(p.name); if (!key || findAcc(key)) return;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("packit.") && !isDevice(k)) localStorage.setItem("packit@" + key + "." + k.slice(7), localStorage.getItem(k));
      }
    } catch {}
    saveAcc({ key, name: tidy(p.name), at: Date.now(), legacy: true });
    if (!raw.get("packit.lastAcc", "")) raw.set("packit.lastAcc", key);
  })();

  /* ---------------- the website's online database (Firebase) ---------------- */
  // Each player signs in to their own copy of the Firebase app, so two tabs can be two players,
  // and each stays signed in on this device until they log out.
  const FB = window.PACKIT_FIREBASE && window.firebase && !window.claude ? window.PACKIT_FIREBASE : null;
  const fbEmail = k => `${k}@${FB.config.authDomain}`;
  const fbApp = k => { const n = "p_" + k; return firebase.apps.find(a => a.name === n) || firebase.initializeApp(FB.config, n); };
  const fbDbOf = app => { const d = app.firestore(); if (!d.__set) { try { d.settings({ ignoreUndefinedProperties: true, merge: true }); } catch {} d.__set = 1; } return d; };
  const fbUser = k => new Promise(res => { const a = fbApp(k).auth(); const off = a.onAuthStateChanged(u => { off(); res(u); }); });
  const fbShared = () => fbDbOf(firebase.apps.find(a => a.name === "[DEFAULT]") || firebase.initializeApp(FB.config));
  const adminOkFor = k => { const ok = raw.get("packit.adminOk", null); return !!(ok && ok.key === k && ok.until > Date.now()); };
  const fbErr = e => {
    const c = (e && e.code) || "";
    if (/email-already-in-use/.test(c)) return "Someone already has that username. Try another one!";
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "Wrong username or password.";
    if (/weak-password/.test(c)) return "The password needs 6 or more characters.";
    if (/too-many-requests/.test(c)) return "Too many tries. Wait a few minutes and try again.";
    if (/network-request-failed/.test(c)) return "No internet. Check your connection and try again.";
    if (/operation-not-allowed|configuration-not-found/.test(c)) return "Logins aren't switched on in Firebase yet (Authentication → Email/Password).";
    if (/permission-denied/.test(c)) return "The online database said no. The admin needs to paste the security rules in Firebase.";
    return "Something went wrong. Try again.";
  };
  // The website admin's first time online: their Firebase password is the admin password they already have.
  async function adminPwOk(pw) {
    const loc = raw.get("packit.adminpwLocal", null), cfg = window.PACKIT_ADMIN, rec = loc && loc.hash ? loc : cfg;
    if (!rec || !rec.hash || !window.crypto || !crypto.subtle) return false;
    try { return (await hashPw(pw, unb64(rec.salt), rec.iter || 150000)) === rec.hash; } catch { return false; }
  }
  // Sign in as one player. New players get made; players from before go online with a new password.
  async function fbSignIn(key, pw, { create = false, claim = false } = {}) {
    const auth = fbApp(key).auth(), em = fbEmail(key);
    if (create) return (await auth.createUserWithEmailAndPassword(em, pw)).user;
    try { return (await auth.signInWithEmailAndPassword(em, pw)).user; }
    catch (e) {
      if (!/invalid-credential|wrong-password|user-not-found|invalid-login/.test(e.code || "") || !claim) throw e;
      if (key === FB.adminKey && !(await adminPwOk(pw))) throw e;
      try { return (await auth.createUserWithEmailAndPassword(em, pw)).user; }
      catch (e2) { if (/email-already-in-use/.test(e2.code || "")) throw e; throw e2; }
    }
  }
  // After signing in: make sure the account is listed online, then start the game for this player.
  async function fbEnter(key, name, user, isNew) {
    const d = fbDbOf(fbApp(key));
    let a = null; try { const s = await d.doc("accounts/" + key).get(); a = s.exists ? s.data() : null; } catch {}
    if (!a) { a = { name, cuid: user.uid, at: Date.now() }; await d.doc("accounts/" + key).set(a); }
    if (key === FB.adminKey) raw.set("packit.adminOk", { key, until: Date.now() + 864e5 });
    const old = findAcc(key);
    saveAcc({ ...(old || {}), key, name: a.name || name, at: (old && old.at) || a.at || Date.now(), fresh: !!isNew || !!(old && old.fresh) });
    beginNow(key);
  }
  function fbClaude(key, user) {
    const d = fbDbOf(fbApp(key)), admin = user.email === fbEmail(FB.adminKey);
    PackAcc.fb = true; PackAcc.fbAuth = fbApp(key).auth(); PackAcc.fbAdmin = admin;
    window.claude = { fb: true, use: async n => n === "db" ? d : n === "user" ? { id: async () => user.uid, isOwner: async () => admin } : null };
  }
  let unlockKey = "";

  /* ---------------- cloud (the online version (coming soon), or Firebase on the website) ---------------- */
  let cloudP = null;
  function cloud() {
    if (cloudP) return cloudP;
    cloudP = (async () => {
      if (FB) { try { return { db: fbShared(), cuid: "" }; } catch { return null; } }
      if (!window.claude || !window.claude.use) return null;
      try {
        const timeout = new Promise(r => setTimeout(() => r(null), 12000));
        const got = await Promise.race([Promise.all([window.claude.use("db"), window.claude.use("user")]), timeout]);
        if (!got) return null;
        const [db, u] = got; if (!db || !u) return null;
        const cuid = await u.id(); return cuid ? { db, u, cuid } : null;
      } catch { return null; }
    })();
    return cloudP;
  }

  /* ---------------- the "Who's playing?" screen ---------------- */
  let ov = null, view = "pick", note = "", busy = false, ctl = {};
  function overlay() {
    if (!ov) { ov = document.createElement("div"); ov.className = "overlay accOv"; ov.id = "accOv"; document.body.appendChild(ov); ov.addEventListener("click", onClick); ov.addEventListener("keydown", onKey); }
    ov.hidden = false; return ov;
  }
  const TIP = `<p class="accTip">🧪 <b>Play as 2 players at once:</b> open this game's link in a second browser tab. That tab will ask who's playing, so you can pick or make another player. Each player has their own coins, things and score.</p>`;
  function render() {
    const o = overlay(), list = accounts();
    let body = "";
    if (view === "pick") {
      body = `<h2>🎒 Who's playing?</h2>${note ? `<p class="accNote">${note}</p>` : ""}
        ${list.length ? `<div class="accList">${list.map(a => { const c = ctl[a.key] || {}; const here = openElsewhere(a.key);
          return `<button class="accP" data-acc="${esc(a.key)}"${c.paused ? " disabled" : ""}><b>${esc(a.name)}</b><small>${c.paused ? "⏸️ Paused by the admin" : here ? "🟢 Playing in another tab" : a.admin ? "👑 Admin" : "Tap to play"}</small></button>`; }).join("")}</div>` : `<p class="muted">No players on this device yet.</p>`}
        <div class="accBtns"><button class="btn pri big" data-view="new">✨ New player</button><button class="btn" data-view="login">🔑 Log in with a username</button></div>${TIP}`;
    } else if (view === "unlock") {
      const a = findAcc(unlockKey) || { name: unlockKey }, isAdm = FB && unlockKey === FB.adminKey;
      body = `<h2>🔑 ${isAdm ? "Admin log in" : "Log in"}</h2><p class="muted">Type the password for <b>${esc(a.name)}</b>.${isAdm ? " Your admin password works here." : " First time online? Make up a password (6 or more characters). Your coins and things on this device come with you."}</p>
        <input id="ulPw" class="ain" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">
        <p class="accCheck" id="accCheck" aria-live="polite"></p>
        <div class="accBtns"><button class="btn pri big" data-ulgo="1">Log in</button><button class="btn" data-view="pick">← Back</button></div>`;
    } else if (view === "adminpw") {
      body = `<h2>👑 Admin log in</h2><p class="muted">Type the admin password to play as <b>${esc(adm.name)}</b> with admin powers.</p>
        <input id="admPw" class="ain" type="password" autocomplete="current-password" placeholder="Admin password" aria-label="Admin password">
        <label class="accRem"><input type="checkbox" id="admRem" checked> Remember me on this device for 24 hours</label>
        <p class="accCheck" id="accCheck" aria-live="polite"></p>
        <div class="accBtns"><button class="btn pri big" data-admgo="1">Log in as admin</button><button class="btn" data-view="login">← Back</button></div>
        <button class="btn accLink" data-admforgot="1">Forgot password?</button>`;
    } else {
      const isNew = view === "new";
      body = `<h2>${isNew ? "✨ New player" : "🔑 Log in"}</h2>
        <p class="muted">${isNew ? "Make up a username. Don't use your real name. It must be one nobody else has, and it has to be friendly." : (FB ? "Type your username and password. This works on any phone, iPad or computer. Are you the admin? Type <b>admin</b>." : "Type the username of a player you made before on this Claude account. Are you the admin? Type <b>admin</b>.")}</p>
        <input id="accName" class="ain" maxlength="16" autocomplete="off" spellcheck="false" placeholder="e.g. NeonPacker42" aria-label="Username">
        ${FB ? `<input id="accPw" class="ain" type="password" autocomplete="${isNew ? "new-password" : "current-password"}" placeholder="${isNew ? "Make a password (6 or more characters)" : "Password"}" aria-label="Password">${isNew ? `<input id="accPw2" class="ain" type="password" autocomplete="new-password" placeholder="Type the password again" aria-label="Type the password again">` : ""}` : ""}
        <p class="accCheck" id="accCheck" aria-live="polite"></p>
        <div class="accBtns"><button class="btn pri big" data-go="1">${isNew ? "Make my player" : "Log in"}</button><button class="btn" data-view="pick">← Back</button></div>`;
    }
    o.innerHTML = `<div class="card accCard" role="dialog" aria-modal="true">${body}</div>`;
    if ($("#admPw")) setTimeout(() => $("#admPw").focus(), 30);
    if ($("#ulPw")) setTimeout(() => $("#ulPw").focus(), 30);
    const inp = $("#accName"); if (inp) { inp.oninput = () => liveCheck(inp.value); setTimeout(() => inp.focus(), 30); }
    if (view === "pick") markPaused();
  }
  let markedOnce = false;
  async function markPaused() {
    if (markedOnce) return; markedOnce = true;
    const c = await cloud(); if (!c) return;
    try { const s = await c.db.collection("acctctl").get(); s.docs.forEach(d => (ctl[d.id] = d.data() || {})); if (view === "pick" && ov && !ov.hidden) render(); } catch {}
  }
  function liveCheck(v) {
    const el = $("#accCheck"); if (!el) return;
    const n = tidy(v); if (!n) { el.textContent = ""; el.className = "accCheck"; return; }
    const p = view === "new" ? nameProblem(n) : "";
    el.textContent = p || (view === "new" ? "✅ Looks good" : ""); el.className = "accCheck" + (p ? " bad" : " good");
  }
  function say(msg, good) { const el = $("#accCheck"); if (el) { el.textContent = msg; el.className = "accCheck " + (good ? "good" : "bad"); } }
  async function go() {
    if (busy) return; const n = tidy($("#accName").value), key = keyOf(n);
    if (!n) return say("Type a username.");
    if (FB) return fbGo(n, key);
    if (view === "new") {
      const p = nameProblem(n); if (p) return say(p);
      if (findAcc(key)) return say("You already have a player called that. Go back and tap it.");
      busy = true; say("Checking nobody else has it…", true);
      const c = await cloud();
      try {
        if (c) {
          const s = await c.db.doc("accounts/" + key).get();
          if (s.exists) { busy = false; return say("Someone already has that username. Try another one!"); }
          const at = Date.now();
          await c.db.doc("accounts/" + key).set({ name: n, cuid: c.cuid, at });
          saveAcc({ key, name: n, at, fresh: true });
        } else saveAcc({ key, name: n, at: Date.now(), fresh: true });
      } catch (e) { busy = false; console.warn(e); return say("Couldn't save that name. Check your internet and try again."); }
      busy = false; return begin(key);
    }
    // Typing "admin" logs in to the admin's player, after the admin password.
    if (key === "admin" || key === "administrator") return adminLogin();
    // Log in to a player made before.
    if (findAcc(key)) return pick(key);
    busy = true; say("Looking for that player…", true);
    const c = await cloud(); busy = false;
    if (!c) return say("No player with that username on this device.");
    try {
      const s = await c.db.doc("accounts/" + key).get();
      if (!s.exists) return say("No player has that username. Go back and make a new player.");
      const a = s.data();
      if (a.cuid !== c.cuid) return say("That username belongs to someone else.");
      const st = await c.db.doc("acctctl/" + key).get();
      if (st.exists && st.data().paused) return say("⏸️ That player is paused by the admin.");
      saveAcc({ key, name: a.name || n, at: a.at || Date.now() }); begin(key);
    } catch { say("Couldn't check that. Try again."); }
  }
  async function fbGo(n, key) {
    const pw = $("#accPw").value;
    if (view === "new") {
      const p = nameProblem(n); if (p) return say(p);
      if (key === FB.adminKey || (FB.adminAliases || []).includes(key)) return say("Someone already has that username. Try another one!");
      if (pw.length < 6) return say("The password needs 6 or more characters.");
      if (pw !== $("#accPw2").value) return say("The two passwords don't match.");
      busy = true; say("Checking nobody else has it…", true);
      try {
        const s = await fbShared().doc("accounts/" + key).get();
        if (s.exists) { busy = false; return say("Someone already has that username. Try another one!"); }
        const user = await fbSignIn(key, pw, { create: true });
        busy = false; return fbEnter(key, n, user, true);
      } catch (e) { console.warn(e); busy = false; return say(fbErr(e)); }
    }
    const adminTyped = key === "admin" || key === "administrator" || (FB.adminAliases || []).includes(key), k = adminTyped ? FB.adminKey : key;
    if (!pw) return say("Type your password.");
    busy = true; say("Logging in…", true);
    try { const user = await fbSignIn(k, pw, { claim: true }); busy = false; return fbEnter(k, adminTyped ? FB.adminName : n, user); }
    catch (e) { console.warn(e); busy = false; return say(fbErr(e)); }
  }
  async function unlockGo() {
    if (busy) return; const pw = $("#ulPw").value, a = findAcc(unlockKey) || { name: unlockKey };
    if (!pw) return say("Type your password.");
    busy = true; say("Logging in…", true);
    try { const user = await fbSignIn(unlockKey, pw, { claim: pw.length >= 6 }); busy = false; return fbEnter(unlockKey, a.name, user); }
    catch (e) { console.warn(e); busy = false; return say(fbErr(e)); }
  }
  let adm = null, admFails = 0, admLock = 0;
  async function adminLogin() {
    busy = true; say("Finding the admin…", true);
    const c = await cloud(); let key = "", name = "", rec = null;
    try {
      if (c) {
        const s = await c.db.doc("acctctl/__admin").get(); key = s.exists ? (s.data() || {}).key || "" : "";
        if (!key) { busy = false; return say("There's no admin yet. The game's owner becomes the admin the first time they play."); }
        const a = await c.db.doc("accounts/" + key).get(), ad = a.exists ? a.data() || {} : {};
        if (ad.cuid && ad.cuid !== c.cuid) { busy = false; return say("Only the game's owner can log in as admin."); }
        name = ad.name || key;
        rec = (await c.db.doc(`data/users/${c.cuid}/adminpw`).get()).data() || null;
      } else {
        const cfg = window.PACKIT_ADMIN;
        if (!cfg || !cfg.hash) { busy = false; return say("This website doesn't have an admin yet."); }
        key = cfg.key; name = cfg.name || cfg.key; const loc = raw.get("packit.adminpwLocal", null); rec = loc && loc.hash ? loc : cfg;
      }
    } catch (e) { console.warn(e); busy = false; return say("Couldn't check that. Try again."); }
    busy = false; adm = { key, name, rec };
    // No password made yet: go in, and the game asks the owner to make one.
    if (!rec || !rec.hash) return enterAdmin(false);
    view = "adminpw"; note = ""; render();
  }
  function enterAdmin(ok, rem) {
    if (!findAcc(adm.key)) saveAcc({ key: adm.key, name: adm.name, at: Date.now(), admin: true });
    if (ok) raw.set("packit.adminOk", { key: adm.key, until: Date.now() + (rem ? 864e5 : 3e5) }); else raw.del("packit.adminOk");
    begin(adm.key);
  }
  async function adminGo() {
    if (busy || !adm) return;
    if (Date.now() < admLock) return say(`Too many tries. Wait ${Math.ceil((admLock - Date.now()) / 1000)} seconds.`);
    const pw = $("#admPw").value; if (!pw) return say("Type the admin password.");
    if (!window.crypto || !crypto.subtle) return say("This browser can't check passwords.");
    busy = true; say("Checking…", true);
    let good = false; try { good = await hashPw(pw, unb64(adm.rec.salt), adm.rec.iter || 150000) === adm.rec.hash; } catch {}
    busy = false;
    if (!good) { $("#admPw").value = ""; if (++admFails >= 5) { admFails = 0; admLock = Date.now() + 60000; return say("Wrong 5 times. Wait 1 minute."); } return say("Wrong password."); }
    enterAdmin(true, $("#admRem").checked);
  }
  function pick(key) {
    const c = ctl[key] || {};
    if (c.paused) { note = "⏸️ That player is paused by the admin."; return render(); }
    begin(key);
  }
  function onClick(e) {
    const a = e.target.closest("[data-acc]"); if (a) return pick(a.dataset.acc);
    const v = e.target.closest("[data-view]"); if (v) { view = v.dataset.view; note = ""; return render(); }
    if (e.target.closest("[data-go]")) return go();
    if (e.target.closest("[data-admgo]")) return adminGo();
    if (e.target.closest("[data-ulgo]")) return unlockGo();
    if (e.target.closest("[data-admforgot]") && adm) { sessionStorage.setItem("packit.gateForgot", "1"); return enterAdmin(false); }
  }
  function onKey(e) { if (e.key === "Enter" && (e.target.id === "accName" || e.target.id === "accPw" || e.target.id === "accPw2")) go(); if (e.key === "Enter" && e.target.id === "ulPw") unlockGo(); if (e.key === "Enter" && e.target.id === "admPw") adminGo(); }

  /* ---------------- start the game as one player ---------------- */
  let started = false;
  async function begin(key) {
    if (!FB || started) return beginNow(key);
    let user = null; try { user = await fbUser(key); } catch {}
    if (user && key === FB.adminKey && !adminOkFor(key)) { try { await fbApp(key).auth().signOut(); } catch {} user = null; }
    if (!user) { unlockKey = key; view = "unlock"; note = ""; return render(); }
    // Pick up a new username (e.g. the admin renamed someone) from the online account
    try { const s = await fbDbOf(fbApp(key)).doc("accounts/" + key).get(), nm = s.exists && s.data().name, a = findAcc(key); if (nm && a && a.name !== nm) saveAcc({ ...a, name: String(nm) }); } catch {}
    beginNow(key);
  }
  function beginNow(key) {
    const a = findAcc(key); if (!a) return;
    if (FB && !started) { const u = fbApp(key).auth().currentUser; if (u) fbClaude(key, u); else { unlockKey = key; view = "unlock"; return render(); } }
    if (started) { tab.set(key); raw.set("packit.lastAcc", key); location.reload(); return; }
    started = true; tab.set(key); raw.set("packit.lastAcc", key);
    Object.assign(PackAcc, { key: a.key, name: a.name, at: a.at || 0, legacy: !!a.legacy, fresh: !!a.fresh });
    if (a.fresh) { delete a.fresh; saveAcc(a); }
    if (ov) ov.hidden = true;
    const beat = () => { if (!PackAcc.blocked) raw.set("packit.open." + key, Date.now()); };
    beat(); setInterval(beat, 2000);
    addEventListener("pagehide", () => raw.del("packit.open." + key));
    const s = document.createElement("script"); s.src = "app.js" + (VER ? "?" + VER : ""); document.body.appendChild(s);
  }
  function logout() {
    if (PackAcc.key) raw.del("packit.open." + PackAcc.key);
    if (PackAcc.fbAdmin && PackAcc.fbAuth) { raw.del("packit.adminOk"); PackAcc.fbAuth.signOut().catch(() => {}); }
    tab.set(""); raw.set("packit.lastAcc", ""); location.reload();
  }

  /* ---------------- admin password ---------------- */
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function hashPw(pw, salt, iter) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256));
  }
  let gateP = null;
  // Recovery code: shown once when a password is made. It lets the admin make a new password if they forget.
  const CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(12)); let c = ""; r.forEach((x, i) => { c += CODE_ABC[x % CODE_ABC.length]; if (i === 3 || i === 7) c += "-"; }); return c; };
  const cleanCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  function adminGate(db, cuid) {
    if (PackAcc.fb) return Promise.resolve(!!PackAcc.fbAdmin);
    if (gateP) return gateP;
    const ok = raw.get("packit.adminOk", null);
    if (ok && ok.key === PackAcc.key && ok.until > Date.now()) return Promise.resolve(true);
    gateP = new Promise(async done => {
      const finish = v => { gateP = null; if (ov) ov.hidden = true; done(v); };
      if (!window.crypto || !crypto.subtle) { console.warn("No crypto.subtle: admin password is off in this browser."); return finish(false); }
      const path = db && cuid ? `data/users/${cuid}/adminpw` : "";
      let rec = null;
      try { rec = path ? (await db.doc(path).get()).data() || null : raw.get("packit.adminpwLocal", null) || (window.PACKIT_ADMIN && window.PACKIT_ADMIN.hash ? window.PACKIT_ADMIN : null); } catch { rec = null; }
      const store = async r => { if (path) await db.doc(path).set(r); else raw.set("packit.adminpwLocal", r); rec = r; };
      let fails = 0, lockUntil = 0, mode = !rec || !rec.hash ? "set" : "login";
      if (mode === "login" && sessionStorage.getItem("packit.gateForgot")) mode = "forgot";
      sessionStorage.removeItem("packit.gateForgot");
      const locked = () => Date.now() < lockUntil ? `Too many tries. Wait ${Math.ceil((lockUntil - Date.now()) / 1000)} seconds.` : "";
      const miss = msg => { fails++; if (fails >= 5) { lockUntil = Date.now() + 60000; fails = 0; return say("Wrong 5 times. Wait 1 minute."); } return say(msg); };
      const remember = () => { const r = $("#pwRem"); if (!r || r.checked) raw.set("packit.adminOk", { key: PackAcc.key, until: Date.now() + 864e5 }); else raw.del("packit.adminOk"); };
      // Saves a new password with a brand new recovery code, then shows the code.
      async function savePw(pw, extra) {
        const salt = crypto.getRandomValues(new Uint8Array(16)), rsalt = crypto.getRandomValues(new Uint8Array(16)), iter = 150000, code = newCode();
        const r = { salt: b64(salt), iter, hash: await hashPw(pw, salt, iter), rsalt: b64(rsalt), rhash: await hashPw(cleanCode(code), rsalt, iter), at: Date.now(), ...(extra || {}) };
        await store(r); return code;
      }
      async function addCode() {
        const rsalt = crypto.getRandomValues(new Uint8Array(16)), code = newCode();
        await store({ ...rec, rsalt: b64(rsalt), rhash: await hashPw(cleanCode(code), rsalt, rec.iter || 150000) }); return code;
      }
      function draw() {
        const o = overlay(), nm = `<b>${esc(PackAcc.name)}</b>`;
        const newPw = `<input id="pw1" class="ain" type="password" autocomplete="new-password" placeholder="New password (6 or more characters)" aria-label="New password">
          <input id="pw2" class="ain" type="password" autocomplete="new-password" placeholder="Type it again" aria-label="Type the new password again">`;
        const rem = `<label class="accRem"><input type="checkbox" id="pwRem" checked> Remember me on this device for 24 hours</label>`;
        const wasReset = rec && rec.resetAt && mode === "login" ? `<p class="accNote">🔁 Your admin password was reset on ${new Date(rec.resetAt).toLocaleString()}. If that wasn't you, reset it again with your recovery code.</p>` : "";
        let h = "";
        if (mode === "set") h = `<h2>👑 Set your admin password</h2><p class="muted">You're the admin, ${nm}! Make a password for your admin account. You'll need it to log in as admin. Nobody can see it, not even the game.</p>${newPw}${rem}`;
        else if (mode === "login") h = `<h2>👑 Admin log in</h2>${wasReset}<p class="muted">Type your admin password to use admin powers as ${nm}.</p><input id="pw1" class="ain" type="password" autocomplete="current-password" placeholder="Admin password" aria-label="Password">${rem}`;
        else if (mode === "forgot") h = rec.rhash
          ? `<h2>🔁 Reset your admin password</h2><p class="muted">Type the recovery code you got when you made your password (it looks like <b>ABCD-EFGH-JKLM</b>), then make a new password.</p><input id="rc" class="ain" autocomplete="off" spellcheck="false" placeholder="Recovery code" aria-label="Recovery code" style="text-transform:uppercase;letter-spacing:2px">${newPw}`
          : `<h2>🔁 Reset your admin password</h2><p class="muted">Your password was made before recovery codes existed, so you can reset it this once without a code. Next time you'll need the recovery code we give you now.</p>${newPw}`;
        o.innerHTML = `<div class="card accCard" role="dialog" aria-modal="true">${h}<p class="accCheck" id="accCheck" aria-live="polite"></p>
          <div class="accBtns"><button class="btn pri big" id="pwGo">${mode === "set" ? "Save password" : mode === "login" ? "Log in as admin" : "Reset password"}</button>${mode === "forgot" ? `<button class="btn" id="pwBack">← Back</button>` : `<button class="btn" id="pwSkip">Play as a normal player</button>`}</div>
          ${mode === "login" ? `<button class="btn accLink" id="pwForgot">Forgot password?</button>` : ""}</div>`;
        const first = $("#rc") || $("#pw1"); setTimeout(() => first.focus(), 30);
        o.querySelectorAll("input").forEach(x => x.addEventListener("keydown", e => e.key === "Enter" && submit()));
        $("#pwGo").onclick = submit;
        if ($("#pwSkip")) $("#pwSkip").onclick = () => finish(false);
        if ($("#pwBack")) $("#pwBack").onclick = () => { mode = "login"; draw(); };
        if ($("#pwForgot")) $("#pwForgot").onclick = () => { mode = "forgot"; draw(); };
      }
      function showCode(code, msg) {
        const o = overlay();
        o.innerHTML = `<div class="card accCard" role="dialog" aria-modal="true"><h2>📝 Your recovery code</h2><p>${msg}</p>
          <p class="accCode" id="rcShow">${code}</p>
          <p class="muted">Write it down and keep it somewhere safe. If you ever forget your admin password, tap <b>Forgot password?</b> and type this code to make a new one. <b>It's only shown this once.</b></p>
          <label class="accRem"><input type="checkbox" id="rcOk"> I've written down my recovery code</label>
          <div class="accBtns"><button class="btn" id="rcCopy">📋 Copy</button><button class="btn pri big" id="rcDone" disabled>Continue</button></div></div>`;
        $("#rcCopy").onclick = () => { try { navigator.clipboard.writeText(code).then(() => ($("#rcCopy").textContent = "✅ Copied"), () => {}); } catch {} };
        // No browser pop-ups here: they're blocked on claude.ai, which left this screen stuck.
        $("#rcOk").onchange = () => ($("#rcDone").disabled = !$("#rcOk").checked);
        $("#rcDone").onclick = () => { if ($("#rcOk").checked) finish(true); };
      }
      function newPwProblem() {
        const a = $("#pw1").value, b = $("#pw2").value;
        if (a.length < 6) return "Use at least 6 characters.";
        if (a !== b) return "The two passwords don't match.";
        return "";
      }
      async function submit() {
        try {
          if (mode === "set") {
            const p = newPwProblem(); if (p) return say(p);
            say("Saving…", true); const code = await savePw($("#pw1").value); remember();
            return showCode(code, "Your admin password is saved. Here is your recovery code.");
          }
          if (mode === "login") {
            if (locked()) return say(locked());
            say("Checking…", true);
            if (await hashPw($("#pw1").value, unb64(rec.salt), rec.iter || 150000) !== rec.hash) { $("#pw1").value = ""; return miss("Wrong password."); }
            remember();
            if (!rec.rhash) return showCode(await addCode(), "You're in! Your password doesn't have a recovery code yet, so here's one.");
            return finish(true);
          }
          // forgot
          if (locked()) return say(locked());
          if (rec.rhash) {
            const c = cleanCode($("#rc").value); if (c.length !== 12) return say("The recovery code has 12 letters and numbers.");
            const p = newPwProblem(); if (p) return say(p);
            say("Checking…", true);
            if (await hashPw(c, unb64(rec.rsalt), rec.iter || 150000) !== rec.rhash) return miss("That recovery code isn't right.");
          } else { const p = newPwProblem(); if (p) return say(p); say("Saving…", true); }
          const code = await savePw($("#pw1").value, { resetAt: Date.now() });
          raw.set("packit.adminOk", { key: PackAcc.key, until: Date.now() + 864e5 });
          return showCode(code, "✅ Your admin password was reset. Your old recovery code doesn't work any more. Here is your new one.");
        } catch (e) { console.warn(e); say("Couldn't save that. Check your internet and try again."); }
      }
      draw();
    });
    return gateP;
  }
  function lockAdmin() { raw.del("packit.adminOk"); }

  /* ---------------- paused or deleted by the admin ---------------- */
  function status(st, db, cuid) {
    const s = st || {};
    if (wiped) return;
    if (s.deletedAt && s.deletedAt > (PackAcc.at || 0)) return wipe(db, cuid);
    if (s.paused) {
      if (PackAcc.blocked && ov && !ov.hidden && $("#accSwitch")) return;
      PackAcc.blocked = true;
      const o = overlay();
      o.innerHTML = `<div class="card accCard" role="dialog" aria-modal="true"><h2>⏸️ Account paused</h2><p>The admin has paused <b>${esc(PackAcc.name)}</b>. You can't play as this player until the admin un-pauses it.</p><div class="accBtns"><button class="btn pri" id="accSwitch">👥 Play as someone else</button></div></div>`;
      $("#accSwitch").onclick = logout;
    } else if (PackAcc.blocked) { PackAcc.blocked = false; if (ov) ov.hidden = true; }
  }
  let wiped = false;
  async function wipe(db, cuid) {
    if (wiped) return; wiped = true;
    PackAcc.blocked = true;
    const key = PackAcc.key, pre = "packit@" + key + ".";
    try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre)) ks.push(k); } ks.forEach(k => localStorage.removeItem(k)); } catch {}
    raw.set("packit.accounts", accounts().filter(a => a.key !== key)); raw.del("packit.open." + key);
    if (raw.get("packit.adminOk", {}).key === key) raw.del("packit.adminOk");
    if (db && cuid) for (const d of ["save", "codes", "friends"]) { try { await db.doc(`data/users/${cuid}/${d}_${key}`).delete(); } catch {} }
    if (PackAcc.fbAuth && PackAcc.fbAuth.currentUser) { try { await PackAcc.fbAuth.currentUser.delete(); } catch { try { await PackAcc.fbAuth.signOut(); } catch {} } }
    tab.set(""); raw.set("packit.lastAcc", "");
    const o = overlay();
    o.innerHTML = `<div class="card accCard" role="dialog" aria-modal="true"><h2>🗑️ Account deleted</h2><p>The admin deleted <b>${esc(PackAcc.name)}</b>, so its coins and things are gone.</p><div class="accBtns"><button class="btn pri" id="accSwitch">OK</button></div></div>`;
    $("#accSwitch").onclick = () => location.reload();
  }

  /* ---------------- what the game uses ---------------- */
  const PackAcc = window.PackAcc = {
    key: "", name: "", at: 0, legacy: false, fresh: false, blocked: false,
    lsKey: k => (!PackAcc.key || isDevice(k) ? k : "packit@" + PackAcc.key + "." + k.slice(7)),
    nameProblem, keyOf, logout, adminGate, lockAdmin, status, accounts
  };

  /* ---------------- which player is this tab? ---------------- */
  let key = tab.get();
  if (!key || !findAcc(key)) {
    key = "";
    const last = raw.get("packit.lastAcc", "");
    if (last && findAcc(last)) {
      if (!openElsewhere(last)) key = last;
      else note = `<b>${esc(findAcc(last).name)}</b> is already playing in another tab. Pick a different player for this tab, or make a new one.`;
    }
  }
  if (key) begin(key); else render();
})();
