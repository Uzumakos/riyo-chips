/**
 * Riyo chips — Google Apps Script backend (Google Sheet as the database).
 *
 * Files in this Apps Script project:
 *   Code.gs  (this file)
 *   Core.gs  (a copy of js/core.js — same pricing/promo/loyalty rules as the app)
 *
 * First time: run setup() once from the editor, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Paste the /exec URL into config.js (API_URL).
 * See SETUP.md for the full guide.
 *
 * Script properties (Project Settings > Script properties):
 *   ADMIN_PIN            required. PIN for admin.html (set by setup() to a random value if missing)
 *   WEBHOOK_URL          optional. Every new order is POSTed here as JSON (e.g. an n8n workflow that sends WhatsApp)
 *   WA_TOKEN             optional. WhatsApp Cloud API permanent token
 *   WA_PHONE_ID          optional. WhatsApp Cloud API phone number ID
 *   WA_TEMPLATE_CLIENT   optional. Approved template name for the customer confirmation (params: name, order id, total)
 *   WA_TEMPLATE_OWNER    optional. Approved template name for the owner alert (params: order id, customer, total)
 *   WA_TEMPLATE_LANG     optional. Template language code, default "fr"
 */

const SHEETS = {
  Settings: ["key", "value"],
  Products: ["id", "active", "sort", "name_ht", "name_fr", "name_en", "desc_ht", "desc_fr", "desc_en",
    "category_ht", "category_fr", "category_en", "price", "wholesale_price", "wholesale_min", "image", "pack_image",
    "hand_man_image", "hand_woman_image"],
  Zones: ["id", "name", "fee", "active"],
  Orders: ["id", "created_at", "status", "paid", "customer_name", "phone", "zone_id", "zone_name", "address", "items",
    "subtotal", "delivery_fee", "discount", "total", "promo_code", "loyalty_redeemed", "is_shop", "payment_method",
    "payment_ref", "notes", "lang", "loyalty_done", "automation", "account_request"],
  Promos: ["code", "type", "value", "min_subtotal", "expires", "max_uses", "uses", "active"],
  Reviews: ["id", "created_at", "name", "rating", "comment", "approved"],
  Loyalty: ["phone", "name", "stamps", "free_packs", "total_packs", "rewards", "updated"],
  Customers: ["phone", "name", "status", "pin_hash", "token_hash", "token_expires", "requested_at", "activated_at",
    "last_login", "fails", "locked_until"]
};

const DEFAULT_SETTINGS = {
  shop_name: "Riyo chips", whatsapp_number: "", moncash_number: "", moncash_name: "", natcash_number: "", natcash_name: "",
  store_open: true, announcement_ht: "", announcement_fr: "", announcement_en: "",
  feature_loyalty: true, feature_promos: true, feature_reviews: true, feature_wholesale: true, feature_accounts: true,
  loyalty_stamps_needed: 10, order_seq: 1000,
  logo_mode: "auto", holiday_start: "12-01", holiday_end: "01-06"
};
const PUBLIC_SETTINGS = ["shop_name", "whatsapp_number", "moncash_number", "moncash_name", "natcash_number", "natcash_name",
  "store_open", "announcement_ht", "announcement_fr", "announcement_en", "feature_loyalty", "feature_promos",
  "feature_reviews", "feature_wholesale", "feature_accounts", "loyalty_stamps_needed", "logo_mode", "holiday_start", "holiday_end"];

