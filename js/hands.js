// Illustrated hands (deep brown skin) holding the Riyo chips pack.
// Two styles the customer can switch between: "man" and "woman".
// The pack photo sits between the back of the hand and the thumb, so the hand really "holds" it.
window.RiyoHands = (function () {
  const SKIN = { base: "#5A3520", light: "#7B4A2E", dark: "#3B2214", crease: "#2E190E" };

  function defs(id) {
    return `<defs>
      <linearGradient id="${id}-skin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${SKIN.light}"/><stop offset=".55" stop-color="${SKIN.base}"/><stop offset="1" stop-color="${SKIN.dark}"/>
      </linearGradient>
      <linearGradient id="${id}-thumb" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${SKIN.light}"/><stop offset=".6" stop-color="${SKIN.base}"/><stop offset="1" stop-color="${SKIN.dark}"/>
      </linearGradient>
      <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#B8860B"/><stop offset=".45" stop-color="#FFE08A"/><stop offset="1" stop-color="#B8860B"/>
      </linearGradient>
      <filter id="${id}-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#1b3a10" flood-opacity=".35"/>
      </filter>
    </defs>`;
  }

  // style: "man" | "woman"
  // Pose: the palm is behind the pack on its right side and the four fingers wrap
  // around the edge onto the front, nails pointing left, like a real grip.
  function svg(style, packSrc, uid) {
    const w = style === "woman";
    const id = "h" + style + (uid || "");
    const fw = w ? 25 : 31;                         // finger thickness
    const nail = w ? "#F5A01A" : "#C49A86";
    const edge = 352;                               // where fingers bend around the pack
    const fingers = w
      ? [[344, 78], [372, 90], [400, 84], [426, 64]]
      : [[338, 80], [372, 92], [406, 86], [438, 66]];
    const fingerSvg = fingers.map(([y, len], i) => {
      const t = i === 3 ? fw * 0.86 : fw, x0 = edge - len, r = t / 2;
      const joint = x0 + len * 0.42;
      return `<g transform="rotate(${-3 + i * 2.5} ${edge} ${y})">
        <rect x="${x0}" y="${y - r}" width="${len + 14}" height="${t}" rx="${r}" fill="url(#${id}-thumb)" stroke="${SKIN.crease}" stroke-opacity=".35" stroke-width="1.5"/>
        <path d="M${joint} ${y - r * 0.55} C${joint - 3} ${y - r * 0.1} ${joint - 3} ${y + r * 0.1} ${joint} ${y + r * 0.55}" stroke="${SKIN.crease}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>
        <path d="M${joint + len * 0.32} ${y - r * 0.6} C${joint + len * 0.32 - 3} ${y} ${joint + len * 0.32 - 3} ${y} ${joint + len * 0.32} ${y + r * 0.6}" stroke="${SKIN.crease}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".4"/>
        <rect x="${x0 + 3 - (w ? 7 : 0)}" y="${y - r * 0.62}" width="${w ? 28 : 20}" height="${r * 1.24}" rx="${r * 0.62}" fill="${nail}"/>
        <rect x="${x0 + 7 - (w ? 7 : 0)}" y="${y - r * 0.42}" width="${w ? 12 : 8}" height="${r * 0.3}" rx="2" fill="#fff" opacity=".5"/>
      </g>`;
    }).join("");

    const hand = w
      ? `M340 318 C364 306 402 312 416 338 C432 372 432 440 420 478 C410 520 414 590 428 640 L338 640 C350 592 352 534 344 494 C336 460 334 400 340 318 Z`
      : `M334 308 C362 292 412 300 430 330 C450 370 450 446 436 488 C424 530 430 594 448 640 L322 640 C338 592 344 534 336 494 C326 456 324 396 334 308 Z`;

    const accessory = w
      ? `<g transform="rotate(-6 384 592)">
           <ellipse cx="384" cy="590" rx="50" ry="11" fill="none" stroke="url(#${id}-gold)" stroke-width="7"/>
           <ellipse cx="386" cy="608" rx="51" ry="11" fill="none" stroke="url(#${id}-gold)" stroke-width="4"/>
         </g>`
      : `<g transform="rotate(-6 386 588)">
           <rect x="326" y="570" width="120" height="34" rx="9" fill="#1F2A24"/>
           <rect x="364" y="563" width="46" height="48" rx="12" fill="#C9CED1" stroke="#7D868B" stroke-width="3"/>
           <circle cx="387" cy="587" r="15" fill="#0F1A14"/>
           <path d="M387 587 L387 577 M387 587 L395 590" stroke="#F5A01A" stroke-width="2.5" stroke-linecap="round"/>
         </g>
         <path d="M300 640 C316 616 364 606 410 610 C438 613 456 624 464 640 Z" fill="#2E9B3A"/>
         <path d="M316 640 C332 624 368 618 408 621" stroke="#1E6B28" stroke-width="3" fill="none"/>`;

    return `<svg viewBox="0 0 470 640" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${w ? "Woman" : "Man"}'s hand holding a pack of Riyo chips">
      ${defs(id)}
      <g filter="url(#${id}-shadow)">
        <image href="${packSrc}" x="30" y="6" width="330" height="498" preserveAspectRatio="xMidYMid meet" transform="rotate(-4 195 255)"/>
        <path d="${hand}" fill="url(#${id}-skin)"/>
        <path d="M${w ? 352 : 348} ${w ? 330 : 322} C${w ? 362 : 360} ${w ? 380 : 380} ${w ? 362 : 362} ${w ? 420 : 424} ${w ? 354 : 350} ${w ? 450 : 460}" stroke="${SKIN.light}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".55"/>
        ${fingerSvg}
        ${accessory}
      </g>
    </svg>`;
  }
  return { svg };
})();
