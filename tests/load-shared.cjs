// Supply browser events to the existing dependency-free VM tests.
const fs = require('node:fs');
const vm = require('node:vm');
module.exports = function loadShared(context) {
  context.Event = Event;
  context.window ??= {};
  context.window.addEventListener ??= () => {};
  context.window.dispatchEvent ??= () => {};
  vm.runInContext(fs.readFileSync('shared.js', 'utf8'), context);
};
