// Riyo chips — app configuration
// 1. After deploying the Apps Script web app, paste its URL in API_URL.
//    Leave it empty to run the app in DEMO mode (data stays in this browser only).
// 2. Everything else (WhatsApp number, MonCash/NatCash numbers, prices, zones,
//    features on/off) is edited from the admin page and stored in the Google Sheet.
window.RIYO_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwCu1b3hTpNUcKtuRgbg9AsS3TvGm7pjXEQTYboxO3X2pfnO3raPHy92G0V6ZUVLnwT/exec",          // e.g. "https://script.google.com/macros/s/XXXX/exec"
  CURRENCY: "HTG",
  DEFAULT_LANG: "ht",   // ht = Kreyòl, fr = Français, en = English
  VERSION: "1.4.0"
};
