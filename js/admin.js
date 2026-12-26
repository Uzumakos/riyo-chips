// Riyo chips — admin page
(function () {
  const C = window.RiyoCore, API = window.RiyoAPI, I = window.RiyoI18n;
  const t = I.t, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const CUR = (window.RIYO_CONFIG || {}).CURRENCY || "HTG";
  const money = (n) => C.money(n, CUR);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const A = { pin: sessionStorage.getItem("riyo_pin") || "", data: null, tab: "orders", filter: "open" };

  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2200); }
  // in-page dialog (works inside app wrappers that block confirm/prompt)
  function ask(text, withInput, def) {
    return new Promise(res => {
      document.body.insertAdjacentHTML("beforeend", `<div class="scrim" id="askScrim"></div><div class="sheet" id="askSheet"><div class="grab"></div>
        <h2 style="margin-bottom:12px">${esc(text)}</h2>${withInput ? `<input type="number" id="askVal" value="${esc(def)}" style="margin-bottom:12px">` : ""}
        <div class="row"><button class="btn btn-green" id="askOk">OK</button><button class="btn btn-ghost" id="askNo">✕</button></div></div>`);
      const done = (v) => { $("#askScrim").remove(); $("#askSheet").remove(); res(v); };
      $("#askOk").onclick = () => done(withInput ? $("#askVal").value : true);
      $("#askNo").onclick = $("#askScrim").onclick = () => done(withInput ? null : false);
      if (withInput) $("#askVal").focus();
    });
  }
  async function op(name, data) { return API.call("admin", { pin: A.pin, op: name, data }); }
  async function reload() { A.data = await op("all"); render(); }
  const langBar = () => `<div class="langs dark">${I.langs.map(l => `<button data-act="lang" data-v="${l}" class="${I.lang === l ? "on" : ""}">${l === "ht" ? "KR" : l.toUpperCase()}</button>`).join("")}</div>`;

  function loginView(err) {
    return `<div class="card" style="max-width:360px;margin:60px auto;text-align:center">
      <img src="${C.logoFor(A.data ? A.data.settings : {})}" alt="" style="width:80px;margin:0 auto 10px;border-radius:50%">
      <h2 style="margin-bottom:14px">Riyo Admin</h2>
      ${API.demo ? `<div class="banner demo">${t("demo_banner")} PIN: ${API.demoPin}</div>` : ""}
      <label class="field"><span>${t("pin")}</span><input type="password" id="pin" inputmode="numeric" autocomplete="current-password"></label>
      ${err ? `<div class="err">${esc(err)}</div>` : ""}
      <button class="btn btn-green btn-block" data-act="login">${t("login")}</button>
      <div style="margin-top:14px">${langBar()}</div>
    </div>`;
  }

  function stats() {
    const today = new Date().toISOString().slice(0, 10);
    const os = A.data.orders;
    const td = os.filter(o => String(o.created_at).slice(0, 10) === today && o.status !== "canceled");
    const pending = os.filter(o => ["new", "confirmed", "delivering"].includes(o.status)).length;
    return `<div class="stats">
      <div class="stat glass"><b>${td.length}</b><span>${t("today")}</span></div>
      <div class="stat glass"><b>${pending}</b><span>${t("pending")}</span></div>
      <div class="stat glass"><b>${money(td.reduce((a, o) => a + C.num(o.total), 0))}</b><span>${t("revenue_today")}</span></div>
    </div>`;
  }

  function ordersTab() {
    let os = A.data.orders;
    if (A.filter === "open") os = os.filter(o => ["new", "confirmed", "delivering"].includes(o.status));
    else if (A.filter !== "all") os = os.filter(o => o.status === A.filter);
    const filters = ["open", "all"].concat(C.ORDER_STATUSES);
    return stats() + `<div class="filters">${filters.map(f => `<button data-act="filter" data-v="${f}" class="${A.filter === f ? "on" : ""}">${f === "open" ? t("pending") : f === "all" ? t("all") : t("status_" + f)}</button>`).join("")}</div>
      ${os.length ? os.map(orderCard).join("") : `<div class="card empty">—</div>`}`;
  }
  function orderCard(o) {
    const items = typeof o.items === "string" ? JSON.parse(o.items || "[]") : (o.items || []);
    const waClient = C.waLink(o.phone, C.whatsappText(Object.assign({}, o, { items }), "client", o.lang || "ht"));
    return `<div class="card order-card">
      <div class="head"><div><b>#${esc(o.id)}</b> <span class="pill ${esc(o.status)}">${t("status_" + o.status)}</span> <span class="pill ${C.bool(o.paid) ? "paid" : "unpaid"}">${C.bool(o.paid) ? t("paid") : t("unpaid")}</span>
        <div class="small muted">${new Date(o.created_at).toLocaleString()}</div></div><b>${money(o.total)}</b></div>
      <div class="small"><b>${esc(o.customer_name)}</b> · +${esc(o.phone)}${C.bool(o.is_shop) ? " · 🏪" : ""}${C.bool(o.account_request) ? ` · <a href="#" data-act="tab" data-v="customers" class="pill new" style="text-decoration:none">🔑 ${t("account_badge")}</a>` : ""}</div>
      <div class="small">${esc(o.zone_name)} — ${esc(o.address)}</div>
      ${o.notes ? `<div class="small muted">📝 ${esc(o.notes)}</div>` : ""}
      <div class="small" style="margin-top:6px">${items.map(l => `${l.qty} × ${esc(l.name_ht || l.id)}${l.wholesale ? " (gwo)" : ""}`).join(" · ")}</div>
      <div class="small muted">${t("subtotal")} ${money(o.subtotal)} · ${t("delivery")} ${money(o.delivery_fee)}${C.num(o.discount) ? ` · ${t("discount")} −${money(o.discount)}` : ""}${o.promo_code ? ` · ${esc(o.promo_code)}` : ""}${C.bool(o.loyalty_redeemed) ? " · 🎁" : ""}</div>
      <div class="small"><b>${C.PAY_LABEL[o.payment_method] || esc(o.payment_method)}</b>${o.payment_ref ? ` · Ref: ${esc(o.payment_ref)}` : ""}</div>
      <div class="actions">
        <select data-act="status" data-v="${esc(o.id)}">${C.ORDER_STATUSES.map(s => `<option value="${s}" ${o.status === s ? "selected" : ""}>${t("status_" + s)}</option>`).join("")}</select>
        <a class="btn btn-wa btn-sm" href="${esc(waClient)}" target="_blank" rel="noopener" data-act="wa-confirm" data-v="${esc(o.id)}">${t("confirm_wa")}</a>
        <a class="btn btn-ghost btn-sm" href="tel:+${esc(o.phone)}">${t("call")}</a>
        <button class="btn btn-ghost btn-sm" data-act="paid" data-v="${esc(o.id)}" data-paid="${C.bool(o.paid) ? 0 : 1}">${C.bool(o.paid) ? t("mark_unpaid") : t("mark_paid")}</button>
        <button class="btn btn-ghost btn-sm" data-act="fee" data-v="${esc(o.id)}">${t("edit_fee")}</button>
      </div></div>`;
  }

  const f = (label, key, val, type, extra) => `<label class="field"><span>${label}</span><input type="${type || "text"}" data-k="${key}" value="${esc(val == null ? "" : val)}" ${extra || ""}></label>`;
  const chk = (label, key, val) => `<div class="toggle"><span>${label}</span><input type="checkbox" data-k="${key}" ${C.bool(val) ? "checked" : ""}></div>`;

  function productsTab() {
    const list = A.data.products.slice().sort((a, b) => C.num(a.sort) - C.num(b.sort));
    return list.map(p => productForm(p)).join("") + `<button class="btn btn-dark btn-block" data-act="new-product">+ ${t("new_product")}</button>`;
  }
  function productForm(p, open) {
    return `<details class="item card" style="padding:0" ${open ? "open" : ""}><summary><span>${esc(p.name_ht || t("new_product"))}</span><span>${money(p.price)} ${C.bool(p.active) ? "" : "🚫"}</span></summary>
      <div class="body" data-form="product" data-id="${esc(p.id || "")}">
        ${chk(t("active"), "active", p.active)}
        ${f(t("name") + " (KR)", "name_ht", p.name_ht)}${f(t("name") + " (FR)", "name_fr", p.name_fr)}${f(t("name") + " (EN)", "name_en", p.name_en)}
        ${f(t("description") + " (KR)", "desc_ht", p.desc_ht)}${f(t("description") + " (FR)", "desc_fr", p.desc_fr)}${f(t("description") + " (EN)", "desc_en", p.desc_en)}
        <div class="grid2">${f("Kategori (KR)", "category_ht", p.category_ht)}${f("Catégorie (FR)", "category_fr", p.category_fr)}</div>
        ${f("Category (EN)", "category_en", p.category_en)}
        <div class="grid2">${f(t("price") + " (" + CUR + ")", "price", p.price, "number")}${f(t("order"), "sort", p.sort, "number")}</div>
        <div class="grid2">${f(t("wholesale_price"), "wholesale_price", p.wholesale_price, "number")}${f(t("wholesale_min"), "wholesale_min", p.wholesale_min, "number")}</div>
        ${f(t("image"), "image", p.image, "text", 'placeholder="assets/product-2-sq.jpg"')}
        ${f(t("image") + " — pake san fon (PNG)", "pack_image", p.pack_image, "text", 'placeholder="assets/pack.png"')}
        <div class="grid2">${f("Foto men gason", "hand_man_image", p.hand_man_image, "text", 'placeholder="assets/hand-man.webp"')}${f("Foto men fanm", "hand_woman_image", p.hand_woman_image, "text", 'placeholder="assets/hand-woman.webp"')}</div>
        <div class="row"><button class="btn btn-green" data-act="save" data-v="product">${t("save")}</button>${p.id ? `<button class="btn btn-ghost" data-act="del" data-v="product" data-id="${esc(p.id)}">${t("delete")}</button>` : ""}</div>
      </div></details>`;
  }
  function zonesTab() {
    return A.data.zones.map(z => zoneForm(z)).join("") + `<button class="btn btn-dark btn-block" data-act="new-zone">+ ${t("new_zone")}</button>`;
  }
  function zoneForm(z, open) {
    return `<details class="item card" style="padding:0" ${open ? "open" : ""}><summary><span>${esc(z.name || t("new_zone"))}</span><span>${money(z.fee)} ${C.bool(z.active) ? "" : "🚫"}</span></summary>
      <div class="body" data-form="zone" data-id="${esc(z.id || "")}">${chk(t("active"), "active", z.active)}
        <div class="grid2">${f(t("name"), "name", z.name)}${f(t("fee") + " (" + CUR + ")", "fee", z.fee, "number")}</div>
        <div class="row"><button class="btn btn-green" data-act="save" data-v="zone">${t("save")}</button>${z.id ? `<button class="btn btn-ghost" data-act="del" data-v="zone" data-id="${esc(z.id)}">${t("delete")}</button>` : ""}</div></div></details>`;
  }
  function promosTab() {
    return (C.bool(A.data.settings.feature_promos) ? "" : `<div class="banner closed">${t("feature_promos")}: OFF</div>`) +
      A.data.promos.map(p => promoForm(p)).join("") + `<button class="btn btn-dark btn-block" data-act="new-promo">+ ${t("new_promo")}</button>`;
  }
  function promoForm(p, open) {
    return `<details class="item card" style="padding:0" ${open ? "open" : ""}><summary><span>${esc(p.code || t("new_promo"))}</span><span class="small">${t("uses")}: ${C.num(p.uses)} ${C.bool(p.active) ? "" : "🚫"}</span></summary>
      <div class="body" data-form="promo" data-id="${esc(p.code || "")}">${chk(t("active"), "active", p.active)}
        <div class="grid2">${f(t("code"), "code", p.code, "text", 'style="text-transform:uppercase"')}
          <label class="field"><span>${t("type")}</span><select data-k="type">${["percent", "fixed", "free_delivery"].map(x => `<option value="${x}" ${p.type === x ? "selected" : ""}>${t(x)}</option>`).join("")}</select></label></div>
        <div class="grid2">${f(t("value"), "value", p.value, "number")}${f(t("min_subtotal"), "min_subtotal", p.min_subtotal, "number")}</div>
        <div class="grid2">${f(t("expires"), "expires", p.expires, "date")}${f(t("max_uses"), "max_uses", p.max_uses, "number")}</div>
        <div class="row"><button class="btn btn-green" data-act="save" data-v="promo">${t("save")}</button>${p.code ? `<button class="btn btn-ghost" data-act="del" data-v="promo" data-id="${esc(p.code)}">${t("delete")}</button>` : ""}</div></div></details>`;
  }
  function reviewsTab() {
    return (C.bool(A.data.settings.feature_reviews) ? "" : `<div class="banner closed">${t("feature_reviews")}: OFF</div>`) +
      (A.data.reviews.length ? A.data.reviews.map(r => `<div class="card order-card"><div class="head"><b>${esc(r.name)}</b><span class="stars">${"★".repeat(r.rating)}</span></div>
      <div class="small">${esc(r.comment)}</div><div class="small muted">${new Date(r.created_at).toLocaleString()}</div>
      <div class="actions"><button class="btn btn-sm ${C.bool(r.approved) ? "btn-ghost" : "btn-green"}" data-act="review" data-v="${esc(r.id)}" data-on="${C.bool(r.approved) ? 0 : 1}">${C.bool(r.approved) ? t("hide") : t("approve")}</button>
      <button class="btn btn-ghost btn-sm" data-act="del" data-v="review" data-id="${esc(r.id)}">${t("delete")}</button></div></div>`).join("") : `<div class="card empty">—</div>`);
  }
  function loyaltyTab() {
    const need = C.num(A.data.settings.loyalty_stamps_needed, 10);
    return (C.bool(A.data.settings.feature_loyalty) ? "" : `<div class="banner closed">${t("feature_loyalty")}: OFF</div>`) +
      (A.data.loyalty.length ? A.data.loyalty.map(l => `<div class="card order-card"><div class="head"><div><b>${esc(l.name || "—")}</b><div class="small muted">+${esc(l.phone)}</div></div><div style="text-align:right"><b>${C.num(l.stamps)}/${need}</b>${C.num(l.free_packs) ? `<div class="small">🎁 ${C.num(l.free_packs)}</div>` : ""}</div></div>
      <div class="actions"><label class="small">${t("stamps")} <input type="number" min="0" value="${C.num(l.stamps)}" style="width:80px" id="ls_${esc(l.phone)}"></label>
        <label class="small">🎁 ${t("free_packs")} <input type="number" min="0" value="${C.num(l.free_packs)}" style="width:70px" id="lf_${esc(l.phone)}"></label>
        <button class="btn btn-ghost btn-sm" data-act="stamps" data-v="${esc(l.phone)}">${t("save")}</button></div></div>`).join("") : `<div class="card empty">—</div>`);
  }
  function customersTab() {
    const list = (A.data.customers || []).slice().sort((a, b) => (a.status === "requested" ? 0 : 1) - (b.status === "requested" ? 0 : 1));
    const off = C.bool(A.data.settings.feature_accounts) ? "" : `<div class="banner closed">${t("feature_accounts")}: OFF</div>`;
    const fresh = A.newPin ? `<div class="card order-card" style="border:2px solid var(--green)">
        <div class="small muted">${t("new_pin")} · ${esc(A.newPin.name || "")} +${esc(A.newPin.phone)}</div>
        <div style="font-family:var(--font-display);font-size:2.2rem;letter-spacing:6px;margin:4px 0">${esc(A.newPin.pin)}</div>
        <div class="small" style="margin-bottom:10px">${t("pin_once")}</div>
        <a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="${esc(C.waLink(A.newPin.phone, C.pinText(A.newPin.name, A.newPin.pin, A.newPin.lang)))}">${t("send_pin_wa")}</a></div>` : "";
    const cards = list.length ? list.map(c => `<div class="card order-card"><div class="head"><div><b>${esc(c.name || "—")}</b><div class="small muted">+${esc(c.phone)}</div></div>
        <span class="pill ${c.status === "requested" ? "new" : c.status === "active" ? "delivered" : "canceled"}">${t("acc_" + c.status)}</span></div>
        ${c.last_login ? `<div class="small muted">${t("last_login")}: ${new Date(c.last_login).toLocaleString()}</div>` : ""}
        <div class="actions">
          <button class="btn btn-sm ${c.status === "requested" ? "btn-green" : "btn-ghost"}" data-act="give-pin" data-v="${esc(c.phone)}" data-name="${esc(c.name || "")}">🔑 ${c.has_pin ? t("new_pin") : t("give_pin")}</button>
          ${c.status === "disabled" ? `<button class="btn btn-ghost btn-sm" data-act="cust-status" data-v="${esc(c.phone)}" data-s="${c.has_pin ? "active" : "requested"}">${t("enable")}</button>`
            : `<button class="btn btn-ghost btn-sm" data-act="cust-status" data-v="${esc(c.phone)}" data-s="disabled">${t("disable")}</button>`}
        </div></div>`).join("") : `<div class="card empty">${t("no_customers")}</div>`;
    return off + fresh + cards + `<details class="item card" style="padding:0;margin-top:12px"><summary><span>+ ${t("add_customer")}</span></summary>
      <div class="body" data-form="customer"><div class="grid2">${f(t("name"), "name", "")}${f(t("phone"), "phone", "", "tel", 'placeholder="3X XX XX XX"')}</div>
      <button class="btn btn-green" data-act="add-customer">🔑 ${t("give_pin")}</button></div></details>`;
  }

  function settingsTab() {
    const s = A.data.settings;
    return `<div class="card" data-form="settings">
      <h2 style="margin-bottom:6px">${t("features")}</h2>
      ${chk(t("store_open"), "store_open", s.store_open)}
      ${chk(t("feature_loyalty"), "feature_loyalty", s.feature_loyalty)}
      ${chk(t("feature_promos"), "feature_promos", s.feature_promos)}
      ${chk(t("feature_reviews"), "feature_reviews", s.feature_reviews)}
      ${chk(t("feature_wholesale"), "feature_wholesale", s.feature_wholesale)}
      ${chk(t("feature_accounts"), "feature_accounts", s.feature_accounts === undefined ? true : s.feature_accounts)}
      <div style="height:14px"></div>
      ${f(t("whatsapp_number"), "whatsapp_number", s.whatsapp_number, "tel", 'placeholder="509XXXXXXXX"')}
      <div class="grid2">${f(t("moncash_number"), "moncash_number", s.moncash_number, "tel")}${f(t("moncash_name"), "moncash_name", s.moncash_name)}</div>
      <div class="grid2">${f(t("natcash_number"), "natcash_number", s.natcash_number, "tel")}${f(t("natcash_name"), "natcash_name", s.natcash_name)}</div>
      ${f(t("loyalty_stamps_needed"), "loyalty_stamps_needed", s.loyalty_stamps_needed, "number")}
      <h2 style="margin:18px 0 6px">${t("logo")}</h2>
      <div class="row" style="align-items:center;gap:14px;margin-bottom:10px">
        <img src="${C.logoFor(s)}" alt="" style="width:64px;border-radius:50%">
        <span class="small muted">${C.isHolidayLogo(s) ? t("logo_now_holiday") : t("logo_now_normal")}</span></div>
      <label class="field"><span>${t("logo_mode")}</span><select data-k="logo_mode">
        ${["auto", "normal", "holiday"].map(m => `<option value="${m}" ${(s.logo_mode || "auto") === m ? "selected" : ""}>${t("logo_" + m)}</option>`).join("")}</select></label>
      <div class="grid2">${f(t("holiday_from"), "holiday_start", s.holiday_start || "12-01", "text", 'placeholder="12-01" inputmode="numeric" pattern="\\d{1,2}-\\d{1,2}"')}${f(t("holiday_to"), "holiday_end", s.holiday_end || "01-06", "text", 'placeholder="01-06" inputmode="numeric" pattern="\\d{1,2}-\\d{1,2}"')}</div>
      <div class="small muted" style="margin:-4px 0 12px">${t("logo_help")}</div>
      ${f(t("announcement") + " (KR)", "announcement_ht", s.announcement_ht)}${f(t("announcement") + " (FR)", "announcement_fr", s.announcement_fr)}${f(t("announcement") + " (EN)", "announcement_en", s.announcement_en)}
      <button class="btn btn-green btn-block" data-act="save" data-v="settings">${t("save")}</button>
    </div>
    ${API.demo ? `<button class="btn btn-ghost btn-block" style="margin-top:14px" data-act="reset">${t("reset_demo")}</button>` : ""}`;
  }

  const TABS = [["orders", "orders"], ["customers", "customers"], ["products", "products"], ["zones", "zones"], ["promos", "promos"], ["reviews", "reviews"], ["loyalty", "loyalty"], ["settings", "settings"]];
  function render(err) {
    const app = $("#app");
    if (!A.data) { app.innerHTML = loginView(err); return; }
    const body = { orders: ordersTab, customers: customersTab, products: productsTab, zones: zonesTab, promos: promosTab, reviews: reviewsTab, loyalty: loyaltyTab, settings: settingsTab }[A.tab]();
    app.innerHTML = `<div class="topline"><div class="row"><img src="${C.logoFor(A.data.settings)}" alt="" style="width:46px;border-radius:50%"><b style="font-family:var(--font-display);font-size:1.1rem">Riyo Admin</b></div>
      <div class="row">${langBar()}<button class="rbtn" data-act="refresh" aria-label="refresh">↻</button><button class="btn btn-ghost btn-sm" data-act="logout">${t("logout")}</button></div></div>
      ${API.demo ? `<div class="banner demo">${t("demo_banner")}</div>` : ""}
      <div class="tabs-wrap">
        <button class="tabs-arrow left" data-act="tabs-scroll" data-v="-1" aria-label="‹">‹</button>
        <div class="tabs" id="tabs">${TABS.map(([k, l]) => `<button data-act="tab" data-v="${k}" class="${A.tab === k ? "on" : ""}">${t(l)}${k === "orders" ? ` (${A.data.orders.filter(o => o.status === "new").length})` : ""}${k === "customers" ? ` (${(A.data.customers || []).filter(c => c.status === "requested").length})` : ""}</button>`).join("")}</div>
        <button class="tabs-arrow right" data-act="tabs-scroll" data-v="1" aria-label="›">›</button>
      </div>
      <div class="view">${body}</div>`;
    setupTabs();
  }

  // Tab bar: scroll with arrows, mouse wheel, drag or swipe; the active tab stays in view.
  function setupTabs() {
    const bar = $("#tabs"); if (!bar) return;
    bar.style.scrollBehavior = "auto";
    bar.scrollLeft = A.tabsScroll || 0;
    const on = $(".on", bar);
    if (on) {
      const l = on.offsetLeft - 40, r = on.offsetLeft + on.offsetWidth + 40;
      if (l < bar.scrollLeft) bar.scrollLeft = l; else if (r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r - bar.clientWidth;
    }
    requestAnimationFrame(() => { bar.style.scrollBehavior = ""; });
    const arrows = () => {
      const max = bar.scrollWidth - bar.clientWidth - 2;
      $(".tabs-arrow.left").classList.toggle("off", bar.scrollLeft <= 2);
      $(".tabs-arrow.right").classList.toggle("off", bar.scrollLeft >= max);
      A.tabsScroll = bar.scrollLeft;
    };
    bar.addEventListener("scroll", arrows, { passive: true });
    bar.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && bar.scrollWidth > bar.clientWidth) { e.preventDefault(); bar.scrollLeft += e.deltaY; }
    }, { passive: false });
    bar.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") A.drag = { x: e.clientX, s: bar.scrollLeft, moved: false }; });
    if (!A.dragBound) {
      A.dragBound = true;
      window.addEventListener("pointermove", (e) => { const d = A.drag, b = $("#tabs"); if (!d || !b) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 4) { d.moved = true; b.style.scrollBehavior = "auto"; b.scrollLeft = d.s - dx; } });
      window.addEventListener("pointerup", () => { const b = $("#tabs"); if (b) b.style.scrollBehavior = ""; if (A.drag && A.drag.moved) { A.justDragged = true; setTimeout(() => { A.justDragged = false; }, 50); } A.drag = null; });
    }
    arrows();
  }

  function collect(form) {
    const o = {};
    $$("[data-k]", form).forEach(el => {
      const k = el.dataset.k;
      if (el.type === "checkbox") o[k] = el.checked;
      else if (el.type === "number") o[k] = el.value === "" ? "" : Number(el.value);
      else o[k] = el.value.trim();
    });
    return o;
  }

  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-act]"); if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    try {
      if (act === "lang") { I.setLang(v); return render(); }
      if (act === "login") {
        A.pin = $("#pin").value.trim();
        try { await op("login"); sessionStorage.setItem("riyo_pin", A.pin); await reload(); }
        catch (e) { A.pin = ""; render(e.message === "bad_pin" ? t("bad_pin") : (e.message === "locked" ? "⏳" : t("err_generic"))); }
        return;
      }
      if (act === "logout") { sessionStorage.removeItem("riyo_pin"); A.pin = ""; A.data = null; return render(); }
      if (act === "refresh") { await reload(); return toast("↻"); }
      if (act === "tab") { ev.preventDefault(); if (A.justDragged) return; A.tab = v; A.newPin = null; return render(); }
      if (act === "give-pin") {
        if (!(await ask(t("give_pin") + " · +" + v + "?"))) return;
        const r = await op("issuePin", { phone: v, name: el.dataset.name });
        const o = A.data.orders.find(o => String(o.phone) === String(r.phone));
        A.newPin = Object.assign(r, { lang: (o && o.lang) || I.lang }); await reload(); window.scrollTo(0, 0); return;
      }
      if (act === "add-customer") {
        const form = el.closest("[data-form]"); const d = collect(form);
        if (!C.validPhone(d.phone)) return toast(t("invalid_phone"));
        const r = await op("issuePin", { phone: d.phone, name: d.name });
        A.newPin = Object.assign(r, { lang: I.lang }); await reload(); window.scrollTo(0, 0); return;
      }
      if (act === "cust-status") { await op("setCustomer", { phone: v, status: el.dataset.s }); toast("✓"); return reload(); }
      if (act === "tabs-scroll") { const bar = $("#tabs"); bar.scrollBy({ left: Number(v) * bar.clientWidth * 0.7, behavior: "smooth" }); return; }
      if (act === "filter") { A.filter = v; return render(); }
      if (act === "paid") { await op("updateOrder", { id: v, paid: el.dataset.paid === "1" }); return reload(); }
      if (act === "wa-confirm") {
        const o = A.data.orders.find(o => o.id === v);
        if (o && o.status === "new") { op("updateOrder", { id: v, status: "confirmed" }).then(reload); }
        return; // the link itself opens WhatsApp
      }
      if (act === "fee") {
        const o = A.data.orders.find(o => o.id === v);
        const val = await ask(t("edit_fee") + " (" + CUR + ")", true, o.delivery_fee);
        if (val === null || val === "" || isNaN(Number(val))) return;
        await op("updateOrder", { id: v, delivery_fee: Number(val) }); return reload();
      }
      if (act === "new-product") { $(".view").insertAdjacentHTML("afterbegin", productForm({ active: true, price: 125, sort: A.data.products.length + 1 }, true)); return; }
      if (act === "new-zone") { $(".view").insertAdjacentHTML("afterbegin", zoneForm({ active: true, fee: 0 }, true)); return; }
      if (act === "new-promo") { $(".view").insertAdjacentHTML("afterbegin", promoForm({ active: true, type: "percent", value: 10, uses: 0, max_uses: 0 }, true)); return; }
      if (act === "save") {
        const form = el.closest("[data-form]"); const data = collect(form);
        if (v === "product") { if (form.dataset.id) data.id = form.dataset.id; await op("saveProduct", data); }
        if (v === "zone") { if (form.dataset.id) data.id = form.dataset.id; await op("saveZone", data); }
        if (v === "promo") { if (form.dataset.id && form.dataset.id !== String(data.code).toUpperCase()) await op("deletePromo", { code: form.dataset.id }); await op("savePromo", data); }
        if (v === "settings") await op("saveSettings", data);
        toast("✓ " + t("saved")); return reload();
      }
      if (act === "del") {
        if (!(await ask(t("delete") + "?"))) return;
        const id = el.dataset.id;
        if (v === "product") await op("deleteProduct", { id });
        if (v === "zone") await op("deleteZone", { id });
        if (v === "promo") await op("deletePromo", { code: id });
        if (v === "review") await op("deleteReview", { id });
        return reload();
      }
      if (act === "review") { await op("setReview", { id: v, approved: el.dataset.on === "1" }); return reload(); }
      if (act === "stamps") { await op("adjustLoyalty", { phone: v, stamps: Math.min(Number($("#ls_" + CSS.escape(v)).value), C.num(A.data.settings.loyalty_stamps_needed, 10) - 1), free_packs: Number($("#lf_" + CSS.escape(v)).value) }); toast("✓"); return reload(); }
      if (act === "reset") { if (await ask(t("reset_demo") + "?")) { await op("resetDemo"); return reload(); } }
    } catch (e) { toast(e.message === "bad_pin" ? t("bad_pin") : t("err_generic")); }
  });
  document.addEventListener("change", async (ev) => {
    const el = ev.target;
    if (el.dataset.act === "status") {
      try { await op("updateOrder", { id: el.dataset.v, status: el.value }); toast("✓"); reload(); } catch (e) { toast(t("err_generic")); }
    }
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.id === "pin") $("[data-act=login]").click(); });

  (async function boot() {
    if (A.pin) { try { await reload(); return; } catch (e) { A.pin = ""; sessionStorage.removeItem("riyo_pin"); } }
    render();
  })();
})();