// ---------------- setup ----------------
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight("bold").setBackground("#2E9B3A").setFontColor("#ffffff");
      sh.setFrozenRows(1);
    }
  });
  // keep these columns as plain text so Sheets doesn't turn them into dates/numbers
  [["Orders", ["created_at", "phone", "id"]], ["Reviews", ["created_at", "id"]], ["Loyalty", ["phone", "updated"]], ["Promos", ["code"]], ["Settings", ["value"]],
   ["Customers", ["phone", "pin_hash", "token_hash", "token_expires", "requested_at", "activated_at", "last_login", "locked_until"]]]
    .forEach(([name, cols]) => cols.forEach(c => { const i = SHEETS[name].indexOf(c) + 1; sheet_(name).getRange(1, i, sheet_(name).getMaxRows(), 1).setNumberFormat("@"); }));
  if (rows_("Settings").length === 0) Object.keys(DEFAULT_SETTINGS).forEach(k => append_("Settings", { key: k, value: DEFAULT_SETTINGS[k] }));
  if (rows_("Products").length === 0) append_("Products", {
    id: "bannann-natirel", active: true, sort: 1,
    name_ht: "Chips bannann natirèl", name_fr: "Chips de banane naturelles", name_en: "Natural plantain chips",
    desc_ht: "Bannann fre, koupe fen, fri byen kwit. Fèt Ayiti.",
    desc_fr: "Banane plantain fraîche, tranchée fine et bien croustillante. Fait en Haïti.",
    desc_en: "Fresh plantain, thinly sliced and perfectly crunchy. Made in Haiti.",
    category_ht: "Chips bannann", category_fr: "Chips de banane", category_en: "Plantain chips",
    price: 125, wholesale_price: 0, wholesale_min: 12, image: "assets/product-2-sq.jpg", pack_image: "assets/pack.png",
    hand_man_image: "assets/hand-man.webp", hand_woman_image: "assets/hand-woman.webp"
  });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("PIN_SALT")) props.setProperty("PIN_SALT", Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty("ADMIN_PIN")) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    props.setProperty("ADMIN_PIN", pin);
    Logger.log("ADMIN_PIN created: " + pin + "  (change it in Project Settings > Script properties)");
  }
  Logger.log("Setup done. Add your delivery zones in the Zones sheet or from admin.html.");
}

