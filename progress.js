// HISTORY AND ANALYTICS
// 1. History cards  2. Data preparation  3. Charts  4. Page updates
// This file reads saved attempts. It never starts a test or changes a score.
const historyMessage = document.getElementById("history-message");
const attemptHistory = document.getElementById("attempt-history");
const clearHistoryButton = document.getElementById("clear-history-button");
const analyticsMessage = document.getElementById("analytics-message");
const analyticsContent = document.getElementById("analytics-content");

// 1. HISTORY CARDS — one card per attempt, in the order supplied by shared.js.
function renderHistory(attempts, message = "") {
  attemptHistory.textContent = "";
  clearHistoryButton.hidden = attempts.length === 0;
  historyMessage.textContent = message || (attempts.length ? "" : "No finished attempts yet. Complete a test to start your history.");
  historyMessage.hidden = historyMessage.textContent === "";

  for (const attempt of attempts) {
    const item = document.createElement("li");
    item.className = "attempt";
    const heading = document.createElement("div");
    const dateElement = document.createElement("p");
    dateElement.className = "attempt-date";
    dateElement.textContent = formatAttemptDate(attempt);
    const modeElement = document.createElement("p");
    modeElement.className = "attempt-mode";
    modeElement.textContent = `${getModeLabel(attempt.mode)} · ${getDifficultyLabel(attempt.difficulty)}`;
    heading.append(dateElement, modeElement);

    // A description list keeps each number beside its label, including on phones.
    const statsElement = document.createElement("dl");
    statsElement.className = "attempt-stats";
    const metrics = [
      ["WPM", attempt.wpm.toFixed(1)],
      ["Accuracy", attempt.accuracy.toFixed(1) + "%"],
      ["Best streak", String(attempt.longestStreak)]
    ];
    for (const [label, value] of metrics) {
      const metric = document.createElement("div");
      const term = document.createElement("dt");
      const number = document.createElement("dd");
      term.textContent = label;
      number.textContent = value;
      metric.append(term, number);
      statsElement.appendChild(metric);
    }
    const errors = getAttemptErrors(attempt).slice(0, 3);
    const errorsElement = document.createElement("p");
    errorsElement.className = "attempt-errors";
    errorsElement.textContent = errors.length === 0 ? "No character mistakes recorded"
      : "Mistakes: " + errors.map((error) => `${formatErrorCharacter(error.character)} (${error.count})`).join(", ");
    item.append(heading, statsElement, errorsElement);
    attemptHistory.appendChild(item);
  }
}

// 2. DATA PREPARATION — sort dates and total mistakes without changing storage.
function buildAnalytics(attempts) {
  const chronological = attempts.filter((attempt) => Number.isFinite(getAttemptTime(attempt))).slice()
    .sort((a, b) => getAttemptTime(b) - getAttemptTime(a)).reverse();
  const misses = new Map();
  for (const attempt of attempts) {
    for (const error of getAttemptErrors(attempt)) {
      const character = error.character.toLowerCase();
      misses.set(character, (misses.get(character) || 0) + error.count);
    }
  }
  const characters = Array.from(misses, ([character, count]) => ({ character, count }))
    .sort((a, b) => b.count - a.count || a.character.localeCompare(b.character));
  return { chronological, characters, undated: attempts.length - chronological.length };
}

// 3. CHARTS — each bar height is the saved value divided by the chart scale.
function renderTrendChart(id, attempts, metric, unit, maximum = null) {
  const chart = document.getElementById(id);
  chart.textContent = "";
  chart.setAttribute("aria-label", `${unit} across ${attempts.length} ${attempts.length === 1 ? "attempt" : "attempts"}, oldest to newest. Exact values are in the table below.`);
  if (!attempts.length) {
    const empty = document.createElement("p");
    empty.className = "help";
    empty.textContent = "No dated attempts available to plot.";
    chart.appendChild(empty);
    return;
  }
  const scale = maximum || attempts.reduce((largest, attempt) => Math.max(largest, attempt[metric]), 1);
  attempts.forEach((attempt, index) => {
    const value = attempt[metric];
    const label = metric === "longestStreak" ? String(value) : value.toFixed(1);
    const column = document.createElement("div");
    column.className = "trend-column";
    column.title = `Attempt ${index + 1} · ${formatAttemptDate(attempt)} · ${label} ${unit}`;
    const valueLabel = document.createElement("span");
    valueLabel.className = "trend-value";
    valueLabel.textContent = label + (metric === "accuracy" ? "%" : "");
    const barSpace = document.createElement("div");
    barSpace.className = "trend-bar-space";
    const bar = document.createElement("div");
    bar.className = "trend-bar" + (index === attempts.length - 1 ? " latest" : "");
    bar.style.height = (value / scale) * 100 + "%";
    barSpace.appendChild(bar);
    const number = document.createElement("span");
    number.className = "trend-label";
    number.textContent = "#" + (index + 1);
    column.append(valueLabel, barSpace, number);
    chart.appendChild(column);
  });
}

