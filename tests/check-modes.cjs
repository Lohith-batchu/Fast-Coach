const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

class Element {
  constructor() { this.value = ''; this.children = []; this.disabled = false; this.hidden = true; this.listeners = {}; this.className = ''; this.textContent = ''; this.style = {}; this.classList = { add() {}, remove() {}, toggle() {} }; }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  append(...children) { this.children.push(...children); }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return this.text; }
  appendChild(child) { this.children.push(child); }
  setSelectionRange() {}
  setAttribute() {}
  focus() {}
  fire(name, properties = {}) { const event = { cancelable: true, preventDefault() {}, ...properties }; for (const callback of this.listeners[name] || []) callback(event); }
}

const elements = {};
const saved = {};
let now = 0;
const timers = new Map();
let timerId = 1;
const context = vm.createContext({
  document: { getElementById: id => elements[id] ??= new Element(), createElement: () => new Element() },
  window: { localStorage: { getItem: key => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; }, removeItem: key => delete saved[key] } },
  performance: { now: () => now },
  setInterval: callback => { const id = timerId++; timers.set(id, callback); return id; },
  clearInterval: id => timers.delete(id),
  console
});
require('./load-shared.cjs')(context);
vm.runInContext(fs.readFileSync('script.js', 'utf8'), context);
const run = code => vm.runInContext(code, context);
const input = elements['typing-input'];

run("practiceMode = 'time'; punctuationEnabled = false; numbersEnabled = false;");
for (const duration of [15, 30, 60, 120]) {
  run(`durationSeconds = ${duration}; practiceText = chooseRandomPassage('easy', 'time'); createPassage(); updateDisplay();`);
  assert.equal(run("practiceText.trim().split(/\\s+/).length"), duration);
  assert.equal(run('getActiveTimeLimit()'), duration);
}
run("durationChoice = 'custom'; customDurationInput.value = '2';");
assert.equal(run('getActiveTimeLimit()'), 5, 'custom duration has a five-second minimum');
run("customDurationInput.value = '601';");
assert.equal(run('getActiveTimeLimit()'), 600, 'custom duration has a ten-minute maximum');

run("practiceText = 'a'; createPassage(); resetCurrentAttempt(); practiceMode = 'time'; timeLimitSeconds = 15; updateDisplay();");
input.fire('beforeinput', { inputType: 'insertText', data: 'a' });
assert.equal(run('finished'), false, 'Time Mode does not finish at passage end');
input.fire('beforeinput', { inputType: 'insertText', data: 'b' });
assert.equal(run('typedText'), 'ab');
assert.ok(run('practiceText.length') > 1, 'Time Mode extends the passage when needed');

now = 16000;
for (const callback of timers.values()) callback();
assert.equal(run('finished'), true, 'Time Mode finishes at timeout');
assert.equal(JSON.parse(saved.typingCoachAttempts).length, 1);
assert.equal(JSON.parse(saved.typingCoachAttempts)[0].completionReason, 'time expired');

run("practiceMode = 'sentence'; practiceText = 'a'; createPassage(); resetCurrentAttempt(); practiceMode = 'sentence'; practiceText = 'a'; timeLimitSeconds = 5; createPassage(); updateDisplay();");
input.fire('beforeinput', { inputType: 'insertText', data: 'a' });
assert.equal(run('finished'), true, 'Sentence Mode finishes at the final character');
assert.equal(JSON.parse(saved.typingCoachAttempts).length, 2);
console.log('PASS: Time/Sentence modes, duration sizing, dynamic extension, timeout completion, and sentence completion.');
