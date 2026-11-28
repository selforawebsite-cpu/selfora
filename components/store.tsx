"use client";

import type { Settings } from "@/lib/settings";
import { Lotus } from "./lotus";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Heart, Menu, Search, ShoppingCart, User, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { discount, rupees, type Product } from "@/lib/content";

type Store = {
  cart: Record<string, number>;
  wishlist: string[];
  setQuantity: (id: string, quantity: number) => void;
  add: (id: string, quantity?: number) => void;
  toggle: (id: string) => void;
  clear: () => void;
};
export const useStore = create<Store>()(persist((set, get) => ({
  cart: {}, wishlist: [],
  setQuantity(id, quantity) {
    const cart = { ...get().cart };
    if (quantity > 0) cart[id] = Math.min(25, quantity);
    else delete cart[id];
    set({ cart });
  },
  add(id, quantity = 1) { get().setQuantity(id, (get().cart[id] ?? 0) + quantity); },
  toggle(id) {
    const { wishlist } = get();
    set({ wishlist: wishlist.includes(id) ? wishlist.filter(item => item !== id) : [...wishlist,id] });
  },
  clear() { set({ cart: {} }); }
}), { name: "selfora-shop", skipHydration: true }));

export function Brand() {
  return <Link className="brand" href="/" aria-label="Selfora home"><Image unoptimized src="/images/logo/lotus.png" alt="" width="65" height="63"/><span>SELFORA<small>EMBRACE YOUR RADIANCE</small></span></Link>;
}

export function Header({ products, categories, services, contactPhone }: { products: Product[]; categories:Settings["categories"];services:Settings["services"];contactPhone:string }) {
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState("");
  const cart = useStore(s => s.cart);
  const wishlist = useStore(s => s.wishlist);
  const reduced = useReducedMotion();
  useEffect(() => { void useStore.persist.rehydrate(); }, []);
  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") { setDrawer(false); setSearch(false); setMenu(false); }
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, []);
  const count = Object.values(cart).reduce((total, amount) => total + amount, 0);
  const suggestions = query.trim() ? products.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,5) : [];
  return <>
    <div className="announcement"><div><Lotus className="announcement-mark"/> A New Beauty Journey Begins <i/> <span>Premium Beauty Products</span><i/><span>Expert Services</span><i/><span>Complete Care – All in One Place</span></div><div>{contactPhone && <a href={"tel:" + contactPhone}>{contactPhone}</a>}<Link href="/appointment">◷ &nbsp;Book a Service</Link></div></div>
    <header className="site-header">
      <button className="icon mobile-menu" aria-label="Toggle navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      <Brand/>
      <nav className={menu ? "main-nav open" : "main-nav"} aria-label="Main navigation" onClick={event => { if ((event.target as HTMLElement).closest("a")) setMenu(false); }}>
        <Link href="/">Home</Link>
        <div className="nav-group"><Link href="/shop">Shop <ChevronDown size={13}/></Link><div className="dropdown">{categories.map(c => <Link key={c.slug} href={"/" + c.slug}>{c.name}</Link>)}<Link href="/best-sellers">Best Sellers</Link><Link href="/new-arrivals">New Arrivals</Link></div></div>
        <div className="nav-group"><Link href="/beauty-services">Beauty Services <ChevronDown size={13}/></Link><div className="dropdown">{services.map(({name,slug}) => <Link href={"/services/" + slug} key={slug}>{name}</Link>)}</div></div>
        <Link href="/wellness">Wellness</Link><Link href="/about-us">About Us</Link><Link href="/blog">Blog</Link><Link href="/contact">Contact</Link>
      </nav>
      <div className="header-actions">
        <button className="icon" aria-label="Search" aria-expanded={search} onClick={() => setSearch(!search)}><Search size={21}/></button>
        <Link className="icon account-icon" href="/account" aria-label="Account"><User size={23}/></Link>
        <Link className="icon wishlist-icon" href="/wishlist" aria-label={"Wishlist, " + wishlist.length + " items"}><Heart size={23}/><small>{wishlist.length}</small></Link>
        <button className="icon" aria-label={"Cart, " + count + " items"} onClick={() => setDrawer(true)}><ShoppingCart size={23}/><small>{count}</small></button>
        <Link className="button header-book" href="/appointment"><CalendarDays size={18}/>Book Appointment</Link>
      </div>
      {search && <div className="search-panel"><form action="/search"><input autoFocus name="q" aria-label="Search products" placeholder="Search products" value={query} onChange={e => setQuery(e.target.value)}/><button className="button">Search</button></form>{suggestions.map(p => <Link key={p.slug} href={"/products/" + p.slug} onClick={() => setSearch(false)}>{p.name}</Link>)}</div>}
    </header>
    <AnimatePresence>{drawer && <motion.div className="overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={() => setDrawer(false)}><motion.aside role="dialog" aria-modal="true" aria-label="Shopping cart" className="drawer" initial={{x:reduced ? 0 : "100%"}} animate={{x:0}} exit={{x:reduced ? 0 : "100%"}} onClick={e => e.stopPropagation()}><div className="drawer-heading"><h2>Your bag</h2><button autoFocus className="icon" aria-label="Close cart" onClick={() => setDrawer(false)}><X/></button></div><CartLines products={products}/><Link className="button" href="/cart" onClick={() => setDrawer(false)}>View cart</Link></motion.aside></motion.div>}</AnimatePresence>
    <nav className="bottom-nav" aria-label="Mobile shortcuts"><Link href="/">Home</Link><Link href="/shop">Shop</Link><Link href="/wishlist">Wishlist</Link><Link href="/cart">Cart ({count})</Link><Link href="/account">Account</Link></nav>
  </>;
}

