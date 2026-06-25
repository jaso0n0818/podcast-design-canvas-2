"use strict";

// Automatic speaker role naming uniqueness suite for Podcast Design Canvas (#135).
// Run with: `node tests/speaker-role-uniqueness.test.js`.
//
// The episode import flow must assign the next clear, unused speaker bucket
// whenever a creator adds a source, and never leave two cards with the same
// default role after removing and re-adding sources in any order.

const assert = require("assert");
const setup = require("../app/episode-setup.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok ${name}`);
}

const roles = (speakers) => speakers.map((s) => s.role);
const allUnique = (speakers) =>
  new Set(roles(speakers)).size === speakers.length;

test("nextAvailableRole continues the guest sequence after Host, Guest 1, Guest 2", () => {
  assert.strictEqual(
    setup.nextAvailableRole(["Host", "Guest 1", "Guest 2"]),
    "Guest 3",
  );
});

test("nextAvailableRole reuses the lowest freed slot before jumping ahead", () => {
  // Guest 1 was removed, so the next add should reuse "Guest 1", not skip to 3.
  assert.strictEqual(setup.nextAvailableRole(["Host", "Guest 2"]), "Guest 1");
});

test("nextAvailableRole starts at Host for an empty roster", () => {
  assert.strictEqual(setup.nextAvailableRole([]), "Host");
});

test("nextAvailableRole accepts a Set of used roles", () => {
  assert.strictEqual(
    setup.nextAvailableRole(new Set(["Host", "Guest 1"])),
    "Guest 2",
  );
});

test("nextAvailableRole never returns a role already in use", () => {
  const used = ["Host", "Guest 1", "Guest 2", "Guest 3"];
  assert.ok(!used.includes(setup.nextAvailableRole(used)));
});

test("dedupeSpeakerRoles rewrites duplicate default roles to unique labels", () => {
  const speakers = [
    { role: "Host" },
    { role: "Guest 2" },
    { role: "Guest 2" },
    { role: "" },
  ];
  setup.dedupeSpeakerRoles(speakers);
  assert.ok(allUnique(speakers), "expected every speaker role to be unique");
  assert.ok(speakers.every((s) => s.role), "expected no blank roles");
});

test("dedupeSpeakerRoles keeps already-unique rosters unchanged", () => {
  const speakers = [{ role: "Host" }, { role: "Guest 1" }, { role: "Guest 2" }];
  setup.dedupeSpeakerRoles(speakers);
  assert.deepStrictEqual(roles(speakers), ["Host", "Guest 1", "Guest 2"]);
});

test("remove-then-add in any order always yields unique role labels", () => {
  // Seeded Host / Guest 1 / Guest 2, then a churn of removes and adds.
  let speakers = [{ role: "Host" }, { role: "Guest 1" }, { role: "Guest 2" }];
  speakers.splice(1, 1); // remove Guest 1 -> [Host, Guest 2]
  speakers.push({ role: setup.nextAvailableRole(roles(speakers)) }); // + Guest 1
  speakers.push({ role: setup.nextAvailableRole(roles(speakers)) }); // + Guest 3
  speakers.splice(0, 1); // remove Host
  speakers.push({ role: setup.nextAvailableRole(roles(speakers)) }); // + Host
  setup.dedupeSpeakerRoles(speakers);
  assert.ok(allUnique(speakers), "expected unique roles after churn");
});

test("a fresh draft still seeds Host / Guest 1 / Guest 2 with unique roles", () => {
  const draft = setup.createDraft();
  assert.deepStrictEqual(roles(draft.speakers), ["Host", "Guest 1", "Guest 2"]);
  assert.ok(allUnique(draft.speakers));
});

console.log(`\nspeaker-role-uniqueness: ${passed} test(s) passed.`);
