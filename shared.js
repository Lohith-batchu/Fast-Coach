// SHARED HELPERS — loaded by all three pages before their own scripts.
// 1. Read/validate history  2. Save/clear history  3. Labels  4. Cross-tab updates
// Keep HISTORY_KEY unchanged so existing browser attempts stay available.
// All pages use the same history key, so existing attempts are preserved.
const HISTORY_KEY = "typingCoachAttempts";
const HISTORY_CHANGED_EVENT = "typingcoach:historychange";

function isValidScore(value) {
  return (typeof value === "number" || (typeof value === "string" && value.trim() !== ""))
    && Number.isFinite(Number(value)) && Number(value) >= 0;
}

// 1. READ: invalid storage shows a message instead of breaking the page.
function readAttemptHistory() {
  let raw;
  try {
    raw = window.localStorage.getItem(HISTORY_KEY);
  } catch (error) {
    return { attempts: [], message: "Browser storage is unavailable. Saved progress cannot be loaded." };
  }
  if (!raw) return { attempts: [], message: "" };
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Expected an array of attempts");
    // Ignore malformed scores instead of drawing made-up zero values in graphs.
    const attempts = parsed.filter((attempt) => attempt && typeof attempt === "object"
      && isValidScore(attempt.wpm) && isValidScore(attempt.accuracy) && Number(attempt.accuracy) <= 100
      && isValidScore(attempt.longestStreak) && Number.isInteger(Number(attempt.longestStreak)))
      .map((attempt) => ({ ...attempt, wpm: Number(attempt.wpm), accuracy: Number(attempt.accuracy), longestStreak: Number(attempt.longestStreak) }));
    attempts.sort((a, b) => getAttemptTime(b) - getAttemptTime(a));
    return { attempts, message: attempts.length === parsed.length ? "" : "Some invalid saved entries were skipped. Valid attempts are shown below." };
  } catch (error) {
    return { attempts: [], message: "Saved history could not be read. No graph can be drawn from this data." };
  }
}

function getAttemptTime(attempt) {
  const time = typeof attempt.date === "string" ? Date.parse(attempt.date) : NaN;
  return Number.isFinite(time) ? time : -Infinity;
}

function getStoredAttempts() {
  return readAttemptHistory().attempts;
}

// 2. WRITE: a duplicate attempt ID is ignored; storage errors return false.
function saveAttempt(attempt) {
  try {
    const attempts = getStoredAttempts();
    if (attempt.id && attempts.some((saved) => saved.id === attempt.id)) return true;
    attempts.unshift(attempt);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(attempts));
  } catch (error) {
    return false;
  }
  window.dispatchEvent(new Event(HISTORY_CHANGED_EVENT));
  return true;
}

function clearSavedHistory() {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch (error) {
    return false;
  }
  window.dispatchEvent(new Event(HISTORY_CHANGED_EVENT));
  return true;
}

// 3. LABELS AND LEGACY DATA: old attempts may have fewer fields.
function getAttemptErrors(attempt) {
  // New attempts have all expected characters; older ones may only have top letters.
  // Use one source per attempt to avoid counting the same error twice.
  const errors = Array.isArray(attempt.characterErrors) ? attempt.characterErrors
    : Array.isArray(attempt.letterErrors) ? attempt.letterErrors : [];
  return errors.filter((error) => error && typeof (error.character || error.letter) === "string"
    && (error.character || error.letter).length > 0
    && Number.isInteger(Number(error.count)) && Number(error.count) > 0)
    .map((error) => ({ character: error.character || error.letter, count: Number(error.count) }));
}

function getModeLabel(mode) {
  return { time: "Time", words: "Words", sentence: "Quotes" }[mode] || "Older";
}

function getDifficultyLabel(level) {
  return ["easy", "medium", "hard"].includes(level) ? level[0].toUpperCase() + level.slice(1) : "Older attempt";
}

function formatErrorCharacter(character) {
  if (character === " ") return "Space";
  if (character === "\n") return "Enter";
  if (character === "\t") return "Tab";
  return character || "Unknown";
}

function formatAttemptDate(attempt) {
  return Number.isFinite(getAttemptTime(attempt)) ? new Date(attempt.date).toLocaleString() : "Unknown date";
}

// 4. CROSS-TAB UPDATES: saving in Practice refreshes an open progress page.
window.addEventListener("storage", (event) => {
  if (event.key === HISTORY_KEY || event.key === null) window.dispatchEvent(new Event(HISTORY_CHANGED_EVENT));
});