// ---------------- HTTP ----------------
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "config";
  return handle_(action, {});
}
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents || "{}"); } catch (err) { return json_({ ok: false, error: "bad_json" }); }
  return handle_(body.action, body);
}
function handle_(action, p) {
  try {
    const fn = ACTIONS[action];
    if (!fn) throw new Error("unknown_action");
    return json_({ ok: true, data: fn(p) });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------------- sheet helpers ----------------
function sheet_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows_(name) {
  const sh = sheet_(name); if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  const head = values.shift();
  return values.map((r, i) => { const o = { _row: i + 2 }; head.forEach((h, j) => { o[h] = r[j] instanceof Date ? r[j].toISOString().slice(0, 10) : r[j]; }); return o; });
}
function append_(name, obj) {
  const sh = sheet_(name); const head = SHEETS[name];
  sh.appendRow(head.map(h => obj[h] === undefined ? "" : (typeof obj[h] === "object" && obj[h] !== null ? JSON.stringify(obj[h]) : obj[h])));
}
function update_(name, row, obj) {
  const sh = sheet_(name); const head = SHEETS[name];
  const cur = sh.getRange(row, 1, 1, head.length).getValues()[0];
  head.forEach((h, j) => { if (obj[h] !== undefined) cur[j] = typeof obj[h] === "object" && obj[h] !== null ? JSON.stringify(obj[h]) : obj[h]; });
  sh.getRange(row, 1, 1, head.length).setValues([cur]);
}
function upsert_(name, key, obj) {
  const found = rows_(name).find(r => String(r[key]) === String(obj[key]));
  if (found) update_(name, found._row, obj); else append_(name, obj);
  return obj;
}
function remove_(name, key, val) {
  const found = rows_(name).find(r => String(r[key]) === String(val));
  if (found) sheet_(name).deleteRow(found._row);
  return true;
}
function settings_() { const s = {}; rows_("Settings").forEach(r => { s[r.key] = r.value; }); return s; }
function setSetting_(k, v) { upsert_("Settings", "key", { key: k, value: v }); }
function clean_(o) { const c = Object.assign({}, o); delete c._row; return c; }
function order_(r) { const o = clean_(r); try { o.items = JSON.parse(o.items || "[]"); } catch (e) { o.items = []; } return o; }
function str_(v, n) { return String(v == null ? "" : v).slice(0, n); }

function data_() {
  return { settings: settings_(), products: rows_("Products"), zones: rows_("Zones"), promos: rows_("Promos") };
}

// ---------------- public actions ----------------
const ACTIONS = {
  config() {
    const s = settings_(); const pub = {};
    PUBLIC_SETTINGS.forEach(k => { pub[k] = s[k]; });
    return {
      settings: pub,
      products: rows_("Products").filter(p => RiyoCore.bool(p.active)).sort((a, b) => RiyoCore.num(a.sort) - RiyoCore.num(b.sort)).map(clean_),
      zones: rows_("Zones").filter(z => RiyoCore.bool(z.active)).map(clean_),
      reviews: RiyoCore.bool(s.feature_reviews) ? rows_("Reviews").filter(r => RiyoCore.bool(r.approved)).slice(-30).reverse()
        .map(r => ({ name: r.name, rating: RiyoCore.num(r.rating, 5), comment: r.comment, created_at: r.created_at })) : []
    };
  },

  checkPromo(p) {
    const promo = RiyoCore.findPromo(p.code, rows_("Promos"));
    const problem = RiyoCore.promoProblem(promo, RiyoCore.num(p.subtotal));
    if (problem || !RiyoCore.bool(settings_().feature_promos)) return { valid: false, error: problem || "promo_invalid" };
    return { valid: true, code: String(promo.code).toUpperCase(), type: promo.type, value: promo.value };
  },

  loyalty(p) {
    const phone = RiyoCore.normalizePhone(p.phone);
    const l = rows_("Loyalty").find(r => String(r.phone) === phone);
    return loyaltyCard_(l, settings_());
  },

  createOrder(p) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const d = data_();
      if (!RiyoCore.bool(d.settings.store_open)) throw new Error("store_closed");
      const o = p.order || {};
      if (!o.customer_name || !RiyoCore.validPhone(o.phone) || !o.address) throw new Error("missing_fields");
      if (["moncash", "natcash", "cash"].indexOf(o.payment_method) < 0) throw new Error("payment_required");
      const phone = RiyoCore.normalizePhone(o.phone);
      const lrow = rows_("Loyalty").find(r => String(r.phone) === phone);
      const calc = RiyoCore.computeOrder(o.cart, d, { zoneId: o.zone_id, promoCode: o.promo_code, isShop: !!o.is_shop,
        redeemLoyalty: !!o.redeem_loyalty, loyaltyFree: lrow ? RiyoCore.num(lrow.free_packs) : 0 });
      if (calc.errors.length) throw new Error(calc.errors[0]);
      const seq = RiyoCore.num(d.settings.order_seq, 1000) + 1;
      setSetting_("order_seq", seq);
      const order = {
        id: "R" + seq, created_at: new Date().toISOString(), status: "new", paid: false,
        customer_name: str_(o.customer_name, 80), phone: phone, zone_id: calc.zone.id, zone_name: calc.zone.name,
        address: str_(o.address, 300), items: calc.lines, subtotal: calc.subtotal, delivery_fee: calc.deliveryFee,
        discount: calc.discount, total: calc.total, promo_code: calc.promo || "", loyalty_redeemed: calc.loyaltyRedeemed,
        is_shop: !!o.is_shop, payment_method: o.payment_method, payment_ref: str_(o.payment_ref, 60), notes: str_(o.notes, 300),
        lang: ["ht", "fr", "en"].indexOf(o.lang) >= 0 ? o.lang : "ht", loyalty_done: false,
        account_request: !!o.account_request && RiyoCore.bool(d.settings.feature_accounts)
      };
      if (order.account_request) requestAccount_(order.phone, order.customer_name);
      if (calc.promo) {
        const pr = rows_("Promos").find(r => String(r.code).toUpperCase() === calc.promo);
        if (pr) update_("Promos", pr._row, { uses: RiyoCore.num(pr.uses) + 1 });
      }
      const automation = notify_(order, d.settings);
      order.automation = automation ? "sent" : "";
      append_("Orders", order);
      return { order: order, automation: automation };
    } finally { lock.releaseLock(); }
  },

  orderStatus(p) {
    const ids = (p.ids || []).map(String).slice(0, 30);
    return rows_("Orders").filter(o => ids.indexOf(String(o.id)) >= 0).map(o => ({ id: o.id, status: o.status, paid: RiyoCore.bool(o.paid) }));
  },

  addReview(p) {
    if (!RiyoCore.bool(settings_().feature_reviews)) throw new Error("disabled");
    const r = p.review || {};
    if (!r.name || !r.comment) throw new Error("missing_fields");
    append_("Reviews", { id: "V" + Date.now(), created_at: new Date().toISOString(), name: str_(r.name, 60),
      rating: Math.min(5, Math.max(1, Math.round(RiyoCore.num(r.rating, 5)))), comment: str_(r.comment, 500), approved: false });
    return { pending: true };
  },

  admin(p) {
    checkPin_(p.pin);
    const fn = ADMIN[p.op]; if (!fn) throw new Error("unknown_op");
    return fn(p.data || {});
  }
};

