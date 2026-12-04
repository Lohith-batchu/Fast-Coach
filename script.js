// PRACTICE PAGE: use these section names to find the code you want to edit.
// 1. Passages and settings  2. Page elements and attempt state
// 3. Passage generation    4. Reset and timer
// 5. Live feedback         6. Keyboard input
// 7. Score calculations    8. Results and saving
// 9. Local vocabulary     10. Button/keyboard events  11. Startup
// shared.js provides the storage helpers used here.

// 1. PASSAGES AND SETTINGS
// Curated sentence passages stay in the browser for meaningful sentence mode.
const passagePools = {
  easy: [
    "Bright days bring small smiles.",
    "Read a page and take a pause.",
    "Kind words can make a day better.",
    "A calm mind learns new things.",
    "Clean water helps every plant grow.",
    "Walk slowly and watch the birds.",
    "Good habits grow one step at a time.",
    "Simple plans make busy days easier."
  ],
  medium: [
    "After lunch, Maya carried a curious blue notebook home.",
    "Clear goals, careful practice, and patience create progress.",
    "The library opened early, so we explored its quiet corners.",
    "When plans change, a flexible learner can still move forward.",
    "Bright ideas often begin with an ordinary question.",
    "Our small team compared several thoughtful solutions.",
    "Please check the second paragraph, then improve its rhythm.",
    "A reliable routine makes difficult work feel more manageable."
  ],
  hard: [
    "At dawn, the quartz sensor recorded a steady voltage; verify it.",
    "Although counterintuitive, meticulous revision strengthens precision.",
    "The archivist catalogued several fragile, hand-written manuscripts.",
    "Can a resilient system recover after an unexpected failure?",
    "Use {braces}, [brackets], and (parentheses) with care.",
    "Quantum theory, cryptography, and linguistics share strange puzzles.",
    "The expedition crossed a vast plateau before dusk—remarkable progress!",
    "If assumptions shift, re-evaluate the hypothesis; do not guess."
  ]
};

// Word pools are loaded from local JSON files. These small fallbacks keep the
// app usable if someone opens the HTML directly instead of through a server.
const fallbackVocabulary = {
  easy: "the of and to in a is that for it as was with be by on not he i this are or his from at which but have an had they you were their one all we can her has there been if more when will would who so no my what about up said out them then she many some time very into your good know could our see make than like him two how its way".split(" "),
  medium: "the of and to in a is that for it as was with be by on not he i this are or his from at which but have an had they you were their one all we can her has there been if more when will would who so no my what about up said out them then she many some time very into your good know could our see make than like him two how its way first after well new because these want give day most us work use year back three number people just place little only over think also great tell sentence while might where much before through right mean same another different small large early important question answer system practice learn write build clear careful useful student teacher library morning story idea language computer program future progress change".split(" "),
  hard: "algorithm architecture asynchronous benchmark boundary compiler concurrency cryptography database deterministic distributed abstraction implementation optimization latency protocol recursion resilient serialization transaction validation wavelength quantum morphology syntax theorem calculus topology inference probability hypothesis experiment empirical catalyst ecosystem equilibrium adjacent intricate meticulous counterintuitive ambiguous comprehensive infrastructure interoperability vulnerability instrumentation hexadecimal polynomial gradient repository dependency observability throughput semantics modularity authentication authorization encryption orchestration virtualization telemetry".split(" ")
};
let vocabularyPools = { ...fallbackVocabulary };

let currentDifficulty = "easy";
let practiceText = "";
let practiceMode = "time";
let wordCount = 25;
let durationChoice = "30";
let durationSeconds = 30;
let customDurationSeconds = 45;
let timeLimitSeconds = 5;
let punctuationEnabled = false;
let numbersEnabled = false;
let vocabularyReady = false;

