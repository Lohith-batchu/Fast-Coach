// Dependency-free regression checks. Run: node tests/check-dashboard.cjs
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('script.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]));

function makeApp(storageData = {}, blocked = false) {
  let now = 0;
  let writes = 0;
  let focus = null;
  const timers = new Set();
  const elements = {};
  class Element {
    constructor(id) {
      this.id = id;
      this.value = id === 'custom-duration-input' ? '45' : '';
      this.children = [];
      this.className = '';
      this.attributes = {};
      this.listeners = {};
      this.style = {};
      this.disabled = false;
      this.hidden = false;
      this.checked = false;
      this.classList = {
        add: name => { if (!this.className.split(' ').includes(name)) this.className += ' ' + name; },
        remove: name => { this.className = this.className.split(' ').filter(item => item !== name).join(' '); },
        toggle: (name, on) => on ? this.classList.add(name) : this.classList.remove(name)
      };
    }
    set textContent(value) { this.text = String(value); this.children = []; }
    get textContent() { return this.children.length ? this.children.map(child => child.textContent).join('') : this.text || ''; }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.children.push(child); }
    setAttribute(name, value) { this.attributes[name] = value; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
    focus() { focus = this.id; }
    scrollIntoView() {}
    addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
    fire(name, properties = {}) {
      if (name === 'click' && this.disabled) return;
      const event = { cancelable: true, preventDefault() { this.prevented = true; }, ...properties };
      for (const fn of this.listeners[name] || []) fn(event);
      return event;
    }
  }
  const storage = {
    getItem(key) { if (blocked) throw Error('blocked'); return storageData[key] ?? null; },
    setItem(key, value) { if (blocked) throw Error('blocked'); storageData[key] = value; writes++; },
    removeItem(key) { delete storageData[key]; }
  };
  const context = vm.createContext({
    document: {
      body: { dataset: {} },
      getElementById(id) { assert.ok(ids.has(id), `missing HTML id: ${id}`); return elements[id] ??= new Element(id); },
      createElement: () => new Element()
    },
    window: { localStorage: storage },
    performance: { now: () => now },
    setInterval(fn) { timers.add(fn); return fn; },
    clearInterval(fn) { timers.delete(fn); },
    console
  });
  require('./load-shared.cjs')(context);
  vm.runInContext(source, context);
  const run = code => vm.runInContext(code, context);
  const type = text => { for (const data of text) elements['typing-input'].fire('beforeinput', { inputType: 'insertText', data }); };
  const click = id => elements[id].fire('click');
  return { run, type, click, elements, timers, storageData, get writes() { return writes; }, get focus() { return focus; }, setTime(value) { now = value; }, tick() { for (const fn of [...timers]) fn(); } };
}

const app = makeApp();
assert.equal(app.run('practiceMode'), 'time');
assert.equal(app.elements['elapsed-time'].textContent, '30 s');
assert.equal(app.timers.size, 0);
// Use the actual local JSON datasets, not just the fallback words.
for (const level of ['easy', 'medium', 'hard']) {
  app.run(`vocabularyPools.${level} = ${fs.readFileSync(`data/${level}-words.json`, 'utf8')}`);
}
let matrixCases = 0;
for (const level of ['easy', 'medium', 'hard']) {
  for (const mode of ['time', 'words', 'sentence']) {
    for (const punctuation of [false, true]) {
      for (const numbers of [false, true]) {
        app.run(`resetCurrentAttempt(); practiceMode = '${mode}'; punctuationEnabled = ${punctuation}; numbersEnabled = ${numbers}; durationChoice = '15'; durationSeconds = 15; wordCount = 10; loadNewPassage('${level}', false);`);
        const text = app.run('practiceText');
        assert.equal(/\d/.test(text), numbers, `${level}/${mode}: numbers`);
        assert.equal(/[.,!?;:()[\]{}—–-]/.test(text), punctuation, `${level}/${mode}: punctuation`);
        assert.equal(app.elements['passage'].textContent, text);
        assert.equal(app.run('timeLimitSeconds'), mode === 'words' ? null : mode === 'time' ? 15 : Math.max(5, Math.ceil(text.length / 5)));
        app.click('reset-button');
        assert.equal(app.run('practiceText'), text, 'Reset preserves exact passage');
        app.click('next-button');
        assert.notEqual(app.run('practiceText'), text, 'Next changes passage');
        const fresh = app.run('practiceText');
        app.type(fresh[0]);
        assert.match(app.elements['passage'].children[0].className, /correct/);
        assert.match(app.elements['passage'].children[1].className, /current/);
        for (const id of ['next-button', 'difficulty-select', 'punctuation-toggle', 'numbers-toggle', 'mode-time', 'mode-words', 'mode-sentence', 'duration-15', 'words-10']) assert.equal(app.elements[id].disabled, true, id);
        app.click('mode-words'); app.click('next-button');
        assert.equal(app.run('practiceText'), fresh, 'active test is stable');
        app.click('reset-button');
        assert.equal(app.timers.size, 0);
        matrixCases++;
      }
    }
  }
}
assert.equal(matrixCases, 36);
app.click('mode-words');
for (const count of [10, 25, 50, 100]) {
  app.click('words-' + count);
  assert.equal(app.run('practiceText.split(/\\s+/).length'), count);
  assert.equal(app.elements['words-' + count].attributes['aria-pressed'], 'true');
}
// Force random selection to the same value to verify repetition safeguards.
app.run('Math.random = () => 0; punctuationEnabled = true; numbersEnabled = true; loadNewPassage();');
let previous = app.run('practiceText');
app.click('next-button');
assert.notEqual(app.run('practiceText'), previous);
const words = app.run('practiceText').split(/\s+/).map(word => word.replace(/[,.!?;:]$/, ''));
words.forEach((word, i) => { if (i > 0) assert.notEqual(word, words[i - 1]); if (i > 1) assert.notEqual(word, words[i - 2]); });

const score = makeApp();
score.run('practiceMode = "words"; practiceText = "car."; createPassage(); resetCurrentAttempt();');
score.type('cat');
assert.match(score.elements['passage'].children[2].className, /incorrect/);
score.elements['typing-input'].fire('keydown', { key: 'Backspace' });
assert.match(score.elements['passage'].children[2].className, /current/);
score.type('r');
assert.equal(score.run('finished'), false, 'length minus one remains active');
score.setTime(60000);
score.type(','); // Wrong final punctuation still completes and records the mistake.
assert.equal(score.run('finished'), true);
assert.equal(score.run('currentResults.accuracy'), 60);
assert.equal(score.run('currentResults.wpm'), 0.6);
assert.equal(score.run('currentResults.longestStreak'), 2);
assert.equal(score.run('currentResults.characterErrors.find(e => e.character === ".").count'), 1);
assert.equal(score.writes, 1);
assert.equal(score.elements['results-details'].hidden, false, 'completion shows results immediately');
assert.equal(score.elements['live-stats'].hidden, true);
assert.equal(score.elements['result-wpm'].textContent, '0.6');
assert.equal(score.run('getStoredAttempts().length'), 1);
assert.equal(score.focus, 'results-heading');
score.run('finishPractice()');
assert.equal(score.writes, 1, 'finishing twice does not save twice');
assert.equal(score.elements['result-wpm'].textContent, '0.6');
assert.equal(score.elements['result-accuracy'].textContent, '60.0%');
assert.equal(score.elements['wpm-chart'].children[0].children[0].textContent, '0.6');
assert.equal(score.focus, 'results-heading');
const refreshed = makeApp(score.storageData);
assert.equal(refreshed.run('getStoredAttempts().length'), 1);
assert.equal(refreshed.run('getStoredAttempts()[0].wpm'), 0.6);
score.click('reset-button');
assert.equal(score.run('practiceText'), 'car.');
assert.equal(score.elements['results-panel'].hidden, true);
assert.equal(score.writes, 1);
score.setTime(70000); score.type('car'); score.setTime(73000); score.type('.');
assert.equal(score.run('currentResults.accuracy'), 100);
assert.equal(score.run('currentResults.longestStreak'), 4);
assert.equal(score.run('currentResults.wpm'), 16);
assert.equal(score.writes, 2);

const timed = makeApp();
timed.click('duration-custom');
timed.elements['custom-duration-input'].value = '2';
timed.elements['custom-duration-input'].fire('change');
assert.equal(timed.run('timeLimitSeconds'), 5);
timed.elements['custom-duration-input'].value = '601';
timed.elements['custom-duration-input'].fire('change');
assert.equal(timed.run('timeLimitSeconds'), 600);
timed.click('duration-15');
timed.type(timed.run('practiceText[0]'));
timed.setTime(16000); timed.type('x');
assert.equal(timed.run('typedText.length'), 1, 'late keystroke is rejected even before a delayed timer tick');
assert.equal(timed.run('currentAttempt.elapsedSeconds'), 15, 'timeout WPM uses selected duration');
assert.equal(timed.run('currentAttempt.completionPercentage'), 100);
assert.equal(timed.writes, 1);
timed.tick(); assert.equal(timed.writes, 1);
const invalid = makeApp({ typingCoachAttempts: 'not json' });
assert.equal(invalid.run('getStoredAttempts().length'), 0);
const blocked = makeApp({}, true);
blocked.type('a'); blocked.click('finish-button');
assert.equal(blocked.elements['results-details'].hidden, false);
assert.match(blocked.elements['input-notice'].textContent, /storage is unavailable/);
console.log('PASS: 36 difficulty/mode/punctuation/numbers combinations; all four word counts; active-control locks; Reset/Next; deterministic repetition avoidance.');
console.log('PASS: immediate feedback, Backspace, wrong-final-character auto-submit, correct final character, WPM/accuracy/streak, automatic results, one save, chart values, refresh, blocked storage.');
console.log('PASS: custom time bounds, late-event deadline protection, exact timeout duration, and every JavaScript element ID exists in HTML.');
