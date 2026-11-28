import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronRight, Droplet, FlaskConical, Heart, Leaf, Smile, UsersRound } from "lucide-react";
import { Lotus } from "@/components/lotus";
import { Carousel, HeroCopy, ProductCard } from "@/components/store";
import { getSettings } from "@/lib/settings";
import { demo } from "@/lib/content";
import { getProducts } from "@/lib/repository";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { alternates:{canonical:"/"},description:(await getSettings()).metaDescription };
}

const benefits = [[Leaf,"Natural","Ingredients"],[FlaskConical,"Safe &","Dermatologically Tested"],[UsersRound,"Beauty","Experts"],[Lotus,"Holistic","Care"],[Heart,"For","Every You"]] as const;
const categoryImage = (slug:string) => "/images/categories/" + (["skincare","haircare","bodycare","wellness"].includes(slug) ? slug : "bodycare") + ".png";
const serviceIcons = [Smile, Droplet, Leaf, Lotus];

export default async function Home() {
  const [products,settings] = await Promise.all([getProducts(),getSettings()]);
  const {articles,categories,services} = settings;
  return <>
    <section className="hero" aria-label="Official launch">
      <Image unoptimized width="440" height="293" loading="eager" className="hero-portrait" src="/images/hero/portrait.png" alt="Woman with softly lit skin framed by botanicals" fetchPriority="high"/>
      <Image unoptimized width="743" height="293" loading="eager" className="hero-collection" src="/images/hero/collection.png" alt="Five SELFORA products on marble with pink lotus flowers" fetchPriority="high"/>
      <HeroCopy line={settings.heroLine}/>
    </section>
    <section className="benefits" aria-label={demo ? "Illustrative demo brand claims" : "Brand benefits"}>
      {benefits.filter((_,index) => demo || index > 1).map(([Icon, first, second]) => <div key={second}><Icon aria-hidden="true"/><span>{first}<br/>{second}</span></div>)}
    </section>
    <section className="categories" aria-label="Shop by category">{categories.map(c => <Link href={"/" + c.slug} key={c.slug}><Image unoptimized src={categoryImage(c.slug)} alt="" width="160" height="111"/><div><h2>{c.name}</h2><p>{c.line}</p><span className="round"><ChevronRight size={15}/></span></div></Link>)}</section>
    <section className="studio"><div className="studio-photo" role="img" aria-label="SELFORA beauty studio interior"/><div className="studio-copy"><h2>Beauty Meets Expert Care</h2><p>Discover personalized professional beauty services.</p><div className="studio-services">{services.map((s,i) => { const Icon=serviceIcons[i % serviceIcons.length]; return <Link href={"/services/" + s.slug} key={s.slug}><Icon/>{s.name}</Link>; })}</div></div><Link className="button" href="/appointment">Book Your Experience <ArrowRight size={19}/></Link></section>
    <section className="featured"><h2 className="lined-heading">Our Featured Products</h2><Carousel products={products}/></section>
    <section className="brand-banner"><p>{settings.promotion}</p><Lotus/><Link className="button gold" href="/about-us">Discover SELFORA <ArrowRight size={17}/></Link></section>
    <div className="lower-home">
      <section><div className="section-title"><h2>Best Sellers</h2><Link href="/best-sellers">Shop Best Sellers</Link></div><div className="product-grid">{products.slice(0,3).map(p => <ProductCard product={p} key={p.slug}/>)}</div></section>
      <section><div className="section-title"><h2>New Arrivals</h2><Link href="/new-arrivals">Shop New Arrivals</Link></div><div className="product-grid">{products.slice(-2).map(p => <ProductCard product={p} key={p.slug}/>)}</div></section>
      <section><h2>Shop by Skin Concern</h2><div className="chips"><Link href="/search?q=cleanser">Cleansing</Link><Link href="/search?q=moisturizer">Moisture</Link><Link href="/search?q=dewy">Dewy finish</Link></div></section>
      <section className="about-panel"><div><h2>About SELFORA</h2><p>Embrace your radiance with everyday beauty products and time set aside for professional care.</p><Link className="button" href="/about-us">Our Story</Link></div><Image unoptimized src="/images/hero/collection.png" width="743" height="293" alt="SELFORA beauty collection" loading="lazy"/></section>
      <section><h2>Beauty Rituals</h2><div className="link-grid">{services.map(s => <Link href={"/services/" + s.slug} key={s.slug}>{s.name}</Link>)}</div></section>
      <section><h2>Customer Testimonials</h2><p>{demo ? "Demo storefront. Customer testimonials are available once collected and approved." : "Customer testimonials will appear once approved."}</p></section>
      <section><div className="section-title"><h2>Beauty Blog</h2><Link href="/blog">Read the journal</Link></div><div className="link-grid">{articles.map(a => <Link href={"/blog/" + a.slug} key={a.slug}>{a.title}</Link>)}</div></section>
      <section><h2>Instagram Gallery</h2><div className="gallery">{categories.map(c => <Link key={c.slug} href={"/" + c.slug}><Image unoptimized width="160" height="111" loading="lazy" src={categoryImage(c.slug)} alt={c.name}/></Link>)}</div></section>
    </div>
  </>;
}