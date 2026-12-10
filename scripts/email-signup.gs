/**
 * What's On Tampa Bay: email signups -> Google Sheet
 *
 * Setup (one time, about 3 minutes):
 * 1. Open the "What's On Tampa Bay Email List" Google Sheet.
 * 2. Extensions > Apps Script. Delete what's there and paste this whole file. Save.
 * 3. Deploy > New deployment > gear icon > Web app.
 *    Execute as: Me.  Who has access: Anyone.  Click Deploy and allow access.
 * 4. Copy the Web app URL (ends in /exec) and paste it into index.html as EMAIL_SIGNUP_URL.
 */
const SHEET_NAME = "Subscribers";

function doPost(e) {
  const p = (e && e.parameter) || {};
  // Bots fill the hidden "website" field; people never see it.
  if (p.website) return out_({ ok: true });
  const email = String(p.email || "").trim().toLowerCase();
  const name = String(p.name || "").trim().slice(0, 80);
  const source = String(p.source || "website").trim().slice(0, 40);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return out_({ ok: false, error: "bad email" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
    const last = sh.getLastRow();
    if (last > 1) {
      const emails = sh.getRange(2, 3, last - 1, 1).getValues().map(r => String(r[0]).toLowerCase());
      if (emails.indexOf(email) !== -1) return out_({ ok: true, duplicate: true });
    }
    // A leading apostrophe keeps names and emails as plain text (no formulas).
    sh.appendRow([new Date(), "'" + name, "'" + email, source, "Subscribed"]);
  } finally {
    lock.releaseLock();
  }
  return out_({ ok: true });
}

function doGet() { return out_({ ok: true, service: "whatsontampabay-signup" }); }

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
