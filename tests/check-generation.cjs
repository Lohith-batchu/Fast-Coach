// Checks the local vocabulary sizes and the offline passage generator.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

class Element {
  constructor() { this.value = ""; this.children = []; this.hidden = false; this.disabled = false; this.listeners = {}; this.className = ""; this.textContent = ""; this.style = {}; this.classList = { add() {}, remove() {} }; }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  append(...children) { this.children.push(...children); }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return this.text; }
  appendChild(child) { this.children.push(child); }
  focus() {}
  setSelectionRange() {}
  setAttribute() {}
}

const elements = {};
const context = vm.createContext({
  document: { getElementById: id => elements[id] ??= new Element(), createElement: () => new Element() },
  window: { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } },
  performance: { now: () => 0 },
  setInterval: () => 1,
  clearInterval() {},
  console
});
require('./load-shared.cjs')(context);
vm.runInContext(fs.readFileSync("script.js", "utf8"), context);

const pools = {
  easy: JSON.parse(fs.readFileSync("data/easy-words.json", "utf8")),
  medium: JSON.parse(fs.readFileSync("data/medium-words.json", "utf8")),
  hard: JSON.parse(fs.readFileSync("data/hard-words.json", "utf8"))
};
context.testPools = pools;
vm.runInContext("vocabularyPools = testPools; practiceMode = 'time'; durationSeconds = 25; punctuationEnabled = true; numbersEnabled = true;", context);

assert.equal(pools.easy.length, 200);
assert.equal(pools.medium.length, 1000);
assert.equal(pools.hard.length, 5000);

const generated = vm.runInContext("generateWordPassage('medium', 25)", context);
const words = generated.split(/\s+/);
assert.equal(words.length, 25);
assert.match(generated, /\d/);
assert.match(generated, /[,.]$/);
for (let index = 1; index < words.length; index++) {
  const current = words[index].replace(/[,.!?;:]$/, "");
  const previous = words[index - 1].replace(/[,.!?;:]$/, "");
  assert.notEqual(current, previous, "generator should avoid immediate repeats");
  if (index > 1) assert.notEqual(current, words[index - 2].replace(/[,.!?;:]$/, ""), "generator should avoid two-step repeats");
}

vm.runInContext("punctuationEnabled = false; numbersEnabled = false;", context);
const longGenerated = vm.runInContext("generateWordPassage('hard', 100)", context);
assert.equal(longGenerated.split(/\s+/).length, 100);
assert.doesNotMatch(longGenerated, /[,.!?;:]/);
assert.doesNotMatch(longGenerated, /\d/);

vm.runInContext("practiceMode = 'sentence'; practiceText = passagePools.easy[0];", context);
const currentSentence = vm.runInContext("practiceText", context);
assert.notEqual(vm.runInContext("chooseRandomPassage('easy', 'sentence')", context), currentSentence);
vm.runInContext("punctuationEnabled = false; numbersEnabled = false;", context);
const plainSentence = vm.runInContext("applyPassageOptions('Read 7 pages, then pause.', 'easy')", context);
assert.doesNotMatch(plainSentence, /[.,]/);
assert.doesNotMatch(plainSentence, /\d/);
vm.runInContext("punctuationEnabled = true; numbersEnabled = true;", context);
const configuredSentence = vm.runInContext("applyPassageOptions('Read pages then pause', 'medium')", context);
assert.match(configuredSentence, /[.!?]/);
assert.match(configuredSentence, /\d/);
console.log("PASS: local vocabulary counts, word modes, optional punctuation/numbers, repeat avoidance, and sentence-mode selection.");
