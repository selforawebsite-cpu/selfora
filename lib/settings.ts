import "server-only";
import { z } from "zod";
import { articles, categories, contactEmail, contactPhone, services, studio } from "./content";
import { readSetting, writeSetting } from "./repository";

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const title = z.string().trim().min(2).max(100);
const description = z.string().trim().min(2).max(5000);
const unique = <S extends z.ZodType<{slug:string}>>(shape:S) => z.array(shape).min(1).max(100).refine(items=>new Set(items.map(i=>i.slug)).size===items.length, "Slugs must be unique.");
const schema = z.object({
  contactPhone:z.string().regex(/^(?:\+[1-9][0-9]{7,14})?$/),
  contactEmail:z.union([z.email(),z.literal("")]),
  categories:unique(z.object({slug,name:title,line:title})),
  services:unique(z.object({slug,name:title,description,price:z.number().int().positive().max(1000000),duration:z.number().int().min(15).max(90)})),
  articles:unique(z.object({slug,title,text:description})),
  locations:z.array(title).min(1).max(30).refine(items=>new Set(items).size===items.length && items.every(v=>!v.includes("|")), "Use unique location names without pipe characters."),
  coupons:z.record(z.string().regex(/^[A-Z0-9]{3,30}$/),z.number().int().min(1).max(90)),
  heroLine:title,
  promotion:title,
  metaDescription:description,
});
export type Settings = z.infer<typeof schema>;
const defaults:Settings = {contactEmail:contactEmail ?? "",contactPhone:contactPhone ?? "",categories,services,articles,locations:[studio],coupons:{RADIANCE10:10},heroLine:"Beauty Products | Expert Services | Complete Care",promotion:"Because You Deserve More Than Beauty",metaDescription:"Explore SELFORA beauty products and book personalized beauty and wellness services."};

export async function getSettings():Promise<Settings> {
  const saved = await readSetting("storefront");
  return saved ? schema.parse({...defaults,...saved}) : defaults;
}

export async function saveSettings(raw:unknown) {
  const values = schema.parse(raw);
  await writeSetting("storefront",values);
}
