import { z } from "zod";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { AddressFields, Booking, Checkout, DemoNotice, Field, Form, Login, Logout, ProductControls, ProductImage, ProductPair } from "@/components/forms";
import { CartLines, ProductCard, Wishlist } from "@/components/store";
import { currentUser } from "@/lib/auth";
import { getSettings, type Settings } from "@/lib/settings";
import { discount, rupees } from "@/lib/content";
import { addresses, bookingContext, entries, entryById, getProducts, listReviews } from "@/lib/repository";
import { gateway } from "@/lib/razorpay";
import { JsonLd } from "@/components/json-ld";

type Props = {params:Promise<{route:string[]}>; searchParams:Promise<Record<string,string|string[]|undefined>>};
const titles:Record<string,string> = {
  shop:"Shop", "best-sellers":"Best Sellers","new-arrivals":"New Arrivals","beauty-services":"Beauty Services",
  appointment:"Book an Appointment","appointment-confirmation":"Appointment Confirmed","about-us":"About SELFORA",contact:"Contact Us",blog:"Beauty Blog",search:"Search Results",wishlist:"Wishlist",cart:"Shopping Cart",checkout:"Checkout","order-confirmation":"Order Confirmed","order-tracking":"Order Tracking",login:"Sign In",register:"Create an Account","forgot-password":"Forgot Password","reset-password":"Reset Password",account:"My Account","account/orders":"My Orders","account/appointments":"My Appointments","account/addresses":"Saved Addresses","privacy-policy":"Privacy Policy","terms-and-conditions":"Terms and Conditions","shipping-policy":"Shipping Policy","return-and-refund-policy":"Return and Refund Policy",faq:"Frequently Asked Questions",
};
const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const policies:Record<string,string> = {
  "privacy-policy":"We use the information you submit to fulfill orders, manage appointments and respond to requests. Newsletter subscriptions are optional. Contact SELFORA for questions about your information.",
  "terms-and-conditions":"Orders and appointments are subject to availability. Prices are shown in Indian rupees. Your confirmation includes your reference number and payment method.",
  "shipping-policy":"Shipping is shown at checkout. The demo charges ₹79 for orders below ₹999 and offers free shipping above that threshold. Use your order reference and email to track your order.",
  "return-and-refund-policy":"Contact SELFORA with your order reference and the reason for the return. The business will confirm eligible items and next steps. Appointments may be cancelled online more than 24 hours before the start time.",
};
function scalar(value:string|string[]|undefined) { return typeof value === "string" ? value : ""; }
async function details(route:string[], {services,articles}:Settings) {
  const [namespace,slug] = route;
  if (route.length !== 2) return {};
  return {
    product:namespace === "products" ? (await getProducts()).find(p=>p.slug===slug) : undefined,
    service:namespace === "services" ? services.find(s=>s.slug===slug) : undefined,
    article:namespace === "blog" ? articles.find(a=>a.slug===slug) : undefined,
  };
}

export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {route} = await params;
  const path = route.join("/");
  const settings = await getSettings();
  const {categories} = settings;
  const {product,service,article} = await details(route,settings);
  const title = product?.name ?? service?.name ?? article?.title ?? categories.find(c=>c.slug===path)?.name ?? titles[path];
  const description = product?.description ?? service?.description ?? article?.text ?? (title ? title + " at SELFORA." : undefined);
  return {title,description,alternates:{canonical:"/"+path},openGraph:{title,description,images:product ? [product.image] : ["/images/hero/collection.png"]},twitter:{card:"summary_large_image",title,description},robots:/^(account|cart|checkout|login|register|forgot-password|reset-password|wishlist|order-confirmation|appointment-confirmation)/.test(path) ? {index:false,follow:false} : undefined};
}

