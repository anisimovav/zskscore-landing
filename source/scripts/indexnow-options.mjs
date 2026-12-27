import { SITE_ORIGIN, SEO_ROUTES } from "../src/seo-routes.js";

/** Accept only exact canonical paths from our registry, never arbitrary URLs. */
export function parseIndexNowOptions(args) {
  const allowedPaths = new Set(SEO_ROUTES.map(({ path }) => path));
  if (allowedPaths.size !== SEO_ROUTES.length) throw Error("Duplicate URL in route registry");
  const selectedPaths = new Set();
  let submit = false;

  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--submit") {
      submit = true;
      continue;
    }
    let path;
    if (arg === "--url") {
      path = args[++index];
      if (!path || path.startsWith("--")) throw Error("--url requires a canonical path, for example --url /");
    } else if (arg.startsWith("--url=")) {
      path = arg.slice("--url=".length);
      if (!path) throw Error("--url requires a canonical path, for example --url /");
    } else {
      throw Error(`Unknown argument: ${arg}`);
    }
    if (!allowedPaths.has(path)) {
      throw Error(`Not a registered canonical path: ${path}. Use a path from the sitemap without a query or fragment.`);
    }
    selectedPaths.add(path);
  }

  const paths = selectedPaths.size ? [...selectedPaths] : [...allowedPaths];
  return { submit, urls: paths.map((path) => SITE_ORIGIN + path) };
}
