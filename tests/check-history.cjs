const assert = require('node:assert/strict');
const { createPage, makeStorage } = require('./page-fixture.cjs');
const storage = makeStorage();
const practice = createPage('index.html', storage);
const history = createPage('history.html', storage);
const analytics = createPage('analytics.html', storage);
assert.equal(practice.ids.has('history'), false, 'history has its own page');
assert.equal(practice.ids.has('show-results-button'), false, 'no reveal button');
assert.equal(practice.ids.has('results-preview'), false, 'no hidden preview');
for (const page of [practice, history, analytics]) {
  const links = [...page.html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
  for (const link of links) assert.match(link[0], /target="_self"/, link[0]);
  for (const filename of ['index.html', 'history.html', 'analytics.html']) assert.ok(links.some(link => link[1] === filename), `navigation to ${filename}`);
}
practice.run('practiceMode = "sentence"; practiceText = "car"; createPassage(); resetCurrentAttempt();');
practice.elements['typing-input'].fire('keydown', { key: 'Enter' });
assert.equal(storage.writes, 0, 'Enter before typing does not save');
practice.type('ca'); practice.setNow(2000); practice.type('t');
assert.equal(practice.elements['results-details'].hidden, false);
assert.equal(practice.elements['result-accuracy'].textContent, '66.7%');
assert.equal(practice.focused, 'results-heading');
assert.equal(practice.timers.size, 0);
assert.equal(practice.elements['typing-input'].disabled, true);
assert.equal(storage.writes, 1);
assert.equal(history.elements['attempt-history'].children.length, 1, 'open history updates on save');
assert.equal(analytics.elements['wpm-trend'].children.length, 1, 'open analytics updates on save');
practice.elements['typing-input'].fire('keydown', { key: 'Enter' });
practice.run('finishPractice()');
assert.equal(storage.writes, 1, 'repeated finish saves once');
practice.click('reset-button');
assert.equal(practice.run('practiceText'), 'car');
assert.equal(practice.elements['results-panel'].hidden, true);
assert.equal(storage.writes, 1);
practice.type('c'); practice.setNow(3000); practice.click('finish-button');
assert.equal(storage.writes, 2, 'manual finish saves once');
assert.equal(practice.elements['results-details'].hidden, false);
assert.equal(createPage('history.html', storage).elements['attempt-history'].children.length, 2, 'refresh preserves history');
practice.click('next-button');
assert.notEqual(practice.run('practiceText'), 'car');
assert.equal(practice.elements['results-panel'].hidden, true);

history.window.confirm = () => false;
history.click('clear-history-button');
assert.equal(history.elements['attempt-history'].children.length, 2, 'cancel keeps history');
history.window.confirm = () => true;
storage.blockRemove = true;
history.click('clear-history-button');
assert.match(history.elements['history-message'].textContent, /could not be cleared/);
assert.equal(history.elements['attempt-history'].children.length, 2);
storage.blockRemove = false;
history.click('clear-history-button');
assert.equal(history.elements['attempt-history'].children.length, 0);
assert.equal(analytics.elements['analytics-content'].hidden, true, 'clear updates open analytics');
assert.equal(analytics.elements['wpm-trend'].children[0].textContent, 'No dated attempts available to plot.');
assert.match(analytics.elements['analytics-message'].textContent, /No analytics yet/);
assert.equal(storage.data.typingCoachAttempts, undefined);

const legacy = makeStorage({ typingCoachAttempts: JSON.stringify([
  { date: '2026-01-01T12:00:00Z', wpm: 10, accuracy: 90, longestStreak: 4, letterErrors: [{ letter: 'r', count: 2 }] },
  { date: '2026-01-03T12:00:00Z', mode: 'words', difficulty: 'hard', wpm: 20, accuracy: 95, longestStreak: 12, characterErrors: [] }
]) });
const older = createPage('history.html', legacy);
assert.match(older.elements['attempt-history'].children[0].textContent, /Words · Hard.*20.0/);
assert.match(older.elements['attempt-history'].children[1].textContent, /Older attempt.*10.0/);
assert.match(older.elements['attempt-history'].children[1].textContent, /r \(2\)/);
for (const invalid of ['bad JSON', '{}', '[null,4,{}]']) {
  const page = createPage('history.html', makeStorage({ typingCoachAttempts: invalid }));
  assert.equal(page.elements['attempt-history'].children.length, 0);
  assert.ok(page.elements['history-message'].textContent.length > 0);
}
const blockedStorage = makeStorage(); blockedStorage.blockRead = true; blockedStorage.blockWrite = true;
const blocked = createPage('index.html', blockedStorage);
blocked.type('a'); blocked.click('finish-button');
assert.equal(blocked.elements['results-details'].hidden, false);
assert.match(blocked.elements['input-notice'].textContent, /storage is unavailable/);
assert.match(createPage('history.html', blockedStorage).elements['history-message'].textContent, /storage is unavailable/);
console.log('PASS: same-tab page links, automatic/manual results, one-save guard, Reset/Next, saved history and legacy data, newest-first order, clear/cancel/failure, live updates, corrupt and unavailable storage.');
