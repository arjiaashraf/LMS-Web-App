import { SITE_URL } from "./seo-data";

function setTag(selector: string, attribute: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value);
}

export function applySeo(path: string, title: string, description: string, index = true) {
  document.title = title;
  setTag('meta[name="description"]', "content", description);
  setTag('meta[name="robots"]', "content", index ? "index, follow" : "noindex, nofollow");
  setTag('link[rel="canonical"]', "href", SITE_URL + path);
  setTag('meta[property="og:title"]', "content", title);
  setTag('meta[property="og:description"]', "content", description);
  setTag('meta[property="og:url"]', "content", SITE_URL + path);
}
