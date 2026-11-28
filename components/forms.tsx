"use client";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { adminAction, submitForm } from "@/lib/actions";
import { CartLines, useStore } from "@/components/store";
import { demo, rupees, timeSlots, type Product } from "@/lib/content";
import type { Settings } from "@/lib/settings";
import { istDateTime, pinPattern } from "@/lib/commerce";

type Result = Awaited<ReturnType<typeof submitForm>>;
export function Form({ kind,children,label,onSuccess }: { kind:string;children:ReactNode;label:string;onSuccess?:()=>void }) {
  const [result,setResult] = useState<Result>();
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  async function handle(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const result = kind === "admin" ? await adminAction(data) : await submitForm(kind,data);
      setResult(result);
      if (result.ok) {
        onSuccess?.();
        if (result.redirect) router.push(result.redirect);
        else router.refresh();
      }
    } catch {
      setResult({ok:false,message:"Try again in a moment."});
    } finally {
      setBusy(false);
    }
  }
  return <form className="form" onSubmit={handle}>{children}<button className="button" disabled={busy}>{busy ? "Please wait…" : label}</button>{result && <p role="status" className="status">{result.message} {result.link && <Link href={result.link}>Open demo reset link</Link>}</p>}</form>;
}

export function Field({ name,label,type="text",value,required=true }: { name:string;label:string;type?:string;value?:string;required?:boolean }) {
  return <label>{label}<input name={name} type={type} defaultValue={value} required={required} autoComplete={name === "pin" ? "postal-code" : name === "password" ? "new-password" : undefined}/></label>;
}
export function Newsletter() {
  return <Form kind="newsletter" label="Subscribe"><Field name="email" label="Email address" type="email"/></Form>;
}

