/**
 * Asia/Kolkata (IST, UTC+05:30) date utilities.
 */
const IST_OFFSET_MS = 330 * 60 * 1000;

function pad2(n) {
  return n < 10 ? "0" + n : String(n);
}

function kolkataDateKey(dateInput) {
  const base = dateInput ? new Date(dateInput) : new Date();
  const ist = new Date(base.getTime() + IST_OFFSET_MS);
  return (
    ist.getUTCFullYear() +
    "-" +
    pad2(ist.getUTCMonth() + 1) +
    "-" +
    pad2(ist.getUTCDate())
  );
}

function shiftKolkataDayKey(daysAgo) {
  const now = new Date();
  return kolkataDateKey(new Date(now.getTime() - daysAgo * 86400000));
}

module.exports = {
  IST_OFFSET_MS,
  kolkataDateKey,
  shiftKolkataDayKey
};
