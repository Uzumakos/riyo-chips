// Shared business rules: pricing, promos, loyalty, phone numbers, WhatsApp text.
// The same rules are re-implemented server-side in apps-script/Code.gs, which is
// the source of truth when the app is connected to the Google Sheet.
(function (root) {
  const ORDER_STATUSES = ["new", "confirmed", "delivering", "delivered", "canceled"];

  function num(v, d) { const n = Number(v); return isFinite(n) ? n : (d || 0); }
  function bool(v) { return v === true || v === "true" || v === "TRUE" || v === 1 || v === "1" || v === "yes"; }

  // Haitian numbers: 8 local digits -> 509XXXXXXXX. Keeps other international numbers.
  function normalizePhone(p) {
    let d = String(p || "").replace(/\D/g, "");
    if (d.startsWith("00")) d = d.slice(2);
    if (d.length === 8) d = "509" + d;
    return d;
  }
  function validPhone(p) { const d = normalizePhone(p); return d.length >= 10 && d.length <= 15; }

  function productName(p, lang) { return p["name_" + lang] || p.name_ht || p.name_fr || p.name_en || p.id; }

  function unitPrice(product, qty, isShop, settings) {
    const ws = bool(settings.feature_wholesale) && isShop &&
      num(product.wholesale_price) > 0 && qty >= Math.max(1, num(product.wholesale_min, 1));
    return { price: ws ? num(product.wholesale_price) : num(product.price), wholesale: ws };
  }

  function findPromo(code, promos) {
    if (!code) return null;
    const c = String(code).trim().toUpperCase();
    return (promos || []).find(p => String(p.code).trim().toUpperCase() === c) || null;
  }

  function promoProblem(promo, subtotal, now) {
    if (!promo || !bool(promo.active)) return "promo_invalid";
    if (promo.expires && new Date(promo.expires + "T23:59:59") < (now || new Date())) return "promo_expired";
    if (num(promo.max_uses) > 0 && num(promo.uses) >= num(promo.max_uses)) return "promo_used_up";
    if (subtotal < num(promo.min_subtotal)) return "promo_min";
    return null;
  }

  /**
   * cart: [{id, qty}]
   * data: {products, zones, promos, settings}
   * opts: {zoneId, promoCode, isShop, redeemLoyalty, loyaltyFree}
   */
  function computeOrder(cart, data, opts) {
    const settings = data.settings || {};
    const out = { lines: [], subtotal: 0, discount: 0, deliveryFee: 0, total: 0, qty: 0,
      promo: null, promoError: null, loyaltyRedeemed: false, zone: null, errors: [] };
    (cart || []).forEach(item => {
      const p = (data.products || []).find(x => String(x.id) === String(item.id));
      const qty = Math.max(0, Math.floor(num(item.qty)));
      if (!p || !bool(p.active) || !qty) return;
      const u = unitPrice(p, qty, opts.isShop, settings);
      out.lines.push({ id: p.id, name_ht: p.name_ht, name_fr: p.name_fr, name_en: p.name_en,
        qty, unit: u.price, wholesale: u.wholesale, retail: num(p.price), total: u.price * qty });
      out.subtotal += u.price * qty; out.qty += qty;
    });
    if (!out.lines.length) out.errors.push("cart_empty");

    const zone = (data.zones || []).find(z => String(z.id) === String(opts.zoneId) && bool(z.active));
    if (zone) { out.zone = zone; out.deliveryFee = num(zone.fee); }
    else if (opts.zoneId !== undefined) out.errors.push("zone_required");

    if (bool(settings.feature_promos) && opts.promoCode) {
      const promo = findPromo(opts.promoCode, data.promos);
      const problem = promoProblem(promo, out.subtotal);
      if (problem) out.promoError = problem;
      else {
        out.promo = promo.code.toUpperCase();
        if (promo.type === "percent") out.discount += Math.round(out.subtotal * num(promo.value) / 100);
        else if (promo.type === "fixed") out.discount += num(promo.value);
        else if (promo.type === "free_delivery") out.discount += out.deliveryFee;
      }
    }

    if (bool(settings.feature_loyalty) && opts.redeemLoyalty && num(opts.loyaltyFree) >= 1 && out.lines.length) {
      const cheapest = Math.min.apply(null, out.lines.map(l => l.retail));
      out.discount += cheapest; out.loyaltyRedeemed = true;
    }

    out.discount = Math.min(out.discount, out.subtotal + out.deliveryFee);
    out.total = out.subtotal + out.deliveryFee - out.discount;
    return out;
  }

  function money(n, currency) {
    return Math.round(num(n)).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ") + " " + (currency || "HTG");
  }

  const WA = {
    ht: {
      toShop: (o) => `Bonjou Riyo chips! Mwen fèk pase kòmand #${o.id}.`,
      toClient: (o) => `Bonjou ${o.customer_name}! Riyo chips resevwa kòmand #${o.id} ou a.`,
      items: "Atik", zone: "Zòn", address: "Adrès", pay: "Peman", sub: "Sou-total",
      fee: "Livrezon", disc: "Rabè", total: "Total", ref: "Ref. tranzaksyon",
      thanks: "Mèsi anpil! N ap kontakte w pou livrezon an. 🧡"
    },
    fr: {
      toShop: (o) => `Bonjour Riyo chips ! Je viens de passer la commande #${o.id}.`,
      toClient: (o) => `Bonjour ${o.customer_name} ! Riyo chips a bien reçu votre commande #${o.id}.`,
      items: "Articles", zone: "Zone", address: "Adresse", pay: "Paiement", sub: "Sous-total",
      fee: "Livraison", disc: "Réduction", total: "Total", ref: "Réf. transaction",
      thanks: "Merci beaucoup ! Nous vous contactons pour la livraison. 🧡"
    },
    en: {
      toShop: (o) => `Hello Riyo chips! I just placed order #${o.id}.`,
      toClient: (o) => `Hello ${o.customer_name}! Riyo chips received your order #${o.id}.`,
      items: "Items", zone: "Area", address: "Address", pay: "Payment", sub: "Subtotal",
      fee: "Delivery", disc: "Discount", total: "Total", ref: "Transaction ref.",
      thanks: "Thank you so much! We'll contact you about delivery. 🧡"
    }
  };
  const PAY_LABEL = { moncash: "MonCash", natcash: "NatCash", cash: "Cash / Kach" };

  // o: order object as stored (items = array of lines)
  function whatsappText(o, who, lang) {
    const t = WA[lang] || WA.ht;
    const items = (typeof o.items === "string" ? JSON.parse(o.items || "[]") : o.items) || [];
    const name = (l) => l["name_" + lang] || l.name_ht || l.id;
    const lines = [
      who === "shop" ? t.toShop(o) : t.toClient(o), "",
      `*${t.items}:*`,
      ...items.map(l => `• ${l.qty} × ${name(l)} — ${money(l.total)}`), "",
      `${t.sub}: ${money(o.subtotal)}`,
      `${t.fee}: ${money(o.delivery_fee)}`
    ];
    if (num(o.discount)) lines.push(`${t.disc}: -${money(o.discount)}`);
    lines.push(`*${t.total}: ${money(o.total)}*`, "",
      `${t.pay}: ${PAY_LABEL[o.payment_method] || o.payment_method}` + (o.payment_ref ? ` (${t.ref}: ${o.payment_ref})` : ""),
      `${t.zone}: ${o.zone_name || ""}`, `${t.address}: ${o.address || ""}`);
    if (who === "client") lines.push("", t.thanks);
    else lines.push(`${o.customer_name} · +${o.phone}`);
    return lines.join("\n");
  }

  // Holiday logo (Santa hat) by date. settings.logo_mode: "auto" (default), "normal" or "holiday".
  // holiday_start / holiday_end are "MM-DD"; the range may cross New Year (default Dec 1 to Jan 6).
  function isHolidayLogo(settings, now) {
    const s = settings || {}, mode = s.logo_mode || "auto";
    if (mode === "holiday") return true;
    if (mode === "normal") return false;
    const md = (v, d) => { const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(v || "").trim()); return m ? Number(m[1]) * 100 + Number(m[2]) : d; };
    const start = md(s.holiday_start, 1201), end = md(s.holiday_end, 106);
    const d = now || new Date(), today = (d.getMonth() + 1) * 100 + d.getDate();
    return start <= end ? (today >= start && today <= end) : (today >= start || today <= end);
  }
  function logoFor(settings, now) { return isHolidayLogo(settings, now) ? "assets/logo-holiday.png" : "assets/logo.png"; }

  // Loyalty card: 1 stamp per pack delivered. When the card is full it resets to blank and
  // one free pack is added (free_packs). Using a free pack on an order counts once that order is delivered.
  function addStamps(card, packs, needed, redeemed) {
    const c = { stamps: num(card.stamps), free_packs: num(card.free_packs), total_packs: num(card.total_packs) + packs, rewards: num(card.rewards), completed: 0 };
    c.stamps += packs;
    while (c.stamps >= needed) { c.stamps -= needed; c.free_packs += 1; c.completed += 1; }
    if (redeemed && c.free_packs > 0) { c.free_packs -= 1; c.rewards += 1; }
    return c;
  }

  function pinText(name, pin, lang) {
    const n = name ? " " + name : "";
    if (lang === "fr") return `Bonjour${n} ! Voici votre code PIN Riyo chips : ${pin}\nDans l'app, ouvrez Profil → Se connecter, puis entrez votre numéro et ce PIN. Ne le partagez avec personne.`;
    if (lang === "en") return `Hello${n}! Your Riyo chips PIN is: ${pin}\nIn the app, open Profile → Connect, then enter your phone number and this PIN. Don't share it with anyone.`;
    return `Bonjou${n}! Men kòd PIN Riyo chips ou: ${pin}\nNan aplikasyon an, louvri Pwofil → Konekte, epi antre nimewo telefòn ou ak PIN sa a. Pa bay pèsonn li.`;
  }

  function waLink(phone, text) {
    return "https://wa.me/" + normalizePhone(phone) + "?text=" + encodeURIComponent(text);
  }

  root.RiyoCore = { ORDER_STATUSES, num, bool, normalizePhone, validPhone, productName, unitPrice,
    findPromo, promoProblem, computeOrder, money, whatsappText, waLink, PAY_LABEL, isHolidayLogo, logoFor, pinText, addStamps };
})(typeof window !== "undefined" ? window : globalThis);