export function CartLines({ products }: { products: Product[] }) {
  const cart = useStore(s => s.cart);
  const setQuantity = useStore(s => s.setQuantity);
  const lines = products.filter(p => cart[p.slug]);
  const unavailable = Object.keys(cart).filter(slug => !products.some(p=>p.slug===slug));
  if (!lines.length && !unavailable.length) return <p>Your bag is empty.</p>;
  return <div className="cart-lines">{lines.map(p => <div key={p.slug}><Link href={"/products/" + p.slug}>{p.name}</Link><input aria-label={"Quantity for " + p.name} type="number" min="1" max={p.stock} value={cart[p.slug]} onChange={e => setQuantity(p.slug, e.target.valueAsNumber || 1)}/><strong>{rupees(p.price * cart[p.slug])}</strong><button type="button" className="text-button" onClick={() => setQuantity(p.slug,0)}>Remove</button></div>)}{unavailable.map(slug=><div key={slug}><p>{slug.replaceAll("-"," ")} is unavailable.</p><button className="text-button" type="button" onClick={()=>setQuantity(slug,0)}>Remove</button></div>)}<p>Subtotal <strong>{rupees(lines.reduce((total,p) => total + p.price * cart[p.slug],0))}</strong></p></div>;
}

export function ProductCard({ product: p }: { product: Product }) {
  const add = useStore(s => s.add);
  const toggle = useStore(s => s.toggle);
  const saved = useStore(s => s.wishlist.includes(p.slug));
  const [added, setAdded] = useState(false);
  const [quick, setQuick] = useState(false);
  return <article className="product-card"><Link href={"/products/" + p.slug} className="product-image"><Image unoptimized={p.image.startsWith("/")} src={p.image} alt={p.name} width="176" height="111"/></Link>
    <div className="product-tools"><button className="icon" aria-label={saved ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={saved} onClick={() => toggle(p.slug)}><Heart size={17} fill={saved ? "currentColor" : "none"}/></button><button className="icon" aria-label={"Quick view " + p.name} onClick={() => setQuick(!quick)}><Search size={16}/></button></div>
    <Link className="product-name" href={"/products/" + p.slug}>{p.name}</Link><p className="price"><strong>{rupees(p.price)}</strong> <del>{rupees(p.mrp)}</del> <span>({discount(p.price,p.mrp)}% Off)</span></p>
    <button className="button add" disabled={!p.stock} onClick={() => { add(p.slug); setAdded(true); window.setTimeout(() => setAdded(false),1200); }}><ShoppingCart size={15}/>{p.stock ? added ? "Added to Cart" : "Add to Cart" : "Sold out"}</button>
    {quick && <div className="quick-view"><p>{p.description}</p><Link href={"/products/" + p.slug}>View details <ArrowRight size={14}/></Link></div>}
  </article>;
}

export function Carousel({ products }: { products: Product[] }) {
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  function step(direction: number) {
    const node = track.current;
    if (!node) return;
    const first = node.firstElementChild;
    if (!first) return;
    const end = node.scrollWidth - node.clientWidth;
    const next = direction > 0 && node.scrollLeft >= end - 2 ? 0 : direction < 0 && node.scrollLeft <= 2 ? end : node.scrollLeft + direction * first.getBoundingClientRect().width;
    node.scrollTo({ left: next, behavior: reduced ? "instant" : "smooth" });
  }
  return <div className="carousel"><button className="round carousel-prev" aria-label="Previous products" onClick={() => step(-1)}><ChevronLeft/></button><div ref={track} className="product-track" tabIndex={0} aria-label="Featured products">{[...products, ...products.slice(0,1)].map((p,i) => <ProductCard key={p.slug + i} product={p}/>)}</div><button className="round carousel-next" aria-label="Next products" onClick={() => step(1)}><ChevronRight/></button></div>;
}

export function HeroCopy({line}:{line:string}) {
  const reduced = useReducedMotion();
  return <motion.div className="hero-copy" initial={false} animate={reduced ? undefined : { y:[5,0], opacity:[0.82,1] }} transition={{ duration:0.65 }}><p className="eyebrow">OFFICIAL</p><h1>LAUNCH</h1><p className="hero-line">{line}</p><div className="lotus-divider" aria-hidden="true"><span/><Lotus/><span/></div><Link href="/shop" className="button hero-button">Explore Collection <ArrowRight size={21}/></Link></motion.div>;
}

export function Wishlist({ products }: { products: Product[] }) {
  const ids = useStore(s => s.wishlist);
  const saved = products.filter(p => ids.includes(p.slug));
  return saved.length ? <div className="product-grid">{saved.map(p => <ProductCard key={p.slug} product={p}/>)}</div> : <p>Your wishlist is empty. <Link href="/shop">Explore the collection</Link></p>;
}