// ---------------- customer accounts ----------------
// The PIN and the session token are never stored as they are: only a salted SHA-256 hash.
function hash_(text) {
  const salt = PropertiesService.getScriptProperties().getProperty("PIN_SALT") || "riyo";
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + "|" + text, Utilities.Charset.UTF_8)
    .map(b => ("0" + (b & 255).toString(16)).slice(-2)).join("");
}
function customer_(phone) { return rows_("Customers").find(c => String(c.phone) === String(phone)); }
function requestAccount_(phone, name) {
  const c = customer_(phone);
  if (c && (c.status === "active" || c.status === "requested")) return;
  if (c) update_("Customers", c._row, { status: "requested", name: name, requested_at: new Date().toISOString() });
  else append_("Customers", { phone: phone, name: name, status: "requested", requested_at: new Date().toISOString(), fails: 0 });
}
function session_(token) {
  if (!token) throw new Error("not_logged_in");
  const h = hash_("token|" + token);
  const c = rows_("Customers").find(x => x.token_hash === h);
  if (!c || c.status !== "active" || new Date(c.token_expires) < new Date()) throw new Error("not_logged_in");
  return c;
}
function accountData_(c) {
  const s = settings_();
  const orders = rows_("Orders").filter(o => String(o.phone) === String(c.phone)).slice(-50).reverse().map(order_)
    .map(o => ({ id: o.id, created_at: o.created_at, status: o.status, paid: RiyoCore.bool(o.paid), total: o.total, items: o.items, zone_name: o.zone_name }));
  const l = rows_("Loyalty").find(r => String(r.phone) === String(c.phone));
  return { name: c.name, phone: c.phone, orders: orders,
    loyalty: loyaltyCard_(l, s) };
}
Object.assign(ACTIONS, {
  login(p) {
    const phone = RiyoCore.normalizePhone(p.phone);
    const c = customer_(phone);
    if (!c || c.status !== "active" || !c.pin_hash) throw new Error("bad_login");
    if (c.locked_until && new Date(c.locked_until) > new Date()) throw new Error("locked");
    if (hash_("pin|" + phone + "|" + String(p.pin || "").trim()) !== c.pin_hash) {
      const fails = RiyoCore.num(c.fails) + 1;
      update_("Customers", c._row, fails >= 5 ? { fails: 0, locked_until: new Date(Date.now() + 15 * 60e3).toISOString() } : { fails: fails });
      throw new Error("bad_login");
    }
    const token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    update_("Customers", c._row, { token_hash: hash_("token|" + token), token_expires: new Date(Date.now() + 90 * 864e5).toISOString(),
      last_login: new Date().toISOString(), fails: 0, locked_until: "" });
    return Object.assign({ token: token }, accountData_(c));
  },
  account(p) { return accountData_(session_(p.token)); },
  logout(p) { try { const c = session_(p.token); update_("Customers", c._row, { token_hash: "", token_expires: "" }); } catch (e) {} return true; }
});

