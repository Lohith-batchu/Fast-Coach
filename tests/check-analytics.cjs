const assert = require('node:assert/strict');
const { createPage, makeStorage } = require('./page-fixture.cjs');
const attempts = [
  { date: '2026-01-02T12:00:00Z', wpm: 20, accuracy: 75, longestStreak: 6, letterErrors: [{letter:'r',count:1},{letter:'a',count:2}] },
  { date: '2026-01-03T12:00:00Z', wpm: 30, accuracy: 100, longestStreak: 12, characterErrors: [], letterErrors: [{letter:'r',count:99}] },
  { date: '2026-01-01T12:00:00Z', wpm: 10, accuracy: 50, longestStreak: 3, characterErrors: [{character:'R',count:2},{character:'.',count:1}] },
  { wpm: 0, accuracy: 0, longestStreak: 0, characterErrors: [{character:' ',count:2},null,{character:'x',count:-2}] },
  { date: '2026-01-04T12:00:00Z', wpm: null, accuracy: 150, longestStreak: -1 }
];
const storage = makeStorage({ typingCoachAttempts: JSON.stringify(attempts) });
const analytics = createPage('analytics.html', storage);
const data = JSON.parse(analytics.run('JSON.stringify(buildAnalytics(getStoredAttempts()))'));
assert.deepEqual(data.chronological.map(a => a.wpm), [10,20,30]);
assert.deepEqual(data.characters, [{character:'r',count:3},{character:' ',count:2},{character:'a',count:2},{character:'.',count:1}]);
assert.equal(data.undated, 1);
assert.match(analytics.elements['analytics-message'].textContent, /invalid saved entries/);
assert.match(analytics.elements['trend-note'].textContent, /1 older attempt/);
assert.equal(analytics.elements['legacy-errors-note'].hidden, false);
const values = id => analytics.elements[id].children.map(col => col.children[0].textContent);
assert.deepEqual(values('wpm-trend'), ['10.0','20.0','30.0']);
assert.deepEqual(values('accuracy-trend'), ['50.0%','75.0%','100.0%']);
assert.deepEqual(values('streak-trend'), ['3','6','12']);
assert.equal(analytics.elements['accuracy-trend'].children[0].children[1].children[0].style.height, '50%');
assert.equal(analytics.elements['streak-trend'].children[0].children[1].children[0].style.height, '25%');
assert.equal(analytics.elements['wpm-trend'].children[2].children[1].children[0].className, 'trend-bar latest');
assert.equal(analytics.elements['analytics-table-body'].children.length, 3);
assert.equal(analytics.elements['analytics-table-body'].children[1].children[5].textContent, '75.0%');
assert.equal(storage.writes, 0, 'reading analytics never rewrites history');
// A save from another page updates the already-open graphs through storage events.
const practice = createPage('index.html', storage);
practice.run(`saveAttempt(${JSON.stringify({id:'fresh',date:'2026-01-05T12:00:00Z',wpm:40,accuracy:80,longestStreak:9,characterErrors:[{character:'r',count:4}]})})`);
assert.deepEqual(values('wpm-trend'), ['10.0','20.0','30.0','40.0']);
assert.equal(analytics.elements['character-chart'].children[0].children[2].textContent, '7');
// Back/Forward cache refreshes from storage even if a storage event was missed.
storage.data.typingCoachAttempts = JSON.stringify([{date:'2026-02-01T12:00:00Z',wpm:0,accuracy:0,longestStreak:0,characterErrors:[]}]);
analytics.window.dispatchEvent({type:'pageshow'});
assert.deepEqual(values('wpm-trend'), ['0.0']);
assert.equal(analytics.elements['wpm-trend'].children[0].children[1].children[0].style.height, '0%');
assert.match(analytics.elements['character-chart'].textContent, /No character mistakes/);
analytics.run('clearSavedHistory()');
assert.equal(analytics.elements['analytics-content'].hidden, true, 'same-page clear updates analytics');
assert.equal(analytics.elements['analytics-table-body'].children.length, 0);
const unavailable = makeStorage(); unavailable.blockRead = true;
assert.match(createPage('analytics.html', unavailable).elements['analytics-message'].textContent, /storage is unavailable/);
console.log('PASS: actual graph values and scaling, chronological order, case-insensitive error totals without double counting, legacy/invalid/undated data, zero and empty states, save/clear and Back updates.');
