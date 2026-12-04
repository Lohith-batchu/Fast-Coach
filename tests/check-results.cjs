// Run with Node. This tests the script without a browser or extra packages.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
class Element {
  constructor() { this.value = ''; this.children = []; this.disabled = false; this.hidden = true; this.listeners = {}; this.className = ''; this.textContent = ''; this.style = {}; this.classList = { add: name => { this.className += ' ' + name; }, remove: name => { this.className = this.className.replace(name, ''); } }; }
  append(...children) { this.children.push(...children); }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return this.text; }
  appendChild(child) { this.children.push(child); }
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  setAttribute() {}
  focus() {}
  fire(name, properties = {}) { const event = { cancelable: true, preventDefault() {}, ...properties }; for (const callback of this.listeners[name] || []) callback(event); }
}
const elements = {};
let now = 0;
const intervals = new Map();
let nextId = 1;
const context = vm.createContext({ document: { getElementById: id => elements[id] ??= new Element(), createElement: () => new Element() }, performance: { now: () => now }, setInterval: callback => { const id = nextId++; intervals.set(id, callback); return id; }, clearInterval: id => intervals.delete(id) });
// Replace the passage only in test memory, leaving the app unchanged.
const source = fs.readFileSync('script.js', 'utf8').replace(/let practiceText = .*?;/, 'let practiceText = "car";');
require('./load-shared.cjs')(context);
  vm.runInContext(source, context);
vm.runInContext('practiceMode = "words"; practiceText = "car"; createPassage(); resetCurrentAttempt();', context);
const run = code => vm.runInContext(code, context);
const input = elements['typing-input'];
const type = character => input.fire('beforeinput', { inputType: 'insertText', data: character });
const backspace = () => input.fire('keydown', { key: 'Backspace' });
const restart = elements['reset-button'];
assert.equal(elements['results-panel'].hidden, true);
assert.equal(elements['results-details'].hidden, true);
assert.equal(intervals.size, 0);
backspace(); assert.equal(intervals.size, 0);
type('c'); type('a'); now = 60000; type('t');
assert.equal(input.value, 'cat');
assert.equal(elements['results-panel'].hidden, false);
assert.equal(elements['results-details'].hidden, false, 'results appear automatically');

assert.equal(elements['result-accuracy'].textContent, '66.7%');
assert.equal(elements['result-streak'].textContent, '2 characters');
assert.equal(elements['result-wpm'].textContent, '0.4');
assert.match(elements['result-error-summary'].textContent, /r \(1\)/);
assert.equal(elements['results-panel'].hidden, false);
assert.equal(elements['wpm-chart'].children.length, 1, 'first attempt has one WPM bar');
assert.equal(elements['wpm-chart'].children[0].children[0].textContent, '0.4');
assert.match(elements['result-error-summary'].textContent, /r \(1\)/);
assert.equal(input.disabled, true);
assert.equal(intervals.size, 0);
assert.equal(elements['elapsed-time'].textContent, '60.0 s');
now += 5000;
type('x'); backspace();
assert.equal(input.value, 'cat');
assert.equal(elements['elapsed-time'].textContent, '60.0 s');
assert.equal(run('inputEvents.length'), 3);
restart.fire('click');
assert.equal(elements['results-panel'].hidden, true);
assert.equal(elements['result-error-summary'].textContent, '');
assert.equal(elements['result-wpm'].textContent, '');
assert.equal(elements['elapsed-time'].textContent, '0 s');
assert.equal(input.disabled, false);
assert.equal(run('inputEvents.length'), 0);
// Backspace does not reset a streak, even when deleting a correct character.
for (const c of 'ca') type(c);
backspace(); type('a'); type('r'); 
assert.equal(elements['result-streak'].textContent, '4 characters');
assert.equal(elements['result-accuracy'].textContent, '100.0%');
assert.equal(elements['result-wpm'].textContent, '0.0');
assert.equal(elements['result-error-summary'].textContent, 'No letter mistakes in this attempt.');
const calc = (passage, final, entries, duration) => {
  context.testArgs = [passage, final, entries, duration];
  return JSON.parse(JSON.stringify(run('calculateResults(...testArgs)')));
};
const entry = (position, character) => ({type: 'insert', position, character});
const result = calc('Rr .abcd', 'xxxxxxxx', [entry(0,'x'),entry(1,'x'),entry(2,'x'),entry(3,'x'),entry(4,'x'),entry(5,'x'),entry(6,'x'),entry(7,'x')],60000);
assert.deepEqual(result.topLetters, [{letter:'r',count:2},{letter:'a',count:1},{letter:'b',count:1}]);
assert.equal(result.accuracy, 0);
assert.equal(result.wpm, 0);
const punctuationOnly = calc('a .', 'axx', [entry(0,'a'),entry(1,'x'),entry(2,'x')],60000);
assert.ok(Math.abs(punctuationOnly.accuracy - 100/3) < 0.000001);
assert.deepEqual(punctuationOnly.topLetters, []);
assert.equal(punctuationOnly.wpm, 0.2);
const wrongCase = calc('R', 'r', [entry(0,'r')],60000);
assert.equal(wrongCase.accuracy, 0);
assert.deepEqual(wrongCase.topLetters, [{letter:'r',count:1}]);
assert.deepEqual(calc('', '', [], 0), {wpm:0, accuracy:0, longestStreak:0, topLetters:[]});
const corrected = calc('car', 'car', [entry(0,'c'), entry(1,'a'), entry(2,'t'), {type:'backspace',position:2,character:'t'}, entry(2,'r')], 60000);
assert.equal(corrected.accuracy, 75);
assert.equal(corrected.longestStreak, 2);
assert.equal(corrected.wpm, 0.6);
assert.deepEqual(corrected.topLetters, [{letter:'r',count:1}]);
console.log('PASS: verified car correction calculation = 75% accuracy, streak 2, r: 1 miss, WPM 0.6 at 60 seconds.');
console.log('PASS: zero-time/empty guards, final-text WPM, case grouping, punctuation exclusion, top-three ordering, streak across Backspace, Finish lock, frozen timer, no-mistakes message, Restart cleanup.');