// ---------------- admin ----------------
function checkPin_(pin) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("pin_fails") || 0);
  if (fails >= 5) throw new Error("locked");
  const real = PropertiesService.getScriptProperties().getProperty("ADMIN_PIN");
  if (!real || String(pin) !== String(real)) { cache.put("pin_fails", String(fails + 1), 600); throw new Error("bad_pin"); }
}
function loyaltyCard_(l, s) {
  return { stamps: l ? RiyoCore.num(l.stamps) : 0, free_packs: l ? RiyoCore.num(l.free_packs) : 0,
    needed: RiyoCore.num(s.loyalty_stamps_needed, 10), rewards: l ? RiyoCore.num(l.rewards) : 0, total_packs: l ? RiyoCore.num(l.total_packs) : 0 };
}
function creditLoyalty_(o, s) {
  if (!RiyoCore.bool(s.feature_loyalty) || RiyoCore.bool(o.loyalty_done)) return;
  const packs = (o.items || []).reduce((a, i) => a + RiyoCore.num(i.qty), 0);
  const l = rows_("Loyalty").find(r => String(r.phone) === String(o.phone));
  const c = RiyoCore.addStamps(l || {}, packs, RiyoCore.num(s.loyalty_stamps_needed, 10), RiyoCore.bool(o.loyalty_redeemed));
  upsert_("Loyalty", "phone", { phone: String(o.phone), name: o.customer_name, stamps: c.stamps, free_packs: c.free_packs,
    total_packs: c.total_packs, rewards: c.rewards, updated: new Date().toISOString() });
}
const ADMIN = {
  login() { return { ok: true }; },
  all() {
    return {
      settings: settings_(), products: rows_("Products").map(clean_), zones: rows_("Zones").map(clean_), promos: rows_("Promos").map(clean_),
      reviews: rows_("Reviews").map(clean_).reverse(), loyalty: rows_("Loyalty").map(clean_),
      orders: rows_("Orders").slice(-300).reverse().map(order_),
      customers: ADMIN.customers()
    };
  },
  updateOrder(x) {
    const r = rows_("Orders").find(o => String(o.id) === String(x.id)); if (!r) throw new Error("not_found");
    const o = order_(r); const patch = {};
    if (x.status && RiyoCore.ORDER_STATUSES.indexOf(x.status) >= 0) patch.status = x.status;
    if (x.paid !== undefined) patch.paid = !!x.paid;
    if (x.delivery_fee !== undefined) { patch.delivery_fee = RiyoCore.num(x.delivery_fee); patch.total = RiyoCore.num(o.subtotal) + patch.delivery_fee - RiyoCore.num(o.discount); }
    if (patch.status === "delivered" && !RiyoCore.bool(o.loyalty_done)) { creditLoyalty_(o, settings_()); patch.loyalty_done = true; }
    update_("Orders", r._row, patch);
    return Object.assign(o, patch);
  },
  saveProduct(x) { if (!x.id) x.id = "p" + Date.now(); return upsert_("Products", "id", x); },
  deleteProduct(x) { return remove_("Products", "id", x.id); },
  saveZone(x) { if (!x.id) x.id = "z" + Date.now(); return upsert_("Zones", "id", x); },
  deleteZone(x) { return remove_("Zones", "id", x.id); },
  savePromo(x) { x.code = String(x.code || "").trim().toUpperCase(); if (!x.code) throw new Error("missing_fields"); if (x.uses === undefined) x.uses = 0; return upsert_("Promos", "code", x); },
  deletePromo(x) { return remove_("Promos", "code", x.code); },
  setReview(x) { const r = rows_("Reviews").find(v => String(v.id) === String(x.id)); if (r) update_("Reviews", r._row, { approved: !!x.approved }); return true; },
  deleteReview(x) { return remove_("Reviews", "id", x.id); },
  adjustLoyalty(x) {
    const phone = RiyoCore.normalizePhone(x.phone);
    const patch = { phone: phone, stamps: Math.max(0, RiyoCore.num(x.stamps)), updated: new Date().toISOString() };
    if (x.free_packs !== undefined) patch.free_packs = Math.max(0, RiyoCore.num(x.free_packs));
    return upsert_("Loyalty", "phone", patch);
  },
  saveSettings(x) { Object.keys(x).forEach(k => { if (k !== "order_seq") setSetting_(k, x[k]); }); return settings_(); },
  customers() {
    return rows_("Customers").map(c => ({ phone: c.phone, name: c.name, status: c.status, requested_at: c.requested_at,
      activated_at: c.activated_at, last_login: c.last_login, has_pin: !!c.pin_hash })).reverse();
  },
  // creates (or replaces) the customer's PIN; the PIN is returned once so the admin can send it, then only its hash is kept
  issuePin(x) {
    const phone = RiyoCore.normalizePhone(x.phone); if (!RiyoCore.validPhone(phone)) throw new Error("invalid_phone");
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const c = customer_(phone);
    const patch = { status: "active", pin_hash: hash_("pin|" + phone + "|" + pin), token_hash: "", token_expires: "",
      activated_at: new Date().toISOString(), fails: 0, locked_until: "" };
    if (x.name) patch.name = String(x.name).slice(0, 80);
    if (c) update_("Customers", c._row, patch); else append_("Customers", Object.assign({ phone: phone, requested_at: new Date().toISOString() }, patch));
    return { phone: phone, pin: pin, name: patch.name || (c && c.name) || "" };
  },
  setCustomer(x) {
    const c = customer_(RiyoCore.normalizePhone(x.phone)); if (!c) throw new Error("not_found");
    const patch = {};
    if (["active", "disabled", "requested"].indexOf(x.status) >= 0) patch.status = x.status;
    if (x.status === "disabled") { patch.token_hash = ""; patch.token_expires = ""; }
    update_("Customers", c._row, patch); return true;
  }
};

