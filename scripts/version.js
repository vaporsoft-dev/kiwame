#!/usr/bin/env node
// One version for every package, held strictly to Semantic Versioning 2.0.0.
//
//   node scripts/version.js           checks the version, that every package has the same one,
//                                     and that CHANGELOG.md has a section for it
//   node scripts/version.js v1.1.0    also checks that this tag names that version
//   node scripts/version.js --notes   prints the changelog section, for the GitHub release
//
// Lives in scripts/. Runs from any folder. CommonJS, so the root package.json has no "type": "module".
const fs = require("node:fs");
const path = require("node:path");

const PACKAGES = ["package.json", "packages/checker/package.json", "packages/vscode/package.json"];

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const argument = process.argv[2];

// A label may be followed by a number that repeats it, from 2: 1.0.0-beta, then 1.0.0-beta.2.
const VALID = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-(alpha|beta|rc)(\.([2-9]|[1-9]\d+))?)?$/;

const versions = PACKAGES.map((file) => [file, JSON.parse(read(file)).version]);
const version = versions[0][1];
const section = read("CHANGELOG.md")
  .split(/^## /m)
  .slice(1)
  .map((text) => text.split(/\r?\n/))
  .find(([title]) => title.trim() === version);
const notes = section?.slice(1).join("\n").trim();

const problems = [];
if (!VALID.test(version)) {
  problems.push(`${PACKAGES[0]}: "${version}" is not MAJOR.MINOR.PATCH with an optional -alpha, -beta or -rc, and .2, .3 and so on to repeat one`);
}
for (const [file, other] of versions.slice(1)) {
  if (other !== version) problems.push(`${file}: says ${other}, but ${PACKAGES[0]} says ${version}`);
}
if (!notes) problems.push(`CHANGELOG.md: has no lines under "## ${version}"`);
if (argument && argument !== "--notes" && argument !== `v${version}`) {
  problems.push(`the tag is ${argument}, but the version is v${version}`);
}

if (problems.length) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(argument === "--notes" ? notes : `v${version}`);
