const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "public", "app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

// A small DOM fixture for testing application handlers with an independent store and clock.
function fixture(storage = new Map(), database = new Map()) {
  let now = Date.now();
  class Node {
    constructor(tag = "div") {
      this.tagName = tag; this.children = []; this.style = {}; this.dataset = {};
      this.attributes = {}; this.value = ""; this.textContent = ""; this.events = {};
      const classes = new Set();
      this.classList = {
        add: x => classes.add(x), remove: x => classes.delete(x),
        contains: x => classes.has(x),
        toggle: (x, force) => {
          const on = force === undefined ? !classes.has(x) : force;
          if (on) classes.add(x); else classes.delete(x);
          return on;
        }
      };
    }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k, v) { this.attributes[k] = v; }
    removeAttribute(k) { delete this.attributes[k]; }
    addEventListener(k, fn) { this.events[k] = fn; }
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    click() { return this.onclick?.({target:this, preventDefault(){}}); }
  }
  const ids = new Map([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], new Node()]));
  const nav = ["dashboard","tasks","analytics","settings"].map(page => {
    const n = new Node("button"); n.dataset.page = page; return n;
  });
  const modes = ["focus","short","long"].map(mode => {
    const n = new Node("button"); n.dataset.mode = mode; return n;
  });
  const doc = {
    body: new Node("body"), events: {}, title:"",
    getElementById: id => { assert.ok(ids.has(id), "Unknown ID: " + id); return ids.get(id); },
    createElement: tag => new Node(tag),
    querySelectorAll: selector => selector === ".nav" ? nav :
      selector === "[data-mode]" ? modes : selector === ".page" ?
        ["dashboard","tasks","analytics","settings"].map(id => ids.get(id)) : [],
    addEventListener(k, fn) { this.events[k] = fn; }
  };
  const context = vm.createContext({
    document:doc, window:{}, crypto:{randomUUID:()=>Math.random().toString(36)},
    fetch:async (url, options) => {
      const id=decodeURIComponent(url.split("/")[3] || "");
      const body=options.body ? JSON.parse(options.body) : {};
      let result;
      if(options.method==="GET") result=[...database.values()].map(t=>({...t}));
      if(options.method==="POST"){database.set(body.id,{...body});result=body;}
      if(options.method==="PATCH"){Object.assign(database.get(id),body);result=body;}
      if(options.method==="DELETE"){database.delete(id);result={ok:true};}
      return {ok:true,json:async()=>result};
    },
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    Date:class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now(){return now;} },
    setInterval:()=>0,setTimeout:()=>0,clearTimeout:()=>{},Blob,
    URL:{createObjectURL:()=> "blob:test",revokeObjectURL:()=>{}}
  });
  vm.runInContext(source,context);
  return { ids, nav, modes, doc, storage, database, run:code=>vm.runInContext(code,context), advance:ms=>{now+=ms;} };
}
test("task creation, completion, priority, deletion and persistence", async () => {
  const f=fixture();
  await f.run("loadTasks()");
  assert.equal(await f.run('addTask("   ")'),false);
  assert.equal(await f.run('addTask("Read chapter")'),true);
  const row=f.ids.get("full-task-list").children[0];
  row.children[0].checked=true; await row.children[0].onchange();
  const updated=f.ids.get("full-task-list").children[0];
  updated.children[2].value="High"; await updated.children[2].onchange();
  const reloaded=fixture(f.storage,f.database);
  await reloaded.run("loadTasks()");
  assert.equal(reloaded.run("data.tasks[0].done"),true);
  assert.equal(reloaded.run("data.tasks[0].priority"),"High");
  assert.equal(reloaded.ids.get("total-tasks").textContent,1);
  assert.equal(reloaded.ids.get("completed-tasks").textContent,1);
  assert.equal(reloaded.ids.get("pending-tasks").textContent,0);
  await reloaded.ids.get("full-task-list").children[0].children[3].click();
  assert.equal(reloaded.run("data.tasks.length"),0);
  assert.equal(f.database.size,0);
});
test("timer pause, resume, reset, modes and completion", () => {
  const f=fixture();
  f.run('data.durations.focus=1;setMode("focus");toggleTimer()');
  f.advance(1250); f.run("toggleTimer()");
  assert.equal(f.run("remainingMs"),58750);
  f.advance(10000); f.run("toggleTimer()");
  f.advance(58750); f.run("tick()");
  assert.equal(f.run("data.sessions.length"),1);
  f.run("tick()"); assert.equal(f.run("data.sessions.length"),1);
  assert.equal(fixture(f.storage).run("data.sessions.length"),1);
  f.run('setMode("short");toggleTimer()'); f.advance(300000); f.run("tick()");
  assert.equal(f.run("data.sessions.length"),1);
  f.run('setMode("long");toggleTimer();setMode(mode)');
  assert.equal(f.run("running"),false);
  assert.equal(f.run("remaining"),900);
});
test("navigation, theme, goal and settings handlers", () => {
  const f=fixture();
  f.run('navigate("tasks")');
  assert.equal(f.ids.get("title").textContent,"Tasks");
  assert.equal(f.ids.get("dashboard").classList.contains("hidden"),true);
  f.ids.get("theme").click();
  f.ids.get("goal-input").value="7";
  f.ids.get("goal-form").onsubmit({preventDefault(){}});
  f.ids.get("focus-min").value="3";
  f.ids.get("short-min").value="2";
  f.ids.get("long-min").value="5";
  f.ids.get("goal-min").value="6";
  f.ids.get("settings-form").onsubmit({preventDefault(){}});
  const r=fixture(f.storage);
  assert.equal(r.run("data.theme"),"dark");
  assert.equal(r.run("data.goal"),6);
  assert.equal(r.run("remaining"),180);
});
test("invalid and malformed stored data recover safely", () => {
  for (const raw of ["{", "null", '{"tasks":{},"sessions":null,"goal":0,"durations":{"focus":-1}}']) {
    const f=fixture(new Map([["focusspace-v1",raw]]));
    assert.equal(f.run("data.goal"),4);
    assert.equal(f.run("remaining"),1500);
    assert.equal(f.run("data.tasks.length"),0);
  }
});

