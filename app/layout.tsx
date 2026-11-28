import type { Metadata } from "next";
import Link from "next/link";
import { Brand, Header } from "@/components/store";
import { getSettings } from "@/lib/settings";
import { demo } from "@/lib/content";
import { Newsletter } from "@/components/forms";
import { getProducts } from "@/lib/repository";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/cormorant-garamond/latin-700.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/great-vibes/latin-400.css";
import { JsonLd } from "@/components/json-ld";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "SELFORA | Embrace Your Radiance", template: "%s | SELFORA" },
  description: "Explore SELFORA beauty products and book personalized beauty and wellness services.",
  openGraph: { title: "SELFORA | Embrace Your Radiance", description: "Beauty products, expert services and complete care.", images: ["/images/hero/collection.png"] },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [products,settings] = await Promise.all([getProducts(),getSettings()]);
  const {categories,services,contactEmail,contactPhone} = settings;
  return <html lang="en-IN"><body><JsonLd data={{"@context":"https://schema.org","@type":"Organization",name:"SELFORA",url:siteUrl,logo:new URL("/images/logo/lotus.png",siteUrl).href}}/><a className="skip-link" href="#main">Skip to content</a><Header products={products} categories={categories} services={services} contactPhone={contactPhone}/><main id="main">{children}</main><footer>
    <div className="footer-grid"><div><Brand/><p>Beauty products and personalized care for your daily rituals.</p>{contactEmail && <a href={"mailto:" + contactEmail}>{contactEmail}</a>}</div><div><h2>Shop</h2>{categories.map(c => <Link key={c.slug} href={"/"+c.slug}>{c.name}</Link>)}</div><div><h2>Visit & support</h2><Link href="/beauty-services">Beauty Services</Link><Link href="/appointment">Book Appointment</Link><Link href="/order-tracking">Track Order</Link><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link></div><div><h2>Stay in touch</h2><Newsletter/></div></div>
    <div className="footer-legal"><span>© SELFORA {demo && "· Demo storefront"}</span><Link href="/privacy-policy">Privacy</Link><Link href="/terms-and-conditions">Terms</Link><Link href="/shipping-policy">Shipping</Link><Link href="/return-and-refund-policy">Returns</Link><span>Secure online payment · Cash on delivery</span></div>
  </footer>{contactPhone && <a className="whatsapp" href={"https://wa.me/" + contactPhone.replace(/\D/g,"")} aria-label="Contact SELFORA on WhatsApp">WhatsApp</a>}</body></html>;
}