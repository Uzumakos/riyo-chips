// API client. Talks to the Google Apps Script web app when RIYO_CONFIG.API_URL is set,
// otherwise runs a DEMO backend stored in this browser's localStorage.
(function () {
  const C = window.RiyoCore;
  const API_URL = (window.RIYO_CONFIG || {}).API_URL || "";
  const DEMO = !API_URL;

  async function remote(action, payload) {
    const res = await fetch(API_URL, {
      method: "POST",
      // text/plain avoids a CORS preflight, which Apps Script cannot answer
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action }, payload || {}))
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "server_error");
    return data.data;
  }

  // ---------------- DEMO backend ----------------
  const KEY = "riyo_demo_db_v5";
  const DEMO_PIN = "1234";
  function seed() {
    return {
      settings: {
        shop_name: "Riyo chips",
        whatsapp_number: "",
        moncash_number: "", moncash_name: "",
        natcash_number: "", natcash_name: "",
        store_open: true,
        announcement_ht: "", announcement_fr: "", announcement_en: "",
        feature_loyalty: true, feature_promos: true, feature_reviews: true, feature_wholesale: true, feature_accounts: true,
        loyalty_stamps_needed: 10,
        min_order_qty: 1,
        logo_mode: "auto", holiday_start: "12-01", holiday_end: "01-06"
      },
      products: [{
        id: "bannann-natirel", active: true, sort: 1,
        name_ht: "Chips bannann natirèl", name_fr: "Chips de banane naturelles", name_en: "Natural plantain chips",
        desc_ht: "Bannann fre, koupe fen, fri byen kwit. Fèt Ayiti.",
        desc_fr: "Banane plantain fraîche, tranchée fine et bien croustillante. Fait en Haïti.",
        desc_en: "Fresh plantain, thinly sliced and perfectly crunchy. Made in Haiti.",
        price: 125, wholesale_price: 110, wholesale_min: 12,
        image: "assets/product-2-sq.jpg", pack_image: "assets/pack.png",
        hand_man_image: "assets/hand-man.webp", hand_woman_image: "assets/hand-woman.webp",
        category_ht: "Chips bannann", category_fr: "Chips de banane", category_en: "Plantain chips"
      }],
      zones: [
        { id: "petionville", name: "Pétion-Ville", fee: 150, active: true },
        { id: "delmas", name: "Delmas", fee: 200, active: true },
        { id: "portauprince", name: "Port-au-Prince", fee: 250, active: true },
        { id: "tabarre", name: "Tabarre", fee: 250, active: true }
      ],
      promos: [{ code: "BYENVINI", type: "percent", value: 10, min_subtotal: 250, expires: "", max_uses: 0, uses: 0, active: true }],
      reviews: [], loyalty: [], customers: [{ phone: "50900000002", name: "Kliyan egzanp 2", status: "requested", requested_at: new Date().toISOString() }], orders: demoOrders(), seq: 1002
    };
  }
  // two clearly fake sample orders so the admin can be tried in demo mode
  function demoOrders() {
    const line = (q) => ({ id: "bannann-natirel", name_ht: "Chips bannann natirèl", name_fr: "Chips de banane naturelles", name_en: "Natural plantain chips", qty: q, unit: 125, wholesale: false, retail: 125, total: 125 * q });
    const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    return [
      { id: "R1001", created_at: ago(3), status: "confirmed", paid: true, customer_name: "Kliyan egzanp 1", phone: "50900000001", zone_id: "delmas", zone_name: "Delmas", address: "Adrès egzanp", items: [line(2)], subtotal: 250, delivery_fee: 200, discount: 0, total: 450, promo_code: "", loyalty_redeemed: false, is_shop: false, payment_method: "moncash", payment_ref: "EGZANP-123", notes: "", lang: "ht" },
      { id: "R1002", created_at: ago(1), status: "new", paid: false, customer_name: "Kliyan egzanp 2", phone: "50900000002", zone_id: "petionville", zone_name: "Pétion-Ville", address: "Adrès egzanp", items: [line(4)], subtotal: 500, delivery_fee: 150, discount: 50, total: 600, promo_code: "BYENVINI", loyalty_redeemed: false, is_shop: false, payment_method: "cash", payment_ref: "", notes: "Egzanp nòt", lang: "fr", account_request: true }
    ];
  }
  function db() { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const dhash = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "d" + h.toString(16); };
  const custOf = (d, phone) => (d.customers || (d.customers = [])).find(c => c.phone === phone);
  function requestAccount(d, phone, name) {
    const c = custOf(d, phone);
    if (c && (c.status === "active" || c.status === "requested")) return;
    if (c) Object.assign(c, { status: "requested", name, requested_at: new Date().toISOString() });
    else d.customers.push({ phone, name, status: "requested", requested_at: new Date().toISOString(), fails: 0 });
  }
  function sessionOf(d, token) {
    const c = (d.customers || []).find(x => token && x.token_hash === dhash("token|" + token));
    if (!c || c.status !== "active" || new Date(c.token_expires) < new Date()) throw new Error("not_logged_in");
    return c;
  }
  function accountData(d, c) {
    const l = (d.loyalty || []).find(r => r.phone === c.phone);
    return { name: c.name, phone: c.phone,
      orders: d.orders.filter(o => o.phone === c.phone).slice(-50).reverse().map(o => ({ id: o.id, created_at: o.created_at, status: o.status, paid: o.paid, total: o.total, items: o.items, zone_name: o.zone_name })),
      loyalty: cardOf(d, l) };
  }
  const today = () => new Date().toISOString().slice(0, 10);

  function publicConfig(d) {
    const s = d.settings;
    return {
      settings: s,
      products: d.products.filter(p => C.bool(p.active)).sort((a, b) => C.num(a.sort) - C.num(b.sort)),
      zones: d.zones.filter(z => C.bool(z.active)),
      reviews: C.bool(s.feature_reviews) ? d.reviews.filter(r => C.bool(r.approved)).slice(-30).reverse() : []
    };
  }
  const cardOf = (d, l) => ({ stamps: l ? C.num(l.stamps) : 0, free_packs: l ? C.num(l.free_packs) : 0, needed: C.num(d.settings.loyalty_stamps_needed, 10), rewards: l ? C.num(l.rewards) : 0, total_packs: l ? C.num(l.total_packs) : 0 });
  function loyaltyFor(d, phone) {
    const p = C.normalizePhone(phone);
    return d.loyalty.find(l => l.phone === p) || { phone: p, stamps: 0, total_packs: 0, rewards: 0 };
  }
  function creditLoyalty(d, order) {
    if (!C.bool(d.settings.feature_loyalty) || order.loyalty_done) return;
    let l = d.loyalty.find(x => x.phone === order.phone);
    if (!l) { l = { phone: order.phone, name: order.customer_name, stamps: 0, free_packs: 0, total_packs: 0, rewards: 0 }; d.loyalty.push(l); }
    const packs = (order.items || []).reduce((a, i) => a + C.num(i.qty), 0);
    Object.assign(l, C.addStamps(l, packs, C.num(d.settings.loyalty_stamps_needed, 10), false), { name: order.customer_name, updated: new Date().toISOString() });
    delete l.completed; order.loyalty_done = true;
  }


  const demoActions = {
    config(d) { return publicConfig(d); },
    checkPromo(d, p) {
      const promo = C.findPromo(p.code, d.promos);
      const problem = C.promoProblem(promo, C.num(p.subtotal));
      if (problem) return { valid: false, error: problem };
      return { valid: true, code: promo.code.toUpperCase(), type: promo.type, value: promo.value };
    },
    loyalty(d, p) { return cardOf(d, loyaltyFor(d, p.phone)); },
    createOrder(d, p) {
      if (!C.bool(d.settings.store_open)) throw new Error("store_closed");
      const o = p.order || {};
      if (!o.customer_name || !C.validPhone(o.phone) || !o.address) throw new Error("missing_fields");
      if (!["moncash", "natcash", "cash"].includes(o.payment_method)) throw new Error("payment_required");
      const l = loyaltyFor(d, o.phone);
      const calc = C.computeOrder(o.cart, d, { zoneId: o.zone_id, promoCode: o.promo_code, isShop: !!o.is_shop,
        redeemLoyalty: !!o.redeem_loyalty, loyaltyFree: C.num(l.free_packs) });
      if (calc.errors.length) throw new Error(calc.errors[0]);
      const order = {
        id: "R" + (++d.seq), created_at: new Date().toISOString(), status: "new", paid: false,
        customer_name: String(o.customer_name).slice(0, 80), phone: C.normalizePhone(o.phone),
        zone_id: calc.zone.id, zone_name: calc.zone.name, address: String(o.address).slice(0, 300),
        items: calc.lines, subtotal: calc.subtotal, delivery_fee: calc.deliveryFee, discount: calc.discount, total: calc.total,
        promo_code: calc.promo || "", loyalty_redeemed: calc.loyaltyRedeemed, is_shop: !!o.is_shop,
        payment_method: o.payment_method, payment_ref: String(o.payment_ref || "").slice(0, 60),
        notes: String(o.notes || "").slice(0, 300), lang: o.lang || "ht",
        account_request: !!o.account_request && C.bool(d.settings.feature_accounts)
      };
      if (order.account_request) requestAccount(d, order.phone, order.customer_name);
      if (calc.promo) { const pr = C.findPromo(calc.promo, d.promos); pr.uses = C.num(pr.uses) + 1; }
      if (calc.loyaltyRedeemed) { const lr = d.loyalty.find(x => x.phone === order.phone); if (lr) { lr.free_packs = Math.max(0, C.num(lr.free_packs) - 1); lr.rewards = C.num(lr.rewards) + 1; } }
      d.orders.push(order);
      return { order, automation: false };
    },
    orderStatus(d, p) {
      const ids = (p.ids || []).map(String);
      return d.orders.filter(o => ids.includes(o.id)).map(o => ({ id: o.id, status: o.status, paid: o.paid }));
    },
    addReview(d, p) {
      if (!C.bool(d.settings.feature_reviews)) throw new Error("disabled");
      const r = p.review || {};
      const rating = Math.min(5, Math.max(1, Math.round(C.num(r.rating, 5))));
      if (!r.name || !r.comment) throw new Error("missing_fields");
      d.reviews.push({ id: "V" + Date.now(), created_at: new Date().toISOString(), name: String(r.name).slice(0, 60),
        rating, comment: String(r.comment).slice(0, 500), approved: false });
      return { pending: true };
    },
    login(d, p) {
      const phone = C.normalizePhone(p.phone), c = custOf(d, phone);
      if (!c || c.status !== "active" || !c.pin_hash) throw new Error("bad_login");
      if (c.locked_until && new Date(c.locked_until) > new Date()) throw new Error("locked");
      if (dhash("pin|" + phone + "|" + String(p.pin || "").trim()) !== c.pin_hash) {
        c.fails = C.num(c.fails) + 1; if (c.fails >= 5) { c.fails = 0; c.locked_until = new Date(Date.now() + 15 * 60e3).toISOString(); }
        throw new Error("bad_login");
      }
      const token = Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
      Object.assign(c, { token_hash: dhash("token|" + token), token_expires: new Date(Date.now() + 90 * 864e5).toISOString(), last_login: new Date().toISOString(), fails: 0, locked_until: "" });
      return Object.assign({ token }, accountData(d, c));
    },
    account(d, p) { return accountData(d, sessionOf(d, p.token)); },
    logout(d, p) { try { const c = sessionOf(d, p.token); c.token_hash = ""; c.token_expires = ""; } catch (e) {} return true; },
    admin(d, p) {
      if (String(p.pin) !== DEMO_PIN) throw new Error("bad_pin");
      return adminOps[p.op] ? adminOps[p.op](d, p.data || {}) : (() => { throw new Error("unknown_op"); })();
    }
  };

  const upsert = (list, item, key) => {
    const i = list.findIndex(x => String(x[key]) === String(item[key]));
    if (i >= 0) list[i] = Object.assign(list[i], item); else list.push(item);
    return item;
  };
  const adminOps = {
    login() { return { ok: true }; },
    all(d) { return { settings: d.settings, products: d.products, zones: d.zones, promos: d.promos,
      reviews: d.reviews.slice().reverse(), loyalty: d.loyalty, orders: d.orders.slice().reverse(), customers: adminOps.customers(d) }; },
    customers(d) { return (d.customers || []).map(c => ({ phone: c.phone, name: c.name, status: c.status, requested_at: c.requested_at, activated_at: c.activated_at, last_login: c.last_login, has_pin: !!c.pin_hash })).reverse(); },
    issuePin(d, x) {
      const phone = C.normalizePhone(x.phone); if (!C.validPhone(phone)) throw new Error("invalid_phone");
      const pin = String(Math.floor(100000 + Math.random() * 900000));
      let c = custOf(d, phone); if (!c) { c = { phone, requested_at: new Date().toISOString() }; d.customers.push(c); }
      Object.assign(c, { status: "active", pin_hash: dhash("pin|" + phone + "|" + pin), token_hash: "", token_expires: "", activated_at: new Date().toISOString(), fails: 0, locked_until: "" });
      if (x.name) c.name = String(x.name).slice(0, 80);
      return { phone, pin, name: c.name || "" };
    },
    setCustomer(d, x) {
      const c = custOf(d, C.normalizePhone(x.phone)); if (!c) throw new Error("not_found");
      if (["active", "disabled", "requested"].includes(x.status)) c.status = x.status;
      if (x.status === "disabled") { c.token_hash = ""; c.token_expires = ""; }
      return true;
    },
    updateOrder(d, x) {
      const o = d.orders.find(o => o.id === x.id); if (!o) throw new Error("not_found");
      if (x.status && C.ORDER_STATUSES.includes(x.status)) o.status = x.status;
      if (x.paid !== undefined) o.paid = !!x.paid;
      if (x.delivery_fee !== undefined) { o.delivery_fee = C.num(x.delivery_fee); o.total = o.subtotal + o.delivery_fee - o.discount; }
      if (o.status === "delivered") creditLoyalty(d, o);
      if (o.status === "canceled" && !o.loyalty_done) {
        if (o.loyalty_redeemed) { const lr = d.loyalty.find(v => v.phone === o.phone); if (lr) { lr.free_packs = C.num(lr.free_packs) + 1; lr.rewards = Math.max(0, C.num(lr.rewards) - 1); } }
        o.loyalty_done = true;
      }
      return o;
    },
    saveProduct(d, x) { if (!x.id) x.id = "p" + Date.now(); return upsert(d.products, x, "id"); },
    deleteProduct(d, x) { d.products = d.products.filter(p => p.id !== x.id); return true; },
    saveZone(d, x) { if (!x.id) x.id = "z" + Date.now(); return upsert(d.zones, x, "id"); },
    deleteZone(d, x) { d.zones = d.zones.filter(z => z.id !== x.id); return true; },
    savePromo(d, x) { x.code = String(x.code || "").trim().toUpperCase(); if (!x.code) throw new Error("missing_fields"); return upsert(d.promos, x, "code"); },
    deletePromo(d, x) { d.promos = d.promos.filter(p => p.code !== x.code); return true; },
    setReview(d, x) { const r = d.reviews.find(r => r.id === x.id); if (r) r.approved = !!x.approved; return r; },
    deleteReview(d, x) { d.reviews = d.reviews.filter(r => r.id !== x.id); return true; },
    adjustLoyalty(d, x) {
      const phone = C.normalizePhone(x.phone); let l = d.loyalty.find(l => l.phone === phone);
      if (!l) { l = { phone, name: x.name || "", stamps: 0, total_packs: 0, rewards: 0 }; d.loyalty.push(l); }
      l.stamps = Math.max(0, C.num(x.stamps)); if (x.free_packs !== undefined) l.free_packs = Math.max(0, C.num(x.free_packs)); return l;
    },
    saveSettings(d, x) { Object.assign(d.settings, x); return d.settings; },
    resetDemo() { const s = seed(); Object.keys(d).forEach(k => delete d[k]); Object.assign(d, s); return true; }
  };

  async function demo(action, payload) {
    await new Promise(r => setTimeout(r, 150));
    const d = db();
    if (!demoActions[action]) throw new Error("unknown_action");
    const result = demoActions[action](d, clone(payload || {}));
    save(d);
    return clone(result);
  }

  window.RiyoAPI = {
    demo: DEMO,
    demoPin: DEMO ? DEMO_PIN : null,
    call: (action, payload) => DEMO ? demo(action, payload) : remote(action, payload),
    config: () => DEMO ? demo("config") : fetch(API_URL + "?action=config").then(r => r.json()).then(j => { if (!j.ok) throw new Error(j.error); return j.data; })
  };
})();