export default async function RoutePage({params,searchParams}:Props) {
  const [{route},query] = await Promise.all([params,searchParams]);
  const path = route.join("/");
  const settings = await getSettings();
  const {categories,services,articles,contactEmail,contactPhone,locations} = settings;
  const category = categories.find(c=>c.slug===path);
  const {product,service,article} = await details(route,settings);
  const title = product?.name ?? service?.name ?? article?.title ?? category?.name ?? titles[path];
  if (!title) notFound();
  const page = (children:React.ReactNode) => <section className="page"><JsonLd data={{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:site},{"@type":"ListItem",position:2,name:title,item:new URL("/"+path,site).href}]}}/><div className="breadcrumbs"><Link href="/">Home</Link> / {title}</div><h1>{title}</h1>{children}</section>;
  if (product) {
    const reviews = await listReviews(product.slug);
    const catalog = await getProducts();
    const related = catalog.filter(p=>p.category===product.category && p.slug!==product.slug);
    const pair = related.find(p=>p.stock) ?? catalog.find(p=>p.stock && p.slug!==product.slug);
    return page(<><JsonLd data={{"@context":"https://schema.org","@type":"Product",name:product.name,image:new URL(product.image,site).href,description:product.description,sku:product.slug,brand:{"@type":"Brand",name:"SELFORA"},offers:{"@type":"Offer",price:product.price,priceCurrency:"INR",availability:"https://schema.org/" + (product.stock ? "InStock":"OutOfStock")}}}/><div className="split"><ProductImage product={product}/><div><p className="price"><strong>{rupees(product.price)}</strong> <del>{rupees(product.mrp)}</del> <span>({discount(product.price,product.mrp)}% Off)</span></p><p>{product.description}</p><ProductControls product={product}/></div></div><details className="panel"><summary>Ingredients</summary><p>Ingredient list pending product approval.</p></details><details className="panel"><summary>Benefits</summary><p>{product.description}</p></details><details className="panel"><summary>How to use</summary><p>{product.usage}</p></details>{product.stock > 0 && pair && <><h2>Pair with</h2><ProductPair products={[product,pair]}/></>}<h2>Customer Reviews</h2>{reviews.length ? reviews.map(review=><article className="panel" key={review.id}><strong>{review.rating} / 5 ? Verified purchase</strong><p>{review.body}</p></article>) : <p>No published reviews yet.</p>}<details className="panel"><summary>Write a review</summary><Form kind="review" label="Submit review"><input type="hidden" name="slug" value={product.slug}/><label>Rating<select name="rating" defaultValue="5">{[5,4,3,2,1].map(value=><option key={value}>{value}</option>)}</select></label><label>Review<textarea name="body" minLength={10} maxLength={900} required/></label></Form></details>{related.length>0 && <><h2>Related Products</h2><div className="product-grid">{related.map(p=><ProductCard key={p.slug} product={p}/>)}</div></>}</>);
  }
  if (service) return page(<><Image unoptimized className="service-image" width="547" height="134" src="/images/services/studio.png" alt="SELFORA beauty studio"/><p>{service.description}</p><p>{service.duration} minutes · {rupees(service.price)}</p><Link className="button" href={"/appointment?service="+service.slug}>Book this service</Link></>);
  if (article) return page(<article className="article"><Image unoptimized className="service-image" width="900" height="600" src={article.slug === "wash-day-ritual" ? "/images/blog/wash-day.png" : "/images/blog/journal-editorial.webp"} alt={article.slug === "wash-day-ritual" ? "Wavy hair" : "A glass serum dropper beside a lotus flower"}/><JsonLd data={{"@context":"https://schema.org","@type":"BlogPosting",headline:article.title,articleBody:article.text,publisher:{"@type":"Organization",name:"SELFORA"}}}/><p>{article.text}</p><Link href="/blog">Back to the journal</Link></article>);
  if (category || ["shop","best-sellers","new-arrivals","search"].includes(path)) {
    const all = await getProducts();
    const selected = category?.slug || scalar(query.category);
    const term = scalar(query.q).trim();
    const price = Number(scalar(query.max));
    const sort = scalar(query.sort);
    let products = all.filter(p=>(!selected || p.category===selected) && (!term || (p.name+" "+p.description+" "+p.category).toLowerCase().includes(term.toLowerCase())) && (!price || p.price<=price));
    if (sort === "asc") products.sort((a,b)=>a.price-b.price);
    if (sort === "desc") products.sort((a,b)=>b.price-a.price);
    if (path==="best-sellers") products=products.slice(0,3);
    if (path==="new-arrivals") products=products.slice(-2).reverse();
    return page(<><form className="filters"><input name="q" aria-label="Search products" placeholder="Search products" defaultValue={term}/>{!category && <select name="category" aria-label="Category filter" defaultValue={selected}><option value="">All categories</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}</select>}<input name="max" type="number" min="1" aria-label="Maximum price" placeholder="Max price" defaultValue={price || undefined}/><select name="sort" aria-label="Sort products" defaultValue={sort}><option value="">Featured</option><option value="asc">Price low to high</option><option value="desc">Price high to low</option></select><button className="button">Apply</button></form>{products.length ? <div className="product-grid">{products.map(p=><ProductCard key={p.slug} product={p}/>)}</div> : <p>No products match those filters. <Link href="/shop">Browse all products</Link></p>}</>);
  }
  if (policies[path]) return page(<><DemoNotice/><p>{policies[path]}</p></>);
  switch(path) {
    case "beauty-services": return page(<><Image unoptimized className="service-image" width="547" height="134" src="/images/services/studio.png" alt="SELFORA beauty studio"/><div className="product-grid">{services.map(s=><article className="panel" key={s.slug}><h2>{s.name}</h2><p>{s.description}</p><p>{rupees(s.price)} · {s.duration} minutes</p><Link className="button" href={"/services/"+s.slug}>View service</Link></article>)}</div></>);
    case "appointment": return page(<Booking services={services} locations={locations} {...await bookingContext()} service={scalar(query.service)} email={(await currentUser())?.email}/>);
    case "appointment-confirmation": {
      const id = scalar(query.id);
      const booking = z.uuid().safeParse(id).success ? await entryById("appointments",id) : null;
      if (!booking) notFound();
      return page(<><p>Your appointment reference is <strong>{scalar(query.id)}</strong>.</p><div className="panel"><strong>{String(booking.data.serviceName)}</strong><p>{String(booking.data.location)}</p><p>{String(booking.data.date)} at {String(booking.data.time)} IST</p><p>{String(booking.data.payment)} ? {rupees(Number(booking.data.price))}</p></div><p>Keep your reference for future enquiries.</p><Link className="button" href="/account/appointments">My Appointments</Link></>);
    }
    case "about-us": return page(<><p>SELFORA brings beauty products, professional services and wellness rituals together. Discover everyday care and personalized time at the beauty studio.</p><DemoNotice/><Link className="button" href="/beauty-services">Explore Beauty Services</Link></>);
    case "contact": return page(<>{contactEmail && <a href={"mailto:"+contactEmail}>{contactEmail}</a>}{contactPhone && <a href={"tel:"+contactPhone}>{contactPhone}</a>}<Form kind="contact" label="Send message"><Field name="name" label="Name"/><Field name="email" type="email" label="Email address"/><label>Message<textarea name="message" minLength={10} maxLength={2500} required/></label></Form></>);
    case "blog": return page(<div className="link-grid">{articles.map(a=><Link href={"/blog/"+a.slug} key={a.slug}>{a.title}</Link>)}</div>);
    case "wishlist": return page(<Wishlist products={await getProducts()}/>);
    case "cart": return page(<><CartLines products={await getProducts()}/><Link className="button" href="/checkout">Proceed to checkout</Link></>);
    case "checkout": {
      const user = await currentUser();
      const saved = user ? (await addresses(user.id)).map(a=>a.data as Record<string,string>) : [];
      return page(<Checkout online={Boolean(gateway())} products={await getProducts()} saved={saved} email={user?.email}/>);
    }
    case "order-confirmation": {
      const id = scalar(query.id);
      if (!z.uuid().safeParse(id).success || !await entryById("orders",id)) notFound();
      return page(<><p>Your order reference is <strong>{scalar(query.id)}</strong>.</p><Link className="button" href={"/order-tracking?id="+encodeURIComponent(scalar(query.id))}>Track Order</Link></>);
    }
    case "order-tracking": return page(<Form kind="track" label="Track order"><Field name="id" label="Order reference" value={scalar(query.id)}/><Field name="email" label="Order email address" type="email"/></Form>);
    case "login": return page(<Login/>);
    case "register": return page(<Form kind="register" label="Create account"><Field name="name" label="Full name"/><Field name="email" label="Email address" type="email"/><Field name="password" label="Password (at least 8 characters)" type="password"/></Form>);
    case "forgot-password": return page(<Form kind="forgot-password" label="Send reset link"><Field name="email" label="Email address" type="email"/></Form>);
    case "reset-password": return page(<Form kind="reset-password" label="Update password"><input type="hidden" name="token" value={scalar(query.token)}/><Field name="password" label="New password" type="password"/></Form>);
    case "account":
    case "account/orders":
    case "account/appointments":
    case "account/addresses": {
      const user = await currentUser();
      if (!user) redirect("/login");
      if (path==="account") return page(<><p>Welcome, {user.name}.</p><div className="link-grid"><Link href="/account/orders">My Orders</Link><Link href="/account/appointments">My Appointments</Link><Link href="/account/addresses">Saved Addresses</Link>{user.role==="ADMIN" && <Link href="/admin">Administration</Link>}</div><Logout/></>);
      if (path==="account/addresses") {
        const items = await addresses(user.id);
        return page(<>{items.map(a=><div className="panel" key={a.id}><p>{String(a.data.name)} · {String(a.data.address)}, {String(a.data.city)} {String(a.data.pin)}</p><Form kind="delete-address" label="Remove"><input type="hidden" name="id" value={a.id}/></Form></div>)}<h2>Add an address</h2><Form kind="add-address" label="Save address"><AddressFields/></Form></>);
      }
      const list = (await entries(path==="account/orders" ? "orders":"appointments",user.email)).filter(record=>record.data.ownerId===user.id);
      return page(list.length ? list.map(record=><div className="panel" key={record.id}><strong>{record.id}</strong><p>{record.status}</p>{path==="account/appointments" && <><p>{String(record.data.serviceName)} · {String(record.data.date)} at {String(record.data.time)} IST</p>{record.status==="Confirmed" && <Form kind="cancel-appointment" label="Cancel appointment"><input type="hidden" name="id" value={record.id}/></Form>}</>}</div>) : <p>Your history is empty.</p>);
    }
    case "faq": return page(<><details className="panel"><summary>How do I track my order?</summary><p>Use your reference and email on the <Link href="/order-tracking">Order Tracking</Link> page.</p></details><details className="panel"><summary>How do I cancel my appointment?</summary><p>Sign in and open My Appointments. You can cancel online more than 24 hours before the scheduled time.</p></details><details className="panel"><summary>Can I pay cash on delivery?</summary><p>Cash on delivery is available through checkout.</p></details></>);
  }
  notFound();
}