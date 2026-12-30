import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applySeo } from "./apply-seo";
import { SEO } from "./seo-data";

export default function Seo() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/+$/, "") || "/";
    const page = SEO[path];
    if (page) applySeo(path, page.title, page.description);
    else if (path.startsWith("/our-courses/")) applySeo(path, "Online Course | Campus 95", SEO["/our-courses"].description);
    else applySeo(path, "Campus 95 Portal", SEO["/"].description, false); // login aur portal Google mein nahi
  }, [pathname]);
  return null;
}