// ---------------- WhatsApp automation ----------------
// Returns true when an automatic confirmation was sent to the customer.
function notify_(order, s) {
  const props = PropertiesService.getScriptProperties();
  let sentToClient = false;

  const hook = props.getProperty("WEBHOOK_URL");
  if (hook) {
    try {
      const res = UrlFetchApp.fetch(hook, { method: "post", contentType: "application/json", muteHttpExceptions: true,
        payload: JSON.stringify({ event: "order.created", order: order,
          text_client: RiyoCore.whatsappText(order, "client", order.lang), text_shop: RiyoCore.whatsappText(order, "shop", "ht"),
          shop_whatsapp: s.whatsapp_number }) });
      if (res.getResponseCode() < 300) sentToClient = true; // your workflow sends the customer message
    } catch (e) { Logger.log("webhook failed: " + e); }
  }

  const token = props.getProperty("WA_TOKEN"), phoneId = props.getProperty("WA_PHONE_ID");
  if (token && phoneId) {
    const lang = props.getProperty("WA_TEMPLATE_LANG") || "fr";
    const tClient = props.getProperty("WA_TEMPLATE_CLIENT"), tOwner = props.getProperty("WA_TEMPLATE_OWNER");
    const total = RiyoCore.money(order.total);
    if (tClient && waTemplate_(token, phoneId, order.phone, tClient, lang, [order.customer_name, order.id, total])) sentToClient = true;
    if (tOwner && s.whatsapp_number) waTemplate_(token, phoneId, s.whatsapp_number, tOwner, lang, [order.id, order.customer_name, total]);
  }
  return sentToClient;
}
function waTemplate_(token, phoneId, to, name, lang, params) {
  try {
    const res = UrlFetchApp.fetch("https://graph.facebook.com/v20.0/" + phoneId + "/messages", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { Authorization: "Bearer " + token },
      payload: JSON.stringify({ messaging_product: "whatsapp", to: RiyoCore.normalizePhone(to), type: "template",
        template: { name: name, language: { code: lang },
          components: [{ type: "body", parameters: params.map(v => ({ type: "text", text: String(v) })) }] } })
    });
    if (res.getResponseCode() >= 300) Logger.log("WhatsApp API: " + res.getContentText());
    return res.getResponseCode() < 300;
  } catch (e) { Logger.log("WhatsApp API failed: " + e); return false; }
}
