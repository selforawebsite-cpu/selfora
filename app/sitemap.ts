import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";
import { getProducts } from "@/lib/repository";
export const dynamic = "force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const base=process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const {articles,categories,services} = await getSettings();
  const paths=["/","/shop","/beauty-services","/appointment","/about-us","/contact","/blog","/faq","/best-sellers","/new-arrivals",...categories.map(c=>"/"+c.slug),...(await getProducts()).map(p=>"/products/"+p.slug),...services.map(s=>"/services/"+s.slug),...articles.map(a=>"/blog/"+a.slug)];
  return paths.map(path=>({url:new URL(path,base).href}));
}