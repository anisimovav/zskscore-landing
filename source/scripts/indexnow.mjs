// Run without arguments to inspect the URL list. Submit only after publishing.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { SITE_ORIGIN } from "../src/seo-routes.js";
import { parseIndexNowOptions } from "./indexnow-options.mjs";

const root = new URL("../", import.meta.url);
const { submit, urls: urlList } = parseIndexNowOptions(process.argv.slice(2));
if (!submit) {
  console.log(JSON.stringify({ mode: "preview", urls: urlList }, null, 2));
} else {
  const files = (await readdir(new URL("public/", root))).filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
  if (files.length !== 1) throw Error("Expected one IndexNow verification file in public/");
  const key = (await readFile(new URL("public/" + files[0], root), "utf8")).trim();
  if (key + ".txt" !== files[0]) throw Error("Verification filename does not match its content");
  const keyLocation = SITE_ORIGIN + "/" + files[0];
  const keyResponse = await fetch(keyLocation, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!keyResponse.ok || (await keyResponse.text()).trim() !== key) throw Error("Published IndexNow verification file is not ready");
  for (const url of urlList) {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
    if (response.status !== 200 || !(await response.text()).includes(`rel="canonical" href="${url}"`)) throw Error("Published canonical page is not ready: " + url);
  }
  const endpoint = "https://api.indexnow.org/indexnow";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE_ORIGIN).host, key, keyLocation, urlList }),
    signal: AbortSignal.timeout(30000),
  });
  const result = {
    submittedAt: new Date().toISOString(), endpoint, status: response.status,
    urlCount: urlList.length, urls: urlList,
    accepted: [200, 202].includes(response.status),
    note: "Receipt is not confirmation of crawling, indexing or rankings. Google does not use this submission.",
  };
  const receipt = JSON.stringify(result, null, 2) + "\n";
  const archiveName = `qa/indexnow-submission-${result.submittedAt.replace(/[:.]/g, "-")}.json`;
  await writeFile(new URL(archiveName, root), receipt, { flag: "wx" });
  await writeFile(new URL("qa/indexnow-submission.json", root), receipt);
  console.log(JSON.stringify(result, null, 2));
  if (!result.accepted) process.exitCode = 1;
}