// 2. PAGE ELEMENTS AND ATTEMPT STATE — IDs match index.html.
const passage = document.getElementById("passage");
const typingInput = document.getElementById("typing-input");
const elapsedTime = document.getElementById("elapsed-time");
const liveWpm = document.getElementById("live-wpm");
const liveAccuracy = document.getElementById("live-accuracy");
const liveErrors = document.getElementById("live-errors");
const liveStreak = document.getElementById("live-streak");
const resetButton = document.getElementById("reset-button");
const inputNotice = document.getElementById("input-notice");
const resultsPanel = document.getElementById("results-panel");
const resultsHeading = document.getElementById("results-heading");
const resultWpm = document.getElementById("result-wpm");
const resultAccuracy = document.getElementById("result-accuracy");
const resultStreak = document.getElementById("result-streak");
const resultErrorSummary = document.getElementById("result-error-summary");
const difficultySelect = document.getElementById("difficulty-select");
// Toolbar buttons share these small lists for clicks, disabled states, and selection.
const modeButtons = ["time", "words", "sentence"].map((value) => ({ value, element: document.getElementById("mode-" + value) }));
const durationButtons = ["15", "30", "60", "120", "custom"].map((value) => ({ value, element: document.getElementById("duration-" + value) }));
const wordCountButtons = [10, 25, 50, 100].map((value) => ({ value, element: document.getElementById("words-" + value) }));
const durationControl = document.getElementById("duration-control");
const wordCountControl = document.getElementById("word-count-control");
const modeDescription = document.getElementById("mode-description");
const timerLabel = document.getElementById("timer-label");
const attemptState = document.getElementById("attempt-state");
const liveStats = document.getElementById("live-stats");
const customDurationControl = document.getElementById("custom-duration-control");
const customDurationInput = document.getElementById("custom-duration-input");
const punctuationToggle = document.getElementById("punctuation-toggle");
const numbersToggle = document.getElementById("numbers-toggle");
const nextButton = document.getElementById("next-button");
const finishButton = document.getElementById("finish-button");
const resultsDetails = document.getElementById("results-details");
const accuracyMeterText = document.getElementById("accuracy-meter-text");
const accuracyMeterFill = document.getElementById("accuracy-meter-fill");
const wpmChart = document.getElementById("wpm-chart");
const resultMode = document.getElementById("result-mode");
const resultDifficulty = document.getElementById("result-difficulty");
const resultTimeLimit = document.getElementById("result-time-limit");
const resultElapsed = document.getElementById("result-elapsed");
const resultCompletion = document.getElementById("result-completion");

let typedText = "";
let startTime = null;
let timerId = null;
let finished = false;
let difficultyChanging = false;
// Keep insertions and deletions so corrected mistakes still count in results.
// Nothing is saved to a database in this version.
let inputEvents = [];
let currentResults = null;
let currentAttempt = null;
let currentAttemptSaved = false;

// 3. PASSAGE GENERATION — Next creates text; Reset leaves that text unchanged.
function chooseRandomPassage(level, mode = practiceMode) {
  if (mode === "time" || mode === "words") {
    let generated = generateWordPassage(level, mode === "words" ? wordCount : getTimeWordTarget());
    // Even if random selection repeats a whole passage, Next must change it.
    if (generated === practiceText) {
      const words = generated.split(" ");
      words[0] = vocabularyPools[level].find((word) => !words.slice(0, 3).includes(word)) || words[0];
      generated = words.join(" ");
    }
    return generated;
  }
  const pool = passagePools[level].map((text) => applyPassageOptions(text, level));
  const choices = pool.filter((text) => text !== practiceText);
  const source = choices.length > 0 ? choices : pool;
  return source[Math.floor(Math.random() * source.length)];
}

