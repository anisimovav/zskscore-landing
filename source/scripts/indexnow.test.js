import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { parseIndexNowOptions } from "./indexnow-options.mjs";
import { SITE_ORIGIN, SEO_ROUTES } from "../src/seo-routes.js";

test("IndexNow defaults to a dry run of every canonical route", () => {
  assert.deepEqual(parseIndexNowOptions([]), {
    submit: false,
    urls: SEO_ROUTES.map(({ path }) => SITE_ORIGIN + path),
  });
});

test("Repeated --url options select only those routes and deduplicate them", () => {
  assert.deepEqual(parseIndexNowOptions(["--url", "/", "--url=/knowledge/check/", "--url", "/", "--submit"]), {
    submit: true,
    urls: [SITE_ORIGIN + "/", SITE_ORIGIN + "/knowledge/check/"],
  });
  assert.equal(parseIndexNowOptions(["--submit"]).urls.length, SEO_ROUTES.length);
});

test("Submission scope rejects external URLs, aliases, query strings and fragments", () => {
  for (const path of [
    "https://example.com/", "//example.com/", SITE_ORIGIN + "/",
    "/?utm_source=ads", "/#report", "/knowledge/check/?theme=dark",
    "/knowledge/check", "/knowledge/check/index.html", "/knowledge//check/",
    "/knowledge/%63heck/", "/knowledge/../", "/missing/", "/offer.pdf",
  ]) {
    assert.throws(() => parseIndexNowOptions(["--url", path]), /Not a registered canonical path/, path);
  }
});

test("Missing values and unsupported arguments fail instead of submitting all pages", () => {
  for (const args of [["--url"], ["--url="], ["--url", "--submit"], ["--url", ""]]) {
    assert.throws(() => parseIndexNowOptions(args), /--url requires a canonical path/);
  }
  for (const args of [["--all"], ["/"], ["--url", "/", "--submt"]]) {
    assert.throws(() => parseIndexNowOptions(args), /Unknown argument/);
  }
});

test("The dry-run CLI succeeds with all network requests forbidden", () => {
  const entry = new URL("./indexnow.mjs", import.meta.url).href;
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", `
    globalThis.fetch = () => { throw Error("Network request in dry run"); };
    process.argv = [process.execPath, "indexnow.mjs", "--url", "/"];
    await import(${JSON.stringify(entry)});
  `], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { mode: "preview", urls: [SITE_ORIGIN + "/"] });
});