function renderCharacterChart(characters) {
  const chart = document.getElementById("character-chart");
  chart.textContent = "";
  if (!characters.length) {
    const empty = document.createElement("p");
    empty.className = "help";
    empty.textContent = "No character mistakes recorded in your saved attempts.";
    chart.appendChild(empty);
    return;
  }
  const maximum = characters[0].count;
  for (const error of characters.slice(0, 10)) {
    const row = document.createElement("div");
    row.className = "character-row";
    const label = document.createElement("span");
    label.textContent = formatErrorCharacter(error.character);
    const track = document.createElement("div");
    track.className = "character-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "character-fill";
    fill.style.width = (error.count / maximum) * 100 + "%";
    track.appendChild(fill);
    const count = document.createElement("span");
    count.textContent = String(error.count);
    row.append(label, track, count);
    chart.appendChild(row);
  }
}

// 4. PAGE UPDATES — use the same data for charts and their accessible table.
function renderAnalytics(attempts, message = "") {
  analyticsMessage.textContent = message || (attempts.length ? "" : "No analytics yet. Finish a test to see your progress.");
  analyticsMessage.hidden = analyticsMessage.textContent === "";
  analyticsContent.hidden = attempts.length === 0;
  const data = buildAnalytics(attempts);
  document.getElementById("analytics-summary").textContent = `${attempts.length} completed ${attempts.length === 1 ? "attempt" : "attempts"} · Oldest → newest · The latest bar is highlighted.`;
  document.getElementById("trend-note").textContent = data.undated
    ? `${data.undated} older ${data.undated === 1 ? "attempt has" : "attempts have"} no valid date and cannot be placed on the progress charts. Their recorded errors are still included.`
    : "Each numbered bar is one attempt. Scroll a chart to explore a longer history.";
  renderTrendChart("wpm-trend", data.chronological, "wpm", "WPM");
  renderTrendChart("accuracy-trend", data.chronological, "accuracy", "accuracy (%)", 100);
  renderTrendChart("streak-trend", data.chronological, "longestStreak", "correct characters");
  renderCharacterChart(data.characters);
  document.getElementById("legacy-errors-note").hidden = !attempts.some((attempt) => !Array.isArray(attempt.characterErrors) && Array.isArray(attempt.letterErrors));
  const table = document.getElementById("analytics-table-body");
  table.textContent = "";
  data.chronological.forEach((attempt, index) => {
    const row = document.createElement("tr");
    for (const value of [index + 1, formatAttemptDate(attempt), getModeLabel(attempt.mode), getDifficultyLabel(attempt.difficulty), attempt.wpm.toFixed(1), attempt.accuracy.toFixed(1) + "%", attempt.longestStreak]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    }
    table.appendChild(row);
  });
}

function refreshProgress() {
  const { attempts, message } = readAttemptHistory();
  if (attemptHistory) renderHistory(attempts, message);
  if (analyticsContent) renderAnalytics(attempts, message);
}

if (clearHistoryButton) {
  clearHistoryButton.addEventListener("click", () => {
    if (!window.confirm("Clear all saved typing attempts?")) return;
    if (!clearSavedHistory()) {
      historyMessage.textContent = "Browser storage is unavailable, so history could not be cleared.";
      historyMessage.hidden = false;
    }
  });
}
// Save/clear updates the current page; storage events update other open tabs.
window.addEventListener(HISTORY_CHANGED_EVENT, refreshProgress);
window.addEventListener("pageshow", refreshProgress);
refreshProgress();
