// A small browser substitute for testing the real page scripts without dependencies.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
function makeStorage(data = {}) {
  return { data, writes: 0, windows: [], blockRead: false, blockWrite: false, blockRemove: false };
}
function createPage(filename, storage = makeStorage()) {
  const html = fs.readFileSync(filename, 'utf8');
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]));
  const elements = {};
  let now = 0;
  let focused = null;
  const timers = new Set();
  class Element {
    constructor(id) {
      this.id = id; this.children = []; this.value = id === 'custom-duration-input' ? '45' : '';
      this.hidden = false; this.disabled = false; this.listeners = {}; this.attributes = {}; this.style = {}; this.className = '';
      this.classList = {
        add: name => { this.className += ' ' + name; },
        remove: name => { this.className = this.className.split(' ').filter(x => x !== name).join(' '); },
        toggle: (name, on) => on ? this.classList.add(name) : this.classList.remove(name)
      };
    }
    set textContent(value) { this.text = String(value); this.children = []; }
    get textContent() { return this.children.length ? this.children.map(child => child.textContent).join(' ') : this.text || ''; }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(node) { this.children.push(node); }
    setAttribute(name, value) { this.attributes[name] = value; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
    focus() { focused = this.id; }
    scrollIntoView() {}
    addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
    fire(name, properties = {}) {
      if (name === 'click' && this.disabled) return;
      const event = { cancelable: true, preventDefault() {}, ...properties };
      for (const callback of this.listeners[name] || []) callback(event);
    }
  }
  const listeners = {};
  const window = {
    confirm: () => true,
    addEventListener(name, fn) { (listeners[name] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of listeners[event.type] || []) fn(event); }
  };
  function notifyOthers(key) {
    for (const other of storage.windows) if (other !== window) other.dispatchEvent({ type: 'storage', key });
  }
  window.localStorage = {
    getItem(key) { if (storage.blockRead) throw Error('read blocked'); return storage.data[key] ?? null; },
    setItem(key, value) {
      if (storage.blockWrite) throw Error('write blocked');
      storage.data[key] = value;
      if (key === 'typingCoachAttempts') storage.writes++;
      notifyOthers(key);
    },
    removeItem(key) { if (storage.blockRemove) throw Error('remove blocked'); delete storage.data[key]; notifyOthers(key); }
  };
  storage.windows.push(window);
  const context = vm.createContext({
    window, Event, console,
    document: { body: { dataset: {} }, getElementById: id => ids.has(id) ? elements[id] ??= new Element(id) : null, createElement: () => new Element() },
    performance: { now: () => now },
    setInterval(fn) { timers.add(fn); return fn; }, clearInterval(fn) { timers.delete(fn); }
  });
  for (const script of html.matchAll(/<script src="([^"]+)" defer><\/script>/g)) vm.runInContext(fs.readFileSync(script[1], 'utf8'), context);
  const run = code => vm.runInContext(code, context);
  return {
    html, ids, elements, context, storage, window, run, timers,
    get focused() { return focused; }, setNow(value) { now = value; },
    click(id) { assert.ok(elements[id], `missing ${id}`); elements[id].fire('click'); },
    type(text) { for (const data of text) elements['typing-input'].fire('beforeinput', { inputType: 'insertText', data }); },
    tick() { for (const fn of [...timers]) fn(); }
  };
}
module.exports = { createPage, makeStorage };
