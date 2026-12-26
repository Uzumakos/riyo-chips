// Riyo chips — customer app (single page, hash routes)
(function () {
  const C = window.RiyoCore, API = window.RiyoAPI, I = window.RiyoI18n, H = window.RiyoHands;
  const t = I.t, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const CUR = (window.RIYO_CONFIG || {}).CURRENCY || "HTG";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => C.money(n, CUR);
  const store = {
    get: (k, d) => { try { const v = JSON.parse(localStorage.getItem("riyo_" + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem("riyo_" + k, JSON.stringify(v))
  };

  const S = {
    cfg: null, cart: store.get("cart", {}), favs: store.get("favs", []), hand: store.get("hand", "woman"),
    me: store.get("me", {}), orders: store.get("orders", []), isShop: store.get("is_shop", false),
    cat: "all", query: "", searchOpen: false, promo: "", promoMsg: null, pay: "cash", loyalty: null, redeem: false,
    qty: 1, lastOrder: null, installEvt: null, err: null,
    token: store.get("token", ""), account: null, wantAccount: false
  };
  const saveCart = () => store.set("cart", S.cart);
  const LOGO = () => C.logoFor((S.cfg && S.cfg.settings) || {});

  const ICON = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h12M4 17h16"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.4 5 6.9 5c2 0 3.4 1.1 4.1 2.3h2C13.7 6.1 15.1 5 17.1 5c3.5 0 5.7 3.4 4.4 6.7C19.5 16.4 12 21 12 21z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21.5 8H6"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.6a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4s0 4 4 4zm0 0s1.5-5 4-4 0 4-4 4z"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-4 4 3 3m-6 0 2 2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>'
  };

  // ---------- helpers ----------
  const settings = () => (S.cfg && S.cfg.settings) || {};
  const feat = (k) => C.bool(settings()["feature_" + k]);
  const products = () => (S.cfg && S.cfg.products) || [];
  const prod = (id) => products().find(p => String(p.id) === String(id));
  const pName = (p) => C.productName(p, I.lang);
  const pCat = (p) => p["category_" + I.lang] || p.category_ht || "";
  const pDesc = (p) => p["desc_" + I.lang] || p.desc_ht || "";
  const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
  const cartArr = () => Object.keys(S.cart).filter(id => S.cart[id] > 0 && prod(id)).map(id => ({ id, qty: S.cart[id] }));
  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2400);
  }
  function errText(e) { const m = (e && e.message) || ""; if (!navigator.onLine) return t("offline"); const s = t(m); return s === m ? t("err_generic") : s; }

  let uid = 0;
  function handStage(p, cls) {
    const src = p.pack_image || p.image;
    const n = ++uid;
    return `<div class="hand-stage ${cls || ""}">
      ${["man", "woman"].map(st => {
        const photo = p["hand_" + st + "_image"];
        const inner = photo
          ? `<div class="bobber"><img class="hand-photo" src="${esc(photo)}" alt="${esc(t("hand_" + st))} · ${esc(pName(p))}" loading="lazy" decoding="async"></div>`
          : `<div class="tilt"><div class="bobber">${H.svg(st, src, "-" + n)}</div></div>`;
        return `<div class="hand ${st} ${photo ? "is-photo" : ""} ${S.hand === st ? "" : "off"}" data-hand="${st}">${inner}</div>`;
      }).join("")}
    </div>`;
  }
  function handSwitch(extra) {
    return `<div class="hand-switch ${extra || ""}"><span>${t("hand_choose")}</span>
      <div class="seg ${S.hand === "woman" ? "right" : ""}"><div class="knob"></div>
        <button data-act="hand" data-v="man" class="${S.hand === "man" ? "on" : ""}">${t("hand_man")}</button>
        <button data-act="hand" data-v="woman" class="${S.hand === "woman" ? "on" : ""}">${t("hand_woman")}</button>
      </div></div>`;
  }
  function setHand(v) {
    S.hand = v; store.set("hand", v);
    $$(".hand-stage .hand").forEach(el => el.classList.toggle("off", el.dataset.hand !== v));
    $$(".seg").forEach(seg => { seg.classList.toggle("right", v === "woman"); $$("button", seg).forEach(b => b.classList.toggle("on", b.dataset.v === v)); });
  }
  function floaties(spots) {
    return spots.map(([top, left, size, delay]) => `<i class="floaty" style="top:${top};left:${left};width:${size}px;height:${size}px;animation-delay:${delay}s"></i>`).join("");
  }
  function langs(dark) {
    return `<div class="langs ${dark ? "dark" : ""}">${I.langs.map(l => `<button data-act="lang" data-v="${l}" class="${I.lang === l ? "on" : ""}">${l === "ht" ? "KR" : l.toUpperCase()}</button>`).join("")}</div>`;
  }
  const accentLine = '<svg viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M3 9 C 50 2, 120 2, 197 8"/></svg>';

  // ---------- views ----------
  function viewWelcome() {
    const p = products()[0];
    return `<div class="welcome" id="welcome"><div class="inner">
      <div class="wtop"><img class="logo" src="${LOGO()}" alt="Riyo chips">${langs()}</div>
      <h1>${t("welcome_title")}</h1>
      <p>${esc(t("welcome_sub"))}</p>
      ${floaties([["32%", "8%", 30, -1], ["46%", "84%", 24, -3], ["70%", "14%", 20, -5], ["26%", "70%", 18, -2]])}
      ${p ? handStage(p) : '<div class="hand-stage"></div>'}
      ${handSwitch()}
      <button class="pill-go" data-act="start">${t("get_started")}<span class="arrow">${ICON.arrow}</span></button>
    </div></div>`;
  }

  function banners() {
    const s = settings(); let h = "";
    if (API.demo) h += `<div class="banner demo">${t("demo_banner")}</div>`;
    if (!C.bool(s.store_open)) h += `<div class="banner closed">${t("closed")}</div>`;
    return h;
  }

  function viewHome() {
    const s = settings();
    const ann = s["announcement_" + I.lang] || s.announcement_ht;
    const cats = [...new Set(products().map(pCat).filter(Boolean))];
    let list = products().filter(p => S.cat === "all" || pCat(p) === S.cat);
    if (S.query) { const q = S.query.toLowerCase(); list = list.filter(p => (pName(p) + " " + pDesc(p)).toLowerCase().includes(q)); }
    const head = `${esc(t("head_pre"))} <span class="accent">${esc(t("head_accent"))}${accentLine}</span> ${esc(t("head_post"))}`;
    return `<div class="view">
      <div class="topline">
        <button class="rbtn" data-act="menu" aria-label="${t("menu")}">${ICON.menu}</button>
        <div class="row">
          <button class="rbtn" data-act="search" aria-label="search">${ICON.search}</button>
          <button class="rbtn" data-act="news" aria-label="${t("news")}">${ICON.bell}${ann ? '<span class="dot"></span>' : ""}</button>
        </div>
      </div>
      ${banners()}
      <h1 class="headline">${head}</h1>
      <div class="search ${S.searchOpen ? "" : "hidden"}"><input type="text" id="q" value="${esc(S.query)}" placeholder="${esc(t("search_ph"))}"></div>
      <div class="cats">
        <button data-act="cat" data-v="all" class="${S.cat === "all" ? "on" : ""}">${t("all_cats")}</button>
        ${cats.map(c => `<button data-act="cat" data-v="${esc(c)}" class="${S.cat === c ? "on" : ""}">${esc(c)}</button>`).join("")}
      </div>
      <div class="sec-head"><h2>${t("best")}</h2><button data-act="go" data-v="cart" aria-label="${t("cart")}">${ICON.right}</button></div>
      <div class="collection">
        ${list.length ? list.map((p, i) => collectionCard(p, i, list.length)).join("") : `<div class="empty" style="width:100%">${t("no_results")}</div>`}
      </div>
      ${feat("wholesale") ? `<label class="check-line card" style="padding:12px 16px;border-radius:20px"><input type="checkbox" data-act="shop" ${S.isShop ? "checked" : ""}> ${t("shop_toggle")}</label>` : ""}
      ${feat("reviews") ? reviewsBlock(true) : ""}
      <footer><img src="${LOGO()}" alt="" style="width:46px;margin:0 auto 6px;border-radius:50%">${t("made_in")}</footer>
    </div>`;
  }
  function collectionCard(p, i, total) {
    const fav = S.favs.includes(p.id);
    const showWs = feat("wholesale") && C.num(p.wholesale_price) > 0;
    return `<div class="pcard ${i % 2 ? "alt" : ""} ${total === 1 ? "only" : ""} reveal" data-act="open" data-v="${esc(p.id)}">
      <h3 class="name">${esc(pName(p))}</h3>
      <div class="cat">${esc(pCat(p) || t("collection"))}</div>
      ${showWs && S.isShop ? `<span class="ws">${esc(t("wholesale_from", { price: money(p.wholesale_price), min: p.wholesale_min }))}</span>` : ""}
      ${floaties([["18%", "56%", 22, -1], ["58%", "8%", 16, -4]])}
      ${handStage(p)}
      <div class="bar"><span>${money(p.price)}</span>
        <button class="heart ${fav ? "on" : ""}" data-act="fav" data-v="${esc(p.id)}" aria-label="${t("favorites")}">${ICON.heart}</button></div>
    </div>`;
  }

  function viewProduct(id) {
    const p = prod(id); if (!p) return viewHome();
    const fav = S.favs.includes(p.id);
    const u = C.unitPrice(p, S.qty, S.isShop, settings());
    const showWs = feat("wholesale") && C.num(p.wholesale_price) > 0;
    return `<div class="view">
      <div class="topline">
        <button class="rbtn" data-act="back" aria-label="back">${ICON.back}</button>
        <div class="title">${esc(pCat(p) || "Riyo chips")}</div>
        <button class="rbtn ${fav ? "fav-on" : ""}" data-act="fav" data-v="${esc(p.id)}" aria-label="${t("favorites")}">${ICON.heart}</button>
      </div>
      <div class="detail-stage">${floaties([["10%", "14%", 26, -1], ["40%", "86%", 20, -3], ["72%", "10%", 18, -5]])}${handStage(p)}</div>
      <div class="detail-switch">${handSwitch("glass")}</div>
      <div class="card info-card">
        <div class="cat">${t("collection")}</div>
        <h1>${esc(pName(p))}</h1>
        ${pDesc(p) ? `<p class="desc">${esc(pDesc(p))}</p>` : ""}
        <div class="grid">
          <div><div class="lbl">${t("quantity")}</div>
            <div class="stepper"><button data-act="qty" data-v="-1">−</button><span id="pqty">${String(S.qty).padStart(2, "0")}</span><button data-act="qty" data-v="1">+</button></div></div>
          <div><div class="lbl" style="text-align:right">${t("price")}</div><div class="big-price" id="pprice">${money(u.price * S.qty)}</div></div>
        </div>
        ${showWs ? `<div class="ws-note">${esc(t("wholesale_from", { price: money(p.wholesale_price), min: p.wholesale_min }))}${S.isShop ? "" : " · " + esc(t("shop_toggle"))}</div>` : ""}
      </div>
      <div class="addbar"><button class="inner glass" data-act="add" data-v="${esc(p.id)}">${t("add_to_cart")}<span class="go">${ICON.bag}</span></button></div>
    </div>`;
  }

  function totalsFor() {
    const d = { products: products(), zones: S.cfg.zones, promos: S.promoObj ? [S.promoObj] : [], settings: settings() };
    return C.computeOrder(cartArr(), d, { zoneId: S.me.zone_id || "", promoCode: S.promoObj ? S.promoObj.code : "", isShop: S.isShop,
      redeemLoyalty: S.redeem, loyaltyFree: S.loyalty ? C.num(S.loyalty.free_packs) : 0 });
  }

  function viewCart() {
    const items = cartArr();
    if (!items.length) return `<div class="view"><div class="topline"><button class="rbtn" data-act="go" data-v="home">${ICON.back}</button><div class="title">${t("cart")}</div><span style="width:48px"></span></div>
      <div class="card empty"><div class="ico">🛒</div>${t("cart_empty")}<br><br><button class="btn btn-dark" data-act="go" data-v="home">${t("continue_shopping")}</button></div></div>`;
    const s = settings(), calc = totalsFor(), zones = S.cfg.zones || [];
    const payNum = { moncash: s.moncash_number, natcash: s.natcash_number }, payName = { moncash: s.moncash_name, natcash: s.natcash_name };
    let payHelp = "";
    if (S.pay === "cash") payHelp = t("pay_cash_note");
    else if (payNum[S.pay]) payHelp = t("pay_send_to", { total: "<b>" + money(calc.total) + "</b>", method: C.PAY_LABEL[S.pay], number: "<b>" + esc(payNum[S.pay]) + "</b>", name: payName[S.pay] ? " (" + esc(payName[S.pay]) + ")" : "" });
    else payHelp = t("pay_number_soon", { method: C.PAY_LABEL[S.pay] });
    const L = S.loyalty, needed = C.num(s.loyalty_stamps_needed, 10);
    return `<div class="view">
      <div class="topline"><button class="rbtn" data-act="go" data-v="home">${ICON.back}</button><div class="title">${t("cart")}</div><span style="width:48px"></span></div>
      ${banners()}
      <div class="card">
        ${calc.lines.map(l => { const p = prod(l.id); return `<div class="cart-line"><img src="${esc(p.image)}" alt="">
          <div><b>${esc(pName(p))}</b><span class="muted small">${money(l.unit)} / ${t("per_pack")}${l.wholesale ? " · " + t("shop_line") : ""}</span></div>
          <div class="stepper"><button data-act="cqty" data-v="${esc(l.id)}" data-d="-1">−</button><span>${l.qty}</span><button data-act="cqty" data-v="${esc(l.id)}" data-d="1">+</button></div></div>`; }).join("")}
        ${feat("wholesale") ? `<label class="check-line"><input type="checkbox" data-act="shop" ${S.isShop ? "checked" : ""}> ${t("shop_toggle")}</label>` : ""}
      </div>

      <div class="section"><h2>${t("your_info")}</h2><div class="card">
        <label class="field"><span>${t("full_name")} *</span><input type="text" id="f_name" autocomplete="name" value="${esc(S.me.name || "")}"></label>
        <label class="field"><span>${t("phone")} *</span><input type="tel" id="f_phone" inputmode="tel" autocomplete="tel" placeholder="3X XX XX XX" value="${esc(S.me.phone || "")}"></label>
        <label class="field"><span>${t("zone")} *</span><select id="f_zone"><option value="">${t("choose_zone")}</option>
          ${zones.map(z => `<option value="${esc(z.id)}" ${String(S.me.zone_id) === String(z.id) ? "selected" : ""}>${esc(z.name)} · ${money(z.fee)}</option>`).join("")}</select></label>
        <label class="field"><span>${t("address")} *</span><textarea id="f_address" autocomplete="street-address">${esc(S.me.address || "")}</textarea></label>
        <label class="field" style="margin:0"><span>${t("notes")}</span><input type="text" id="f_notes"></label>
        ${feat("accounts") && !S.account ? `<label class="check-line" style="margin-top:10px"><input type="checkbox" data-act="want-account" ${S.wantAccount ? "checked" : ""}> ${t("account_offer")}</label>
          ${S.wantAccount ? `<div class="muted small">${t("account_offer_note")}</div>` : ""}` : ""}
      </div></div>

      <div class="section"><h2>${t("payment")}</h2>
        <div class="pay-opts">${["moncash", "natcash", "cash"].map(m => `<label class="pay-opt ${S.pay === m ? "on" : ""}"><input type="radio" name="pay" value="${m}" data-act="pay" ${S.pay === m ? "checked" : ""}>
          <span class="pay-logo ${m}">${m === "cash" ? "HTG" : C.PAY_LABEL[m].toUpperCase()}</span>${t("pay_" + m)}<span class="tick"></span></label>`).join("")}</div>
        <div class="pay-help">${payHelp}</div>
        ${S.pay !== "cash" ? `<label class="field"><span>${t("pay_ref")}</span><input type="text" id="f_ref"></label>` : ""}
      </div>

      ${feat("promos") ? `<div class="section"><h2>${t("promo")}</h2><div class="row"><input type="text" id="f_promo" value="${esc(S.promo)}" style="text-transform:uppercase"><button class="btn btn-dark btn-sm" data-act="promo">${t("apply")}</button></div>
        ${S.promoMsg ? `<div class="${S.promoMsg.ok ? "ok" : "err"}">${esc(S.promoMsg.text)}</div>` : ""}</div>` : ""}
      ${feat("loyalty") && L && C.num(L.free_packs) >= 1 ? `<label class="check-line card" style="padding:12px 16px;border-radius:20px"><input type="checkbox" data-act="redeem" ${S.redeem ? "checked" : ""}> 🎁 ${t("loyalty_use", { n: C.num(L.free_packs) })}</label>` : ""}

      <div class="section card totals">
        <div><span>${t("subtotal")}</span><b>${money(calc.subtotal)}</b></div>
        <div><span>${t("delivery")}</span><b>${calc.zone ? money(calc.deliveryFee) : "—"}</b></div>
        ${calc.discount ? `<div class="ok"><span>${t("discount")}</span><b>−${money(calc.discount)}</b></div>` : ""}
        <div class="grand"><span>${t("total")}</span><span>${money(calc.total)}</span></div>
      </div>
      <div id="cerr" class="err">${S.err ? esc(S.err) : ""}</div>
      <div class="addbar"><button class="inner glass" data-act="order" ${C.bool(s.store_open) ? "" : "disabled"}>${t("place_order")} · ${money(calc.total)}<span class="go">${ICON.check}</span></button></div>
    </div>`;
  }

  function viewDone() {
    const o = S.lastOrder; if (!o) return viewHome();
    const s = settings();
    const wa = s.whatsapp_number ? C.waLink(s.whatsapp_number, C.whatsappText(o, "shop", I.lang)) : "";
    return `<div class="view"><div class="card done">
      <div class="check">${ICON.check}</div>
      <h2>${t("thanks_title")}</h2>
      <div class="muted small" style="margin-top:10px">${t("order_no")}</div>
      <div class="order-id">#${esc(o.id)}</div>
      <div class="totals" style="text-align:left;margin:12px 0 18px">
        ${o.items.map(l => `<div><span>${l.qty} × ${esc(l["name_" + I.lang] || l.name_ht)}</span><b>${money(l.total)}</b></div>`).join("")}
        <div><span>${t("delivery")}</span><b>${money(o.delivery_fee)}</b></div>
        ${C.num(o.discount) ? `<div class="ok"><span>${t("discount")}</span><b>−${money(o.discount)}</b></div>` : ""}
        <div class="grand"><span>${t("total")}</span><span>${money(o.total)}</span></div>
      </div>
      ${o.account_request ? `<div class="pay-help" style="text-align:left">🔑 ${t("account_requested")}</div>` : ""}
      <p class="muted small">${S.lastAuto ? t("wa_auto") : t("wa_manual")}</p>
      ${wa ? `<a class="btn btn-wa btn-block" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.wa} ${t("send_wa")}</a>` : ""}
      <button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="go" data-v="home">${t("back_home")}</button>
    </div></div>`;
  }

  function viewFavs() {
    const list = products().filter(p => S.favs.includes(p.id));
    return `<div class="view"><div class="topline"><span style="width:48px"></span><div class="title">${t("favorites")}</div><span style="width:48px"></span></div>
      ${list.length ? `<div class="collection" style="flex-direction:column;margin:0;padding:0">${list.map((p, i) => collectionCard(p, i, 1)).join("")}</div>`
        : `<div class="card empty"><div class="ico">🧡</div>${t("no_favs")}</div>`}</div>`;
  }

  function viewMe() {
    const s = settings(), needed = C.num(s.loyalty_stamps_needed, 10), L = S.loyalty;
    return `<div class="view"><div class="topline"><span style="width:48px"></span><div class="title">${t("profile")}</div><span style="width:48px"></span></div>
      <div class="card"><div class="row between"><b>${t("language")}</b>${langs(true)}</div></div>
      ${feat("accounts") ? accountBlock() : ""}
      ${S.account ? "" : `
      <div class="section"><div class="sec-head"><h2>${t("my_orders")}</h2></div><div class="card" id="myorders">
        ${S.orders.length ? S.orders.slice(0, 10).map(o => `<div class="review"><div class="row between"><b>#${esc(o.id)}</b><span class="pill ${esc(o.status)}">${t("status_" + o.status)}</span></div>
          <div class="row between small muted" style="margin-top:4px"><span>${new Date(o.created_at).toLocaleDateString()}</span><span>${money(o.total)} · <span class="pill ${o.paid ? "paid" : "unpaid"}">${o.paid ? t("paid") : t("unpaid")}</span></span></div></div>`).join("")
          : `<div class="muted small">${t("no_orders")}</div>`}
      </div></div>`}

      ${feat("loyalty") && !S.account ? `<div class="section"><div class="sec-head"><h2>${t("loyalty")}</h2></div><div class="card">
        <div class="muted small">${t("loyalty_sub", { needed })}</div>
        <div class="row" style="margin-top:10px"><input type="tel" id="l_phone" placeholder="${esc(t("phone"))}" value="${esc(S.me.phone || "")}"><button class="btn btn-dark btn-sm" data-act="loyalty">${t("check")}</button></div>
      </div>${L ? loyaltyCard(L) : ""}</div>` : ""}

      ${feat("reviews") ? reviewsBlock(false) : ""}

      <div class="card menu-list" style="margin-top:18px">
        <button data-act="install">${ICON.download} ${t("install")}</button>
        ${s.whatsapp_number ? `<a href="${esc(C.waLink(s.whatsapp_number, "Bonjou Riyo chips!"))}" target="_blank" rel="noopener">${ICON.wa} ${t("contact")}</a>` : ""}
      </div>
      <footer>${t("made_in")} · v${esc((window.RIYO_CONFIG || {}).VERSION || "")}</footer>
    </div>`;
  }

  function reviewsBlock(compact) {
    const list = (S.cfg.reviews || []);
    return `<div class="section"><div class="sec-head"><h2>${t("reviews")}</h2></div><div class="card">
      ${list.length ? list.slice(0, compact ? 3 : 20).map(r => `<div class="review"><div class="row between"><b>${esc(r.name)}</b><span class="stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span></div><div class="small" style="margin-top:4px">${esc(r.comment)}</div></div>`).join("")
        : `<div class="muted small">${t("no_reviews")}</div>`}
      ${compact ? `<button class="btn btn-ghost btn-block btn-sm" style="margin-top:12px" data-act="go" data-v="me">${t("write_review")}</button>` : `
      <div style="margin-top:14px"><b>${t("write_review")}</b>
        <div class="star-input" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-act="star" data-v="${n}" class="${n <= (S.stars || 5) ? "on" : ""}">★</button>`).join("")}</div>
        <label class="field"><span>${t("your_name")}</span><input type="text" id="r_name" value="${esc(S.me.name || "")}"></label>
        <label class="field"><span>${t("your_review")}</span><textarea id="r_text"></textarea></label>
        <button class="btn btn-green btn-block" data-act="review">${t("send")}</button></div>`}
    </div></div>`;
  }

  // ---------- Loyalty card ----------
  function loyaltyMsg(stamps, needed) {
    const left = needed - stamps;
    if (stamps === 0) return t("lc_start", { needed });
    if (left <= 2) return t("lc_almost", { left });
    if (stamps >= needed / 2) return t("lc_half", { left });
    return t("lc_going", { left });
  }
  function loyaltyCard(L, opts) {
    opts = opts || {};
    const needed = C.num(L.needed, 10), stamps = opts.full ? needed : Math.min(C.num(L.stamps), needed), free = C.num(L.free_packs);
    const logo = esc(LOGO()), pct = Math.round(stamps / needed * 100);
    return `<div class="lcard ${opts.full ? "is-full" : ""}"${opts.id ? ` id="${opts.id}"` : ""}>
      <div class="lc-head"><img src="${logo}" alt="" class="lc-logo"><div><b>${t("loyalty")}</b><span>${t("loyalty_sub", { needed })}</span></div></div>
      <div class="lc-grid">${Array.from({ length: needed }, (_, i) => i < stamps
        ? `<div class="lc-slot on" style="--d:${i * 90}ms"><img src="${logo}" alt=""></div>`
        : `<div class="lc-slot ${i === stamps ? "next" : ""}"><span>${i + 1}</span></div>`).join("")}</div>
      <div class="lc-bar"><i style="width:${pct}%"></i></div>
      <div class="lc-msg">${opts.full ? t("lc_full") : loyaltyMsg(stamps, needed)}</div>
      ${free > 0 && !opts.full ? `<div class="lc-free">🎁 ${t(free > 1 ? "lc_free_n" : "lc_free_1", { n: free })}</div>` : ""}
    </div>`;
  }
  // A full card is celebrated once: confetti, then the card empties out to a blank one.
  function checkLoyaltyCelebration(L) {
    if (!L || !feat("loyalty")) return;
    const key = "lc_seen_" + (S.me.phone || ""), done = C.num(L.free_packs) + C.num(L.rewards);
    const seen = store.get(key, null);
    store.set(key, done);
    if (seen === null || done <= seen) return;
    celebrateCard(L);
  }
  function celebrateCard(L) {
    sheet(`<div class="lc-celebrate">${loyaltyCard(L, { full: true, id: "lcFull" })}
      <h2 style="text-align:center;margin:16px 0 4px">${t("lc_bravo")}</h2>
      <p class="muted" style="text-align:center;margin:0 0 14px">${t("lc_reset")}</p>
      <button class="btn btn-green btn-block" data-act="close-sheet">${t("lc_ok")}</button></div>`);
    confetti();
    setTimeout(() => {
      const card = $("#lcFull"); if (!card) return;
      card.classList.add("resetting");
      setTimeout(() => { const c = $("#lcFull"); if (c) c.outerHTML = loyaltyCard(L, { id: "lcFull" }); }, 1100);
    }, 2600);
  }

  function accountBlock() {
    if (!S.account) {
      return `<div class="section"><div class="sec-head"><h2>${t("my_account")}</h2></div><div class="card">
        <div class="muted small" style="margin-bottom:12px">${t("no_account_yet")}</div>
        <button class="btn btn-dark btn-block" data-act="connect">${ICON.key} ${t("connect")}</button></div></div>`;
    }
    const A = S.account, L = A.loyalty || { stamps: 0, free_packs: 0, needed: 10 };
    return `<div class="section"><div class="sec-head"><h2>${t("my_account")}</h2><button class="btn btn-ghost btn-sm" data-act="logout">${t("disconnect")}</button></div>
      <div class="card"><h3 style="font-size:1.25rem">${esc(t("hello_name", { name: A.name || "" }))}</h3><div class="muted small">+${esc(A.phone)}</div>
      </div>${feat("loyalty") ? loyaltyCard(L) : ""}</div>
      <div class="section"><div class="sec-head"><h2>${t("my_orders")}</h2></div><div class="card">
        ${(A.orders || []).length ? A.orders.slice(0, 20).map(o => `<div class="review"><div class="row between"><b>#${esc(o.id)}</b><span class="pill ${esc(o.status)}">${t("status_" + o.status)}</span></div>
          <div class="small" style="margin-top:4px">${(o.items || []).map(l => `${l.qty} × ${esc(l["name_" + I.lang] || l.name_ht || l.id)}`).join(" · ")}</div>
          <div class="row between small muted" style="margin-top:4px"><span>${new Date(o.created_at).toLocaleDateString()}</span><span>${money(o.total)} · <span class="pill ${o.paid ? "paid" : "unpaid"}">${o.paid ? t("paid") : t("unpaid")}</span></span></div></div>`).join("")
          : `<div class="muted small">${t("no_orders")}</div>`}
      </div></div>`;
  }
  function loginSheet(err) {
    sheet(`<h2 style="margin-bottom:6px">${t("connect")}</h2><p class="muted small" style="margin-top:0">${t("pin_prompt")}</p>
      <label class="field"><span>${t("phone")}</span><input type="tel" id="l_ph" inputmode="tel" autocomplete="tel" value="${esc(S.me.phone || "")}"></label>
      <label class="field"><span>${t("pin_code")}</span><input type="password" id="l_pin" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      ${err ? `<div class="err">${esc(err)}</div>` : ""}
      <button class="btn btn-green btn-block" data-act="do-login">${ICON.key} ${t("connect")}</button>`);
    setTimeout(() => { const el = $(S.me.phone ? "#l_pin" : "#l_ph"); if (el) el.focus(); }, 300);
  }
  async function refreshAccount() {
    if (!S.token) return;
    try { S.account = await API.call("account", { token: S.token }); applyAccount(); }
    catch (e) { if (e.message === "not_logged_in") { S.token = ""; store.set("token", ""); S.account = null; } }
    if (["me", "cart"].includes(route().name)) render();
  }
  function applyAccount() {
    if (!S.account) return;
    S.me.name = S.me.name || S.account.name; S.me.phone = S.account.phone; store.set("me", S.me);
    S.loyalty = S.account.loyalty; checkLoyaltyCelebration(S.loyalty);
  }

  function tabbar(active) {
    const n = cartCount();
    return `<div class="tabbar"><div class="inner glass">
      <button data-act="go" data-v="home" class="${active === "home" ? "on" : ""}" aria-label="home">${ICON.home}</button>
      <button data-act="go" data-v="cart" class="${active === "cart" ? "on" : ""}" aria-label="${t("cart")}" id="tab-cart">${ICON.cart}${n ? `<span class="badge">${n}</span>` : ""}</button>
      <button data-act="go" data-v="favs" class="${active === "favs" ? "on" : ""}" aria-label="${t("favorites")}">${ICON.heart}</button>
      <button data-act="go" data-v="me" class="${active === "me" ? "on" : ""}" aria-label="${t("profile")}">${ICON.user}</button>
    </div></div>`;
  }

  // ---------- render / router ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [name, arg] = h.split("/");
    return { name: name || "home", arg: arg ? decodeURIComponent(arg) : "" };
  }
  function render() {
    if (!S.cfg) return;
    const r = route(), app = $("#app");
    let html = "";
    if (r.name === "product") html = viewProduct(r.arg);
    else if (r.name === "cart") html = viewCart() + (cartArr().length ? "" : tabbar("cart"));
    else if (r.name === "done") html = viewDone();
    else if (r.name === "favs") html = viewFavs() + tabbar("favs");
    else if (r.name === "me") html = viewMe() + tabbar("me");
    else html = viewHome() + tabbar("home");
    app.innerHTML = html;
    I.apply();
    observeReveal();
    if (!store.get("welcomed", false) && r.name === "home") showWelcome();
  }
  function go(name, arg) { const h = "#/" + name + (arg ? "/" + encodeURIComponent(arg) : ""); if (location.hash === h) render(); else location.hash = h; window.scrollTo(0, 0); }

  function showWelcome() {
    if ($("#welcome")) return;
    document.body.insertAdjacentHTML("beforeend", viewWelcome());
  }
  function observeReveal() {
    const els = $$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
    els.forEach(e => io.observe(e));
  }

  // ---------- actions ----------
  function flyToCart(fromEl, img) {
    const target = $("#tab-cart") || $(".addbar .go");
    if (!fromEl || !target) return;
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const f = document.createElement("div"); f.className = "fly"; f.style.backgroundImage = `url("${img}")`;
    f.style.left = (a.left + a.width / 2 - 25) + "px"; f.style.top = (a.top + a.height / 2 - 25) + "px";
    document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${b.left - a.left - a.width / 2 + b.width / 2}px, ${b.top - a.top - a.height / 2 + b.height / 2}px) scale(.3)`; f.style.opacity = ".2"; });
    setTimeout(() => f.remove(), 800);
  }
  function confetti() {
    const colors = ["#2E9B3A", "#F5A01A", "#FFD27A", "#1E6B28", "#fff"];
    for (let i = 0; i < 60; i++) {
      const c = document.createElement("i"); c.className = "confetti";
      c.style.left = Math.random() * 100 + "vw"; c.style.background = colors[i % colors.length];
      c.style.animationDuration = (1.8 + Math.random() * 1.8) + "s"; c.style.animationDelay = (Math.random() * .4) + "s";
      document.body.appendChild(c); setTimeout(() => c.remove(), 4200);
    }
  }
  function sheet(html) {
    closeSheet();
    document.body.insertAdjacentHTML("beforeend", `<div class="scrim" data-act="close-sheet"></div><div class="sheet" id="sheet"><div class="grab"></div>${html}</div>`);
    I.apply();
  }
  function closeSheet() { $$(".scrim, #sheet").forEach(e => e.remove()); }
  function readForm() {
    const v = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; };
    S.me = Object.assign(S.me, { name: v("f_name") || S.me.name, phone: v("f_phone") || S.me.phone, zone_id: v("f_zone"), address: v("f_address") || S.me.address });
    store.set("me", S.me);
  }

  async function placeOrder(btn) {
    readForm(); S.err = null;
    const v = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; };
    if (!S.me.name || !S.me.phone || !S.me.address || !S.me.zone_id) { S.err = !S.me.zone_id && S.me.name && S.me.phone && S.me.address ? t("zone_required") : t("required"); $("#cerr").textContent = S.err; return; }
    if (!C.validPhone(S.me.phone)) { S.err = t("invalid_phone"); $("#cerr").textContent = S.err; return; }
    btn.disabled = true; btn.firstChild.textContent = t("placing") + " ";
    try {
      const res = await API.call("createOrder", { order: {
        customer_name: S.me.name, phone: S.me.phone, zone_id: S.me.zone_id, address: S.me.address, notes: v("f_notes"),
        cart: cartArr(), payment_method: S.pay, payment_ref: v("f_ref"), promo_code: S.promoObj ? S.promoObj.code : "",
        is_shop: S.isShop, redeem_loyalty: S.redeem, lang: I.lang, account_request: S.wantAccount && !S.account } });
      const o = res.order;
      S.lastOrder = o; S.lastAuto = !!res.automation;
      S.orders.unshift({ id: o.id, created_at: o.created_at, total: o.total, status: o.status, paid: o.paid }); store.set("orders", S.orders.slice(0, 30));
      S.cart = {}; saveCart(); S.promo = ""; S.promoObj = null; S.promoMsg = null; S.redeem = false; S.wantAccount = false;
      if (S.account) refreshAccount();
      go("done", o.id); confetti();
    } catch (e) {
      S.err = errText(e); btn.disabled = false; render();
    }
  }

  async function refreshOrders() {
    if (!S.orders.length) return;
    try {
      const st = await API.call("orderStatus", { ids: S.orders.map(o => o.id), phone: S.me.phone });
      st.forEach(x => { const o = S.orders.find(o => o.id === x.id); if (o) { o.status = x.status; o.paid = x.paid; } });
      store.set("orders", S.orders);
      if (route().name === "me") render();
    } catch (e) { /* offline: keep last known */ }
  }
  async function loadLoyalty(phone) {
    if (!feat("loyalty") || !C.validPhone(phone)) return;
    try { S.loyalty = await API.call("loyalty", { phone }); checkLoyaltyCelebration(S.loyalty); } catch (e) { S.loyalty = null; }
  }

  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-act]"); if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    if (["connect", "do-login", "logout", "fav", "add", "start", "hand", "lang", "menu", "news", "search", "cat", "qty", "cqty", "promo", "order", "loyalty", "review", "star", "install", "go", "back", "open", "close-sheet"].includes(act)) ev.preventDefault();
    if (act === "fav") {
      ev.stopPropagation();
      S.favs = S.favs.includes(v) ? S.favs.filter(x => x !== v) : S.favs.concat(v); store.set("favs", S.favs);
      const on = S.favs.includes(v); el.classList.toggle("on", on); el.classList.toggle("fav-on", on); el.classList.add("bump"); setTimeout(() => el.classList.remove("bump"), 500);
      if (route().name === "favs") render();
      return;
    }
    if (act === "open") { S.qty = 1; return go("product", v); }
    if (act === "go") { closeSheet(); return go(v); }
    if (act === "back") return history.length > 1 ? history.back() : go("home");
    if (act === "hand") return setHand(v);
    if (act === "lang") { I.setLang(v); closeSheet(); const w = $("#welcome"); if (w) { w.remove(); render(); showWelcome(); } else render(); return; }
    if (act === "start") { store.set("welcomed", true); const w = $("#welcome"); w.classList.add("leave"); setTimeout(() => w.remove(), 550); return; }
    if (act === "cat") { S.cat = v; return render(); }
    if (act === "search") { S.searchOpen = !S.searchOpen; render(); if (S.searchOpen) $("#q").focus(); return; }
    if (act === "news") { const s = settings(); return sheet(`<h2 style="margin-bottom:10px">${t("news")}</h2><p>${esc(s["announcement_" + I.lang] || s.announcement_ht || t("no_ann"))}</p>`); }
    if (act === "menu") {
      return sheet(`<div class="row between" style="margin-bottom:10px"><img src="${LOGO()}" alt="" style="width:52px;border-radius:50%">${langs(true)}</div>
        <div class="menu-list">
          <button data-act="go" data-v="cart">${ICON.cart} ${t("cart")}</button>
          ${feat("accounts") ? `<button data-act="go" data-v="me">${ICON.key} ${t("my_account")}</button>` : ""}
          <button data-act="go" data-v="me">${ICON.box} ${t("my_orders")}</button>
          ${feat("loyalty") ? `<button data-act="go" data-v="me">${ICON.gift} ${t("loyalty")}</button>` : ""}
          ${feat("reviews") ? `<button data-act="go" data-v="me">${ICON.star} ${t("reviews")}</button>` : ""}
          <button data-act="install">${ICON.download} ${t("install")}</button>
        </div>`);
    }
    if (act === "close-sheet") return closeSheet();
    if (act === "qty") {
      S.qty = Math.max(1, Math.min(999, S.qty + Number(v)));
      const p = prod(route().arg); const u = C.unitPrice(p, S.qty, S.isShop, settings());
      $("#pqty").textContent = String(S.qty).padStart(2, "0"); $("#pprice").textContent = money(u.price * S.qty);
      $("#pprice").classList.add("bump"); setTimeout(() => $("#pprice") && $("#pprice").classList.remove("bump"), 500);
      return;
    }
    if (act === "add") {
      const p = prod(v); S.cart[v] = (S.cart[v] || 0) + S.qty; saveCart();
      flyToCart($(".detail-stage") || el, p.image);
      toast("✓ " + t("added"));
      setTimeout(() => go("cart"), 650);
      return;
    }
    if (act === "cqty") {
      readForm();
      S.cart[v] = Math.max(0, (S.cart[v] || 0) + Number(el.dataset.d)); if (!S.cart[v]) delete S.cart[v]; saveCart();
      return render();
    }
    if (act === "promo") {
      readForm();
      const code = ($("#f_promo").value || "").trim().toUpperCase(); S.promo = code;
      if (!code) { S.promoObj = null; S.promoMsg = null; return render(); }
      try {
        const sub = totalsFor().subtotal;
        const r = await API.call("checkPromo", { code, subtotal: sub });
        if (r.valid) { S.promoObj = { code: r.code, type: r.type, value: r.value, active: true }; S.promoMsg = { ok: true, text: t("promo_ok") }; }
        else { S.promoObj = null; S.promoMsg = { ok: false, text: t(r.error) }; }
      } catch (e) { S.promoMsg = { ok: false, text: errText(e) }; }
      return render();
    }
    if (act === "order") return placeOrder(el);
    if (act === "connect") return loginSheet();
    if (act === "do-login") {
      const phone = $("#l_ph").value.trim(), pin = $("#l_pin").value.trim();
      if (!C.validPhone(phone) || !/^\d{4,8}$/.test(pin)) return loginSheet(t("bad_login"));
      el.disabled = true;
      try {
        const r = await API.call("login", { phone, pin });
        S.token = r.token; store.set("token", r.token); delete r.token; S.account = r; applyAccount();
        closeSheet(); toast(t("hello_name", { name: r.name || "" })); return render();
      } catch (e) { return loginSheet(e.message === "locked" ? t("locked") : e.message === "bad_login" ? t("bad_login") : errText(e)); }
    }
    if (act === "logout") { API.call("logout", { token: S.token }).catch(() => {}); S.token = ""; store.set("token", ""); S.account = null; return render(); }
    if (act === "loyalty") { const ph = $("#l_phone").value.trim(); if (!C.validPhone(ph)) return toast(t("invalid_phone")); S.me.phone = ph; store.set("me", S.me); await loadLoyalty(ph); return render(); }
    if (act === "star") { S.stars = Number(v); $$("#stars button").forEach(b => b.classList.toggle("on", Number(b.dataset.v) <= S.stars)); return; }
    if (act === "review") {
      const name = $("#r_name").value.trim(), comment = $("#r_text").value.trim();
      if (!name || !comment) return toast(t("required"));
      el.disabled = true;
      try { await API.call("addReview", { review: { name, comment, rating: S.stars || 5 } }); $("#r_text").value = ""; toast(t("review_thanks")); }
      catch (e) { toast(errText(e)); }
      el.disabled = false; return;
    }
    if (act === "install") {
      closeSheet();
      if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; return; }
      return sheet(`<h2 style="margin-bottom:10px">${t("install")}</h2><p>${t("install_ios")}</p>`);
    }
  });

  document.addEventListener("change", async (ev) => {
    const el = ev.target;
    if (el.dataset.act === "shop") { readForm(); S.isShop = el.checked; store.set("is_shop", S.isShop); return render(); }
    if (el.dataset.act === "pay") { readForm(); S.pay = el.value; return render(); }
    if (el.dataset.act === "redeem") { readForm(); S.redeem = el.checked; return render(); }
    if (el.dataset.act === "want-account") { readForm(); S.wantAccount = el.checked; return render(); }
    if (el.id === "f_zone") { readForm(); return render(); }
    if (el.id === "f_phone") { readForm(); if (feat("loyalty") && C.validPhone(S.me.phone)) { await loadLoyalty(S.me.phone); render(); } }
  });
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "q") {
      S.query = ev.target.value;
      clearTimeout(S._qt); S._qt = setTimeout(() => { const pos = ev.target.selectionStart; render(); const q = $("#q"); q.focus(); q.setSelectionRange(pos, pos); }, 250);
    }
  });

  document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.id === "l_pin") { const b = $("[data-act=do-login]"); if (b) b.click(); } });
  window.addEventListener("hashchange", () => { closeSheet(); render(); if (route().name === "me") { if (S.account) refreshAccount(); else refreshOrders(); } });
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); S.installEvt = e; });

  async function boot() {
    try {
      S.cfg = await API.config();
      store.set("cfg_cache", S.cfg);
    } catch (e) {
      S.cfg = store.get("cfg_cache", null);
      if (!S.cfg) { $("#app").innerHTML = `<div class="loader">${t("offline")}<br><br><button class="btn btn-dark" onclick="location.reload()">↻</button></div>`; return; }
    }
    if (S.token) refreshAccount();
    else if (S.me.phone) loadLoyalty(S.me.phone).then(() => { if (route().name === "cart" || route().name === "me") render(); });
    render();
    if (route().name === "me") refreshOrders();
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  boot();
})();