function applyPassageOptions(text, level) {
  let result = text;
  if (numbersEnabled && !/\d/.test(result)) {
    const numberSentences = { easy: "Try 7 words next.", medium: "A focused session lasts 12 minutes.", hard: "Record 42 observations, then compare 3 results." };
    result += " " + numberSentences[level];
  }
  if (!numbersEnabled) result = result.replace(/\d+(?:\.\d+)?/g, "").replace(/\s{2,}/g, " ").trim();
  if (!punctuationEnabled) result = result.replace(/[—–-]/g, " ").replace(/[.,!?;:()[\]{}"']/g, "").replace(/\s{2,}/g, " ").trim();
  if (punctuationEnabled && !/[.!?]$/.test(result)) result += ".";
  return result;
}

function getTimeWordTarget() {
  // 60 WPM is one word per second, so the initial passage follows the selected duration.
  return Math.max(1, Math.ceil(getActiveTimeLimit() * 60 / 60));
}

function getSentenceTimeLimit(text = practiceText) {
  return Math.max(5, Math.ceil(((text.length / 5) / 60) * 60));
}

function getActiveTimeLimit() {
  if (practiceMode === "words") return null; // Words mode ends at the final character.
  if (practiceMode !== "time") return getSentenceTimeLimit();
  return durationChoice === "custom"
    ? Math.max(5, Math.min(600, Number(customDurationInput.value) || 45))
    : durationSeconds;
}

function generateWordPassage(level, targetOverride = getTimeWordTarget(), previousWords = []) {
  const pool = vocabularyPools[level] && vocabularyPools[level].length
    ? vocabularyPools[level]
    : fallbackVocabulary[level];
  const selected = [];
  const recent = previousWords.slice(-2).map((word) => word.replace(/[,.!?;:]$/, ""));
  const target = Number(targetOverride);
  const numberSamples = ["7", "12", "24", "42", "100"];
  for (let index = 0; index < target; index++) {
    // A number appears even in the shortest, ten-word practice mode.
    const source = numbersEnabled && index % 9 === 4 ? numberSamples : pool;
    const available = source.filter((word) => !recent.includes(word));
    const choices = available.length ? available : source;
    let word = choices[Math.floor(Math.random() * choices.length)];
    recent.push(word);
    if (recent.length > 2) recent.shift();
    if (punctuationEnabled && index < target - 1 && (index + 1) % 8 === 0) word += ",";
    selected.push(word);
  }
  if (punctuationEnabled && selected.length > 0) {
    selected[selected.length - 1] = selected[selected.length - 1].replace(/[,.!?;:]?$/, ".");
  }
  return selected.join(" ");
}

function createPassage() {
  passage.textContent = "";
  appendPassageCharacters(0);
}

function appendPassageCharacters(startIndex) {
  for (let index = startIndex; index < practiceText.length; index++) {
    const span = document.createElement("span");
    span.textContent = practiceText[index];
    span.className = "character";
    passage.appendChild(span);
  }
}

function extendTimePassage() {
  const oldLength = practiceText.length;
  const extraWords = Math.max(10, Math.ceil(getActiveTimeLimit() / 2));
  const extension = generateWordPassage(currentDifficulty, extraWords, practiceText.split(/\s+/).slice(-2));
  practiceText += (practiceText ? " " : "") + extension;
  appendPassageCharacters(oldLength);
  updateDisplay();
}

function loadNewPassage(level = currentDifficulty, focus = true) {
  if (startTime !== null && !finished) return;
  currentDifficulty = level;
  difficultySelect.value = level;
  practiceText = chooseRandomPassage(level, practiceMode);
  createPassage();
  resetCurrentAttempt();
  if (focus) focusTypingArea();
}

function focusTypingArea() {
  typingInput.focus({ preventScroll: true });
}

// 4. RESET AND TIMER — reset only this session, never the saved history.
function resetCurrentAttempt() {
  clearInterval(timerId);
  timerId = null;
  startTime = null;
  typedText = "";
  passage.scrollTop = 0;
  inputEvents = [];
  finished = false;
  currentResults = null;
  currentAttempt = null;
  currentAttemptSaved = false;
  typingInput.disabled = false;
  finishButton.disabled = true;
  difficultySelect.disabled = false;
  customDurationInput.disabled = false;
  punctuationToggle.disabled = false;
  numbersToggle.disabled = false;
  nextButton.disabled = false;
  timeLimitSeconds = getActiveTimeLimit();
  elapsedTime.textContent = (timeLimitSeconds === null ? 0 : timeLimitSeconds) + " s";
  elapsedTime.classList.remove("warning");
  liveWpm.textContent = "0.0";
  liveAccuracy.textContent = "0.0%";
  liveErrors.textContent = "0";
  liveStreak.textContent = "0";
  inputNotice.textContent = "";
  resultsPanel.hidden = true;
  resultsDetails.hidden = true;
  resultWpm.textContent = "";
  resultAccuracy.textContent = "";
  resultStreak.textContent = "";
  resultErrorSummary.textContent = "";
  accuracyMeterText.textContent = "";
  accuracyMeterFill.style.width = "0%";
  wpmChart.textContent = "";
  resultMode.textContent = "";
  resultDifficulty.textContent = "";
  resultTimeLimit.textContent = "";
  resultElapsed.textContent = "";
  resultCompletion.textContent = "";
  updateDisplay();
}

function moveCaretToEnd() {
  const end = typingInput.value.length;
  if (typingInput.selectionStart !== end || typingInput.selectionEnd !== end) {
    typingInput.setSelectionRange(end, end);
  }
}

function updateTimer(elapsedMs = performance.now() - startTime) {
  const seconds = elapsedMs / 1000;
  const remaining = timeLimitSeconds === null ? seconds : Math.max(0, timeLimitSeconds - seconds);
  elapsedTime.textContent = remaining.toFixed(1) + " s";
  if (elapsedTime.classList && typeof elapsedTime.classList.toggle === "function") {
    elapsedTime.classList.toggle("warning", timeLimitSeconds !== null && remaining <= 5);
  } else if (elapsedTime.classList) {
    if (remaining <= 5 && typeof elapsedTime.classList.add === "function") elapsedTime.classList.add("warning");
    if (remaining > 5 && typeof elapsedTime.classList.remove === "function") elapsedTime.classList.remove("warning");
  }
  updateLiveStats(elapsedMs);
  if (timeLimitSeconds !== null && remaining <= 0 && !finished) finishPractice("time expired");
}

function updateToolbar(active) {
  for (const [buttons, selected] of [[modeButtons, practiceMode], [durationButtons, durationChoice], [wordCountButtons, wordCount]]) {
    for (const button of buttons) {
      button.element.disabled = active;
      button.element.setAttribute("aria-pressed", String(button.value === selected));
    }
  }
  durationControl.hidden = practiceMode !== "time";
  wordCountControl.hidden = practiceMode !== "words";
  customDurationControl.hidden = practiceMode !== "time" || durationChoice !== "custom";
  timerLabel.textContent = practiceMode === "words" ? "elapsed" : "remaining";
  modeDescription.textContent = practiceMode === "time"
    ? "Type until the clock runs out. Timing starts with your first character."
    : practiceMode === "words"
      ? `${wordCount} words. No time limit. The final character completes your test.`
      : "Original quotes & sentences. Finish the passage before its time limit.";
  attemptState.textContent = finished ? "complete" : active ? "typing" : "ready";
  liveStats.hidden = finished; // The completed attempt has its own results panel.
}

function startTimer() {
  if (startTime !== null) return;
  startTime = performance.now();
  finishButton.disabled = false;
  timerId = setInterval(updateTimer, 100);
}

// 5. LIVE FEEDBACK — compare each typed character with its expected character.
function updateDisplay() {
  typingInput.value = typedText;
  const activeTyping = startTime !== null && !finished;
  difficultySelect.disabled = activeTyping;
  customDurationInput.disabled = activeTyping;
  punctuationToggle.disabled = activeTyping;
  numbersToggle.disabled = activeTyping;
  updateToolbar(activeTyping);
  nextButton.disabled = activeTyping || difficultyChanging;
  finishButton.disabled = !activeTyping;

  for (let index = 0; index < practiceText.length; index++) {
    const span = passage.children[index];
    span.className = "character";
    if (index < typedText.length) {
      span.classList.add(typedText[index] === practiceText[index] ? "correct" : "incorrect");
    } else if (index === typedText.length && !finished) {
      span.classList.add("current");
    }
  }
  const currentCharacter = passage.children[typedText.length];
  if (activeTyping && currentCharacter && typeof currentCharacter.scrollIntoView === "function") {
    currentCharacter.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  updateLiveStats();
}

// Live cards reuse the same event rules as the final score, but only show
// progress for the current attempt. The saved result still comes from
// calculateResults() at completion.
function updateLiveStats(elapsedMs = startTime === null ? 0 : performance.now() - startTime) {
  if (!liveWpm) return;
  const live = calculateResults(practiceText, typedText, inputEvents, elapsedMs);
  const details = analyzeEntries(practiceText, inputEvents);
  liveWpm.textContent = elapsedMs < 1000 ? "0.0" : live.wpm.toFixed(1);
  liveAccuracy.textContent = inputEvents.some((event) => event.type === "insert") ? live.accuracy.toFixed(1) + "%" : "100.0%";
  liveErrors.textContent = String(details.incorrectEntries);
  liveStreak.textContent = String(details.currentStreak);
}

function recordEvent(type, character, index) {
  inputEvents.push({
    type: type,
    character: character,
    position: index,
    elapsedMs: performance.now() - startTime
  });
}

// 6. KEYBOARD INPUT — keep all edits at the end and record each entry.
// beforeinput lets us control edits BEFORE the hidden keyboard input changes.
// Only single-character typing and deleting the last character are accepted.
function handleTyping(event) {
  if (!event.cancelable) return; // The input listener below restores unsupported edits.
  event.preventDefault();
  if (finished) return;
  if (hasTimeExpired()) return;

  if (event.inputType === "deleteContentBackward") {
    handleBackspace();
  } else if (event.inputType === "insertText" && event.data && event.data.length === 1 && !event.isComposing) {
    if (practiceMode === "time" && typedText.length >= practiceText.length) extendTimePassage();
    if (typedText.length === practiceText.length) return;
    startTimer();
    recordEvent("insert", event.data, typedText.length);
    typedText += event.data;
    inputNotice.textContent = "";
    updateDisplay();
    if (practiceMode !== "time" && typedText.length === practiceText.length) finishPractice("passage completed");
  } else {
    inputNotice.textContent = "Type one character at a time using an English keyboard. Use Backspace to delete.";
  }
}

function handleBackspace() {
  if (finished || typedText.length === 0) return;
  if (hasTimeExpired()) return;
  const lastIndex = typedText.length - 1;
  recordEvent("backspace", typedText[lastIndex], lastIndex);
  typedText = typedText.slice(0, -1);
  inputNotice.textContent = "";
  updateDisplay();
}

// A suspended browser tab can delay timer ticks. Check the deadline before edits too.
function hasTimeExpired() {
  if (startTime !== null && timeLimitSeconds !== null && performance.now() - startTime >= timeLimitSeconds * 1000) {
    finishPractice("time expired");
    return true;
  }
  return false;
}

// 7. SCORE CALCULATIONS — independent of the page, so the rules can be tested.
// This function only calculates: it does not change the page or the attempt.
// Passing the data in makes the rules easy to test with a small example.
function calculateResults(expectedText, finalText, events, elapsedMs) {
  // WPM uses the FINAL text, so retyping a correct letter does not inflate it.
  let correctFinalCharacters = 0;
  for (let index = 0; index < finalText.length; index++) {
    if (finalText[index] === expectedText[index]) correctFinalCharacters++;
  }
  const elapsedMinutes = elapsedMs / 60000;
  const wpm = elapsedMinutes > 0 ? (correctFinalCharacters / 5) / elapsedMinutes : 0;

  const details = analyzeEntries(expectedText, events);
  const accuracy = details.totalEntries > 0 ? (details.correctEntries / details.totalEntries) * 100 : 0;

  return { wpm, accuracy, longestStreak: details.longestStreak, topLetters: details.topLetters };
}

function analyzeEntries(expectedText, events) {
  let totalEntries = 0;
  let correctEntries = 0;
  let incorrectEntries = 0;
  let currentStreak = 0;
  let longestStreak = 0;
  const characterMisses = {};

  for (const event of events) {
    if (event.type !== "insert") continue;
    totalEntries++;
    const expectedCharacter = expectedText[event.position] || "";
    if (event.character === expectedCharacter) {
      correctEntries++;
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      incorrectEntries++;
      currentStreak = 0;
      characterMisses[expectedCharacter] = (characterMisses[expectedCharacter] || 0) + 1;
    }
  }

  const characterErrors = Object.entries(characterMisses)
    .map(([character, count]) => ({ character, count }))
    .sort((a, b) => b.count - a.count || a.character.localeCompare(b.character));
  const letterMisses = {};
  for (const item of characterErrors) {
    if (/^[a-z]$/i.test(item.character)) {
      const letter = item.character.toLowerCase();
      letterMisses[letter] = (letterMisses[letter] || 0) + item.count;
    }
  }
  const topLetters = Object.entries(letterMisses)
    .map(([letter, count]) => ({ letter, count }))
    .sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter))
    .slice(0, 3);

  return { totalEntries, correctEntries, incorrectEntries, currentStreak, longestStreak, characterErrors, topLetters };
}

// 8. RESULTS AND SAVING — finishPractice() locks and saves an attempt once.
function createAttemptId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showResults(results) {
  resultWpm.textContent = results.wpm.toFixed(1);
  resultAccuracy.textContent = results.accuracy.toFixed(1) + "%";
  resultStreak.textContent = results.longestStreak + " characters";
  resultMode.textContent = currentAttempt ? getModeLabel(currentAttempt.mode) : "—";
  resultDifficulty.textContent = currentAttempt ? currentAttempt.difficulty : "—";
  resultTimeLimit.textContent = currentAttempt ? (currentAttempt.timeLimitSeconds === null ? "No limit" : `${currentAttempt.timeLimitSeconds} s`) : "—";
  resultElapsed.textContent = currentAttempt ? `${Number(currentAttempt.elapsedSeconds || 0).toFixed(1)} s` : "—";
  resultCompletion.textContent = currentAttempt ? `${currentAttempt.completionReason} (${Number(currentAttempt.completionPercentage || 0).toFixed(0)}%)` : "—";
  accuracyMeterText.textContent = results.accuracy.toFixed(1) + "%";
  accuracyMeterFill.style.width = Math.max(0, Math.min(100, results.accuracy)) + "%";
  const errorItems = results.topLetters || [];
  resultErrorSummary.textContent = errorItems.length === 0
    ? "No letter mistakes in this attempt."
    : "Most mistyped letters: " + errorItems.map((item) => `${item.letter} (${item.count})`).join(", ");
}

function renderWpmChart() {
  const attempts = getStoredAttempts().filter((attempt) => attempt.difficulty === currentDifficulty && attempt.mode === practiceMode);
  if (currentAttempt && !attempts.some((attempt) => attempt.id === currentAttempt.id)) {
    attempts.unshift(currentAttempt);
  }
  const recent = attempts.slice(0, 5).reverse();
  wpmChart.textContent = "";
  const maximum = Math.max(1, ...recent.map((attempt) => Number(attempt.wpm) || 0));

  for (let index = 0; index < recent.length; index++) {
    const attempt = recent[index];
    const wrap = document.createElement("div");
    wrap.className = "wpm-bar-wrap";
    const value = Number(attempt.wpm) || 0;
    const valueLabel = document.createElement("span");
    valueLabel.className = "wpm-value";
    valueLabel.textContent = value.toFixed(1);
    const bar = document.createElement("div");
    bar.className = "wpm-bar";
    bar.style.height = Math.max(3, (value / maximum) * 100) + "%";
    if (index === recent.length - 1) bar.classList.add("latest");
    const label = document.createElement("span");
    label.className = "wpm-label";
    label.textContent = index === recent.length - 1 ? "Latest" : String(index + 1);
    wrap.append(valueLabel, bar, label);
    wpmChart.appendChild(wrap);
  }
}

function finishPractice(reason = "manually finished") {
  if (finished || startTime === null) return;
  finished = true;
  // Capture time once so the timer and WPM use the same duration.
  const rawElapsedMs = performance.now() - startTime;
  const elapsedMs = timeLimitSeconds === null ? rawElapsedMs : Math.min(rawElapsedMs, timeLimitSeconds * 1000);
  if (timeLimitSeconds !== null && rawElapsedMs >= timeLimitSeconds * 1000) reason = "time expired";
  clearInterval(timerId);
  timerId = null;
  updateTimer(elapsedMs);
  typingInput.disabled = true;
  finishButton.disabled = true;
  difficultySelect.disabled = false;
  inputNotice.textContent = "";
  updateDisplay();
  const entryDetails = analyzeEntries(practiceText, inputEvents);
  currentResults = {
    ...calculateResults(practiceText, typedText, inputEvents, elapsedMs),
    characterErrors: entryDetails.characterErrors,
    correctEntries: entryDetails.correctEntries,
    incorrectEntries: entryDetails.incorrectEntries,
    totalEntries: entryDetails.totalEntries
  };
  currentAttempt = {
    id: createAttemptId(),
    date: new Date().toISOString(),
    mode: practiceMode,
    wordCount: practiceMode === "words" ? wordCount : null,
    initialWordCount: practiceText.trim() ? practiceText.trim().split(/\s+/).length : 0,
    punctuation: punctuationEnabled,
    numbers: numbersEnabled,
    difficulty: currentDifficulty,
    timeLimitSeconds: timeLimitSeconds,
    elapsedSeconds: elapsedMs / 1000,
    completionReason: reason,
    completionPercentage: practiceMode === "time"
      ? Math.min(100, elapsedMs / (timeLimitSeconds * 1000) * 100)
      : Math.min(100, typedText.length / practiceText.length * 100),
    durationMs: elapsedMs,
    wpm: currentResults.wpm,
    accuracy: currentResults.accuracy,
    correctEntries: currentResults.correctEntries,
    incorrectEntries: currentResults.incorrectEntries,
    totalEntries: currentResults.totalEntries,
    longestStreak: currentResults.longestStreak,
    letterErrors: currentResults.topLetters,
    characterErrors: currentResults.characterErrors
  };
  nextButton.disabled = false;
  currentAttemptSaved = saveAttempt(currentAttempt);
  if (!currentAttemptSaved) {
    inputNotice.textContent = "This result is shown, but browser storage is unavailable, so it could not be added to history.";
  }
  showResults(currentResults);
  renderWpmChart();
  resultsDetails.hidden = false;
  resultsPanel.hidden = false;
  if (typeof resultsPanel.scrollIntoView === "function") {
    resultsPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  resultsHeading.focus({ preventScroll: true });
}

function resetPractice() {
  resetCurrentAttempt();
  focusTypingArea();
}

// 9. LOCAL VOCABULARY — fetch reads this project’s JSON, not an online service.
async function loadVocabulary() {
  if (typeof fetch !== "function") return;
  try {
    const files = await Promise.all([
      fetch("data/easy-words.json"),
      fetch("data/medium-words.json"),
      fetch("data/hard-words.json")
    ]);
    if (files.some((response) => !response.ok)) throw new Error("Vocabulary file unavailable");
    const [easy, medium, hard] = await Promise.all(files.map((response) => response.json()));
    if (![easy, medium, hard].every((words) => Array.isArray(words) && words.length > 0)) {
      throw new Error("Vocabulary data is empty");
    }
    vocabularyPools = { easy, medium, hard };
    vocabularyReady = true;
    // Do not silently replace a passage the learner has already seen.
    // The loaded vocabulary is used on the next explicit mode change or Next.
  } catch (error) {
    vocabularyReady = false;
  }
}

// 10. EVENTS — connect the page controls to the functions above.
typingInput.addEventListener("beforeinput", handleTyping);
typingInput.addEventListener("input", () => {
  // Restore our tracked text if a browser attempts an unsupported edit.
  typingInput.value = typedText;
  moveCaretToEnd();
});

typingInput.addEventListener("keydown", (event) => {
  // Enter manually finishes after typing starts; it never inserts a newline.
  if (event.key === "Enter") {
    event.preventDefault();
    if (startTime !== null && !finished) {
      finishPractice("manually finished");
    } else {
      inputNotice.textContent = "Start typing before pressing Enter to finish.";
    }
    return;
  }
  // Handle Backspace here too, so Ctrl/Option+Backspace still removes just one character.
  if (event.key === "Backspace") {
    event.preventDefault();
    if (!finished) handleBackspace();
  }
  const navigationKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"];
  if (navigationKeys.includes(event.key)) {
    event.preventDefault();
    moveCaretToEnd();
  }
});

// Clicking, selecting, or returning to the input must not move editing into the middle.
typingInput.addEventListener("pointerup", moveCaretToEnd);
typingInput.addEventListener("select", moveCaretToEnd);
typingInput.addEventListener("focus", moveCaretToEnd);
passage.addEventListener("click", focusTypingArea);

for (const eventName of ["paste", "cut", "drop"]) {
  typingInput.addEventListener(eventName, (event) => {
    event.preventDefault();
    inputNotice.textContent = "Paste, cut, and drag-and-drop are disabled. Type characters and use Backspace to correct them.";
    moveCaretToEnd();
  });
}

resetButton.addEventListener("click", resetPractice);
finishButton.addEventListener("click", () => finishPractice("manually finished"));
difficultySelect.addEventListener("change", () => {
  if (!difficultySelect.disabled) {
    difficultyChanging = true;
    nextButton.disabled = true;
    loadNewPassage(difficultySelect.value, false);
    difficultyChanging = false;
    updateDisplay();
  }
});
for (const button of modeButtons) {
  button.element.addEventListener("click", () => {
    if (button.element.disabled || practiceMode === button.value) return;
    practiceMode = button.value;
    loadNewPassage(currentDifficulty, false);
  });
}
for (const button of durationButtons) {
  button.element.addEventListener("click", () => {
    if (button.element.disabled) return;
    durationChoice = button.value;
    if (durationChoice !== "custom") durationSeconds = Number(durationChoice);
    loadNewPassage(currentDifficulty, false);
    if (durationChoice === "custom") customDurationInput.focus();
  });
}
for (const button of wordCountButtons) {
  button.element.addEventListener("click", () => {
    if (button.element.disabled) return;
    wordCount = button.value;
    loadNewPassage(currentDifficulty, false);
  });
}
customDurationInput.addEventListener("change", () => {
  customDurationSeconds = Math.max(5, Math.min(600, Number(customDurationInput.value) || 45));
  customDurationInput.value = String(customDurationSeconds);
  if (practiceMode === "time" && durationChoice === "custom") loadNewPassage(currentDifficulty, false);
});
punctuationToggle.addEventListener("change", () => {
  punctuationEnabled = punctuationToggle.checked;
  loadNewPassage(currentDifficulty, false);
});
numbersToggle.addEventListener("change", () => {
  numbersEnabled = numbersToggle.checked;
  loadNewPassage(currentDifficulty, false);
});
nextButton.addEventListener("click", () => loadNewPassage(currentDifficulty));
// 11. STARTUP — prepare a passage; timing waits for the first character.
difficultySelect.value = currentDifficulty;
practiceText = chooseRandomPassage(currentDifficulty, practiceMode);
createPassage();
resetCurrentAttempt();
focusTypingArea();
loadVocabulary();
