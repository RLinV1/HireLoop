import { test } from "node:test";
import assert from "node:assert/strict";
import { autostartEntry, autostartOn, quoteExec } from "../src/core/autostart.ts";

test("the Exec line quotes the path as the Desktop Entry spec asks", () => {
  assert.equal(quoteExec("/opt/HireLoop/hireloop"), '"/opt/HireLoop/hireloop"');
  assert.equal(quoteExec("/home/me/My Apps/HireLoop.AppImage"), '"/home/me/My Apps/HireLoop.AppImage"');
  assert.equal(quoteExec('/tmp/a"b$c`d'), '"/tmp/a\\\\"b\\\\$c\\\\`d"');
  assert.equal(quoteExec("/tmp/100%"), '"/tmp/100%%"');
  assert.equal(quoteExec("/tmp/a\nExec=evil"), null);
});

test("the entry starts the app and nothing else", () => {
  const text = autostartEntry("/opt/HireLoop/hireloop");
  assert.ok(text);
  assert.match(text, /^\[Desktop Entry\]\n/);
  assert.match(text, /^Exec="\/opt\/HireLoop\/hireloop"$/m);
  assert.equal(text.match(/^Exec=/gm)?.length, 1);
  assert.equal(autostartEntry("/x\n[Desktop Entry]"), null);
  assert.match(
    autostartEntry("/opt/HireLoop/hireloop", ["--hidden"])!,
    /^Exec="\/opt\/HireLoop\/hireloop" "--hidden"$/m,
  );
});

test("an entry the desktop switched off reads as off", () => {
  const text = autostartEntry("/opt/HireLoop/hireloop")!;
  assert.equal(autostartOn(text), true);
  assert.equal(autostartOn(null), false);
  assert.equal(autostartOn(text.replace("X-GNOME-Autostart-enabled=true", "X-GNOME-Autostart-enabled=false")), false);
  assert.equal(autostartOn(`${text}Hidden=true\n`), false);
  assert.equal(autostartOn("garbage"), false);
});