export function Login() {
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  async function handle(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const result = await signIn("credentials",{email:data.get("email"),password:data.get("password"),redirect:false});
      if (!result?.ok) setStatus("Check your email and password.");
      else { router.push("/account"); router.refresh(); }
    } catch { setStatus("Sign-in is temporarily unavailable."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={handle} className="form"><Field name="email" label="Email address" type="email"/><label>Password<input type="password" name="password" autoComplete="current-password" required/></label><button className="button" disabled={busy}>Sign in</button><p role="status">{status}</p><Link href="/forgot-password">Forgot password?</Link><Link href="/register">Create an account</Link></form>;
}
export function Logout() {
  return <button className="button" onClick={() => void signOut({callbackUrl:"/"})}>Sign out</button>;
}
export function AddressFields({ values = {} }: { values?:Record<string,string> }) {
  return <><Field name="name" label="Full name" value={values.name}/><Field name="phone" label="Mobile number" type="tel" value={values.phone}/><Field name="address" label="Street address" value={values.address}/><Field name="city" label="City" value={values.city}/><Field name="pin" label="PIN code" value={values.pin}/></>;
}
type PaymentProof = {razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string};
type GatewayOptions = {key:string;order_id:string;amount:number;currency:string;name:string;handler:(proof:PaymentProof)=>void;modal:{ondismiss:()=>void}};
type RazorpayWindow = Window & {Razorpay?:new (options:GatewayOptions)=>{open:()=>void;on:(event:string,handler:()=>void)=>void}};
let scriptLoad:Promise<void>|undefined;
function loadGateway() {
  scriptLoad ??= new Promise<void>((resolve,reject)=>{
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = ()=>resolve();
    script.onerror = ()=>{script.remove();scriptLoad=undefined;reject(new Error("Payment script could not load."));};
    document.head.append(script);
  });
  return scriptLoad;
}
export function Checkout({ products,saved,email,online }: {products:Product[];saved:Record<string,string>[];email?:string;online:boolean}) {
  const cart = useStore(s => s.cart);
  const clear = useStore(s => s.clear);
  const router = useRouter();
  const [status,setStatus] = useState("");
  const [totals,setTotals] = useState<Result["totals"]>();
  const orderRequest = useRef<string>(null);
  const [busy,setBusy] = useState(false);
  const [selected,setSelected] = useState(-1);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("cart",JSON.stringify(cart));
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const kind = submitter?.value === "checkout" ? "checkout" : submitter?.value === "online" ? "start-payment" : "quote";
    if (kind === "checkout") {
      orderRequest.current ??= crypto.randomUUID();
      data.set("requestId",orderRequest.current);
    }
    setBusy(true);
    try {
      const result = await submitForm(kind,data);
      setStatus(result.message);
      if (result.totals) setTotals(result.totals);
      if (result.payment) {
        await loadGateway();
        const Razorpay = (window as RazorpayWindow).Razorpay;
        if (!Razorpay) throw new Error("Payment unavailable.");
        await new Promise<void>(resolve=>{
          const payment = new Razorpay({key:result.payment!.key,order_id:result.payment!.orderId,amount:result.payment!.amount,currency:"INR",name:"SELFORA",
            modal:{ondismiss:()=>{setStatus("Payment window closed.");resolve();}},
            handler:async proof=>{
              try {
                const data = new FormData();
                data.set("orderId",proof.razorpay_order_id);
                data.set("paymentId",proof.razorpay_payment_id);
                data.set("signature",proof.razorpay_signature);
                const confirmation = await submitForm("verify-payment",data);
                setStatus(confirmation.message);
                if (confirmation.ok && confirmation.redirect) {clear();router.push(confirmation.redirect);}
              } catch {setStatus("Payment verification failed. Keep your Razorpay reference.");}
              finally {resolve();}
            }
          });
          payment.on("payment.failed",()=>setStatus("Payment failed. You can retry in the payment window."));
          payment.open();
        });
      }
      if (result.ok && result.redirect) { clear(); router.push(result.redirect); }
    } catch { setStatus("Checkout is temporarily unavailable."); }
    finally { setBusy(false); }
  }
  return <div className="split"><div><form className="form" onSubmit={submit} onChange={()=>{setTotals(undefined);orderRequest.current=null;}}><Field name="email" label="Email address" type="email" value={email}/>{saved.length > 0 && <label>Saved address<select value={selected} onChange={e=>setSelected(Number(e.target.value))}><option value={-1}>Enter another address</option>{saved.map((a,i)=><option value={i} key={i}>{a.address}, {a.city}</option>)}</select></label>}<AddressFields key={selected} values={saved[selected]}/><Field name="coupon" label="Coupon code (optional)" required={false}/><p>Payment · Cash on delivery</p><button className="button" value="quote" disabled={busy || !Object.keys(cart).length}>Calculate total</button><button className="button" value="checkout" disabled={busy || !Object.keys(cart).length || !totals}>Place order</button>{online && <button className="button" value="online" disabled={busy || !Object.keys(cart).length || !totals}>Pay online (Razorpay test)</button>}<p role="status">{status}</p></form></div><div className="panel"><h2>Order summary</h2><CartLines products={products}/>{totals && <><p>Shipping {rupees(totals.shipping)}</p><p>Discount {rupees(totals.discount)}</p><strong>Total {rupees(totals.total)}</strong></>}</div></div>;
}

export function Booking({ service,occupied,email,now,services,locations }: {service?:string;occupied:(string|null)[];email?:string;now:number;services:Settings["services"];locations:string[]}) {
  const today = istDateTime(new Date(now));
  const [date,setDate] = useState(today.date);
  const [time,setTime] = useState("");
  const [location,setLocation] = useState(locations[0]);
  const [selected,setSelected] = useState(service ?? "");
  const options = timeSlots.filter(t => !occupied.includes([location,date,t].join("|")) && (date > today.date || t > today.time));
  const details = services.find(s=>s.slug===selected);
  return <Form kind="appointment" label="Confirm appointment">
    <label>Service<select name="service" value={selected} onChange={e=>setSelected(e.target.value)} required><option value="">Choose a service</option>{services.map(s=><option key={s.slug} value={s.slug}>{s.name} · {rupees(s.price)}</option>)}</select></label>
    <label>Location<select name="location" value={location} onChange={e=>{setLocation(e.target.value);setTime("");}}>{locations.map(item=><option key={item}>{item}</option>)}</select></label>
    <label>Date<input type="date" name="date" min={today.date} max={istDateTime(new Date(now+90*86400000)).date} value={date} onChange={e=>{setDate(e.target.value);setTime("");}} required/></label>
    <label>Time (IST)<select name="time" value={time} onChange={e=>setTime(e.target.value)} required><option value="">{options.length ? "Choose a time" : "No times available"}</option>{options.map(t=><option key={t}>{t}</option>)}</select></label>
    <Field name="name" label="Full name"/><Field name="email" label="Email address" type="email" value={email}/><Field name="phone" label="Mobile number" type="tel"/>
    <label>Payment<select name="payment"><option>Pay at studio</option></select></label>
    {details && time && <p className="panel">{details.name} · {date} at {time} IST · {details.duration} minutes · {rupees(details.price)}</p>}
  </Form>;
}

export function ProductControls({ product }: {product:Product}) {
  const [quantity,setQuantity] = useState(1);
  const [status,setStatus] = useState("");
  const [pin,setPin] = useState("");
  const [delivery,setDelivery] = useState("");
  const add = useStore(s=>s.add);
  const toggle = useStore(s=>s.toggle);
  const saved = useStore(s=>s.wishlist.includes(product.slug));
  const router = useRouter();
  return <><label>Size <select aria-label="Size"><option>{product.size}</option></select></label><label>Quantity <input aria-label="Quantity" type="number" min="1" max={product.stock} value={quantity} onChange={e=>setQuantity(Math.min(product.stock,Math.max(1,e.target.valueAsNumber || 1)))}/></label><p>{product.stock > 0 ? "In stock" : "Sold out"}</p><div className="chips detail-purchase"><button className="button" disabled={!product.stock} onClick={()=>{add(product.slug,quantity);setStatus("Added to your cart.");}}>Add to Cart</button><button className="button" disabled={!product.stock} onClick={()=>{add(product.slug,quantity);router.push("/checkout");}}>Buy Now</button><button className="text-button" onClick={()=>toggle(product.slug)}>{saved ? "Remove from wishlist" : "Save to wishlist"}</button></div><p role="status">{status}</p>
    <form className="form" onSubmit={event=>{event.preventDefault();setDelivery(pinPattern.test(pin) ? "PIN code format is valid. Delivery is calculated at checkout." : "Enter a valid six-digit Indian PIN code.");}}><label>Delivery PIN code<input inputMode="numeric" value={pin} onChange={e=>setPin(e.target.value)} maxLength={6}/></label><button className="button">Check PIN</button><p role="status">{delivery}</p></form></>;
}

export function ProductImage({product}:{product:Product}) {
  const [zoom,setZoom] = useState(false);
  const [image,setImage] = useState(0);
  const gallery = [{src:product.image,alt:product.name},{src:"/images/hero/collection.png",alt:"SELFORA launch collection"}];
  const photo = gallery[image];
  return <div className="detail-gallery"><button className="product-zoom" aria-label={zoom ? "Zoom out" : "Zoom in"} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}><Image unoptimized={photo.src.startsWith("/")} width="560" height="340" className="detail-photo" style={{transform:zoom ? "scale(1.65)" : undefined}} src={photo.src} alt={photo.alt}/></button><div className="chips" aria-label="Product photos">{gallery.map((item,index)=><button type="button" className="text-button" key={item.src} aria-pressed={image===index} onClick={()=>{setImage(index);setZoom(false);}}>{index===0 ? "Product photo" : "Collection photo"}</button>)}</div></div>;
}

export function DemoNotice() {
  return demo ? <p>Demo data and imagery are for preview.</p> : null;
}

export function ProductPair({ products }: {products:Product[]}) {
  const add=useStore(s=>s.add);
  const [added,setAdded]=useState(false);
  return <div className="panel"><p>{products.map(p=>p.name).join(" + ")}</p><strong>{rupees(products.reduce((sum,p)=>sum+p.price,0))}</strong><button className="button" onClick={()=>{products.forEach(p=>add(p.slug));setAdded(true);}}>{added ? "Added to Cart" : "Add both to cart"}</button></div>;
}
