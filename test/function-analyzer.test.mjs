import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const F = require("../lib.js");

const f = (src, mode) => {
  const c = F.compile(src, mode);
  assert.equal(c.ok, true, `${src}: ${c.reason}`);
  return c.f;
};

test("precedence and the way a student writes a function", () => {
  assert.equal(f("2+3*4")(0), 14);
  assert.equal(f("2^3^2")(0), 512, "powers group from the right");
  assert.equal(f("-x^2")(3), -9, "the minus applies to the square");
  assert.equal(f("2x")(4), 8, "2x means 2 times x");
  assert.equal(f("3(x+1)")(4), 15);
  assert.equal(f("x(x+1)")(3), 12);
  assert.equal(f("2x^2 - 3x + 1")(2), 3);
  assert.equal(f("x/2")(5), 2.5);
  assert.equal(f("(x+1)/2")(5), 3);
});

test("constants and the unicode signs", () => {
  assert.ok(Math.abs(f("pi")(0) - Math.PI) < 1e-12);
  assert.ok(Math.abs(f("e")(0) - Math.E) < 1e-12);
  assert.equal(f("−x + 1")(0), 1, "typographic minus");
  assert.equal(f("2×3")(0), 6);
  assert.equal(f("6÷2")(0), 3);
  assert.ok(Math.abs(f("π/2")(0) - Math.PI / 2) < 1e-12);
});

test("degrees mode for the trig functions", () => {
  assert.ok(Math.abs(f("sin(x)", "deg")(30) - 0.5) < 1e-12);
  assert.ok(Math.abs(f("cos(x)", "deg")(60) - 0.5) < 1e-12);
  assert.ok(Math.abs(f("asin(x)", "deg")(0.5) - 30) < 1e-9);
  assert.ok(Math.abs(f("sin(x)")(Math.PI / 6) - 0.5) < 1e-12, "radians by default");
});

test("refusals explain what to do", () => {
  assert.equal(F.compile("sin x").ok, false, "brackets are required");
  assert.match(F.compile("sin x").reason, /brackets/);
  assert.equal(F.compile("x +").ok, false);
  assert.equal(F.compile("").ok, false);
  assert.match(F.compile("banana").reason, /Unknown name/);
  assert.equal(F.compile("x)").ok, false);
  assert.equal(F.compile("2 @ 3").ok, false);
});

test("the derivative matches the known ones", () => {
  assert.ok(Math.abs(F.derivative(f("x^3"), 2) - 12) < 1e-5);
  assert.ok(Math.abs(F.derivative(f("sin(x)"), 0) - 1) < 1e-7);
  assert.ok(Math.abs(F.derivative(f("exp(x)"), 0) - 1) < 1e-6);
  assert.ok(Math.abs(F.derivative(f("ln(x)"), 2) - 0.5) < 1e-7);
  assert.ok(Math.abs(F.derivative(f("x^2 - 4x"), 3) - 2) < 1e-5);
  assert.ok(Number.isNaN(F.derivative(f("sqrt(x)"), -1)), "no value outside the domain");
});

test("the tangent line", () => {
  const t = F.tangent(f("x^2"), 3);
  assert.ok(Math.abs(t.m - 6) < 1e-5);
  assert.ok(Math.abs(t.y0 - 9) < 1e-12);
  assert.ok(Math.abs(t.b + 9) < 1e-5);
  assert.equal(F.tangent(f("sqrt(x)"), -1), null);
});

test("the tangent line is written the way a student writes it", () => {
  assert.equal(F.lineText(6, -9), "y = 6x − 9");
  assert.equal(F.lineText(1, 3), "y = x + 3", "a slope of 1 is x, not 1x");
  assert.equal(F.lineText(-1, 3), "y = −x + 3");
  assert.equal(F.lineText(0, 2.5), "y = 2.5", "a flat line has no x term");
  assert.equal(F.lineText(2, 0), "y = 2x");
  assert.equal(F.lineText(0.5, -0.25), "y = 0.5x − 0.25");
});

test("the integral matches the exact area", () => {
  assert.ok(Math.abs(F.simpson(f("x^2"), 0, 3) - 9) < 1e-9);
  assert.ok(Math.abs(F.simpson(f("sin(x)"), 0, Math.PI) - 2) < 1e-9);
  assert.ok(Math.abs(F.simpson(f("x^3"), 0, 1) - 0.25) < 1e-9);
  assert.ok(Math.abs(F.simpson(f("x^2"), 3, 0) + 9) < 1e-9, "the limits can be the other way round");
  assert.ok(Number.isNaN(F.simpson(f("sqrt(x)"), -1, 1)), "outside the domain");
});

test("finding roots in an interval", () => {
  const quad = F.roots(f("x^2 - 4"), -5, 5);
  assert.equal(quad.length, 2);
  assert.ok(Math.abs(quad[0] + 2) < 1e-6 && Math.abs(quad[1] - 2) < 1e-6);
  assert.deepEqual(F.roots(f("x^2 + 1"), -5, 5), [], "no real roots");
  const trig = F.roots(f("sin(x)"), 0.1, 7);
  assert.equal(trig.length, 2, "pi and 2pi");
  assert.ok(Math.abs(trig[0] - Math.PI) < 1e-6 && Math.abs(trig[1] - 2 * Math.PI) < 1e-6);
});

test("limits from both sides", () => {
  const one = F.limit(f("sin(x)/x"), 0);
  assert.equal(one.exists, true);
  assert.ok(Math.abs(one.value - 1) < 1e-4);
  const pole = F.limit(f("1/x"), 0);
  assert.equal(pole.exists, false);
  assert.equal(pole.left.kind, "-inf");
  assert.equal(pole.right.kind, "+inf");
  const plain = F.limit(f("x^2"), 2);
  assert.ok(Math.abs(plain.value - 4) < 1e-6);
});

test("the value table", () => {
  const t = F.table(f("2x"), 0, 4, 4);
  assert.equal(t.length, 5);
  assert.deepEqual(t.map((r) => r.x), [0, 1, 2, 3, 4]);
  assert.deepEqual(t.map((r) => r.y), [0, 2, 4, 6, 8]);
  assert.equal(F.table(f("x"), 0, 1, 0), null, "zero steps is refused");
  assert.equal(F.table(f("x"), 0, 1, 500), null, "more than 200 steps is refused");
});

test("the page loads the same library the tests run", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const lib = readFileSync(new URL("../lib.js", import.meta.url), "utf8");
  assert.match(html, /<script src="lib\.js"><\/script>/);
  assert.match(lib, /root\.FuncLib = api/);
  for (const fn of ["compile", "table", "tangent", "simpson", "roots", "limit", "lineText"]) {
    assert.match(html, new RegExp("FuncLib\\." + fn + "\\("), `page never calls FuncLib.${fn}`);
  }
  assert.match(html, /Amer Karim/);
});
