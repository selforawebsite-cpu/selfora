import "server-only";
import { PrismaClient, type Prisma } from "@prisma/client";
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { products, type Product } from "@/lib/content";

type Entry = { id: string; email: string; data: Prisma.JsonObject; status: string; createdAt: string; slotKey?: string | null; paymentId?: string | null };
type Customer = {id:string; email:string; name:string; password:string; role:"CUSTOMER"|"ADMIN"; resetHash?:string|null; resetUntil?: Date|string|null};
type Address = { id:string; userId:string; data:Prisma.JsonObject };
type Payment = { id:string; email:string; amount:number; data:Prisma.JsonObject };
type Review = {id:string;userId:string;productSlug:string;rating:number;body:string;approved:boolean};
type State = { products: Product[]; users: Customer[]; orders:Entry[]; appointments:Entry[]; newsletter:string[]; messages:Entry[]; addresses:Address[]; payments:Payment[]; settings:Record<string,Prisma.JsonObject>; reviews:Review[] };
const folder = join(process.cwd(), process.env.SELFORA_DATA_DIR || ".data");
const statePath = join(folder, "store.json");
const initial = (): State => ({products, users:[], orders:[], appointments:[],newsletter:[],messages:[],addresses:[],payments:[],settings:{},reviews:[]});
const globalState = globalThis as typeof globalThis & { selforaDb?:PrismaClient; selforaWrites?:Promise<unknown> };
export const db = process.env.DATABASE_URL ? (globalState.selforaDb ??= new PrismaClient()) : undefined;
function requireDemo() {
  if (process.env.SELFORA_MODE === "production") throw new Error("DATABASE_URL is required in production mode.");
}
async function readState(): Promise<State> {
  requireDemo();
  try { return { ...initial(), ...JSON.parse(await readFile(statePath,"utf8")) }; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return initial();
  }
}
async function editState<T>(edit:(state:State)=>T):Promise<T> {
  const previous = globalState.selforaWrites ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const state = await readState();
    const result = edit(state);
    await mkdir(folder,{ recursive:true });
    const temporary = statePath + "." + randomUUID();
    await writeFile(temporary,JSON.stringify(state),{ mode:0o600 });
    try {
      for (let attempt=0; ; attempt++) {
        try {
          await rename(temporary,statePath);
          break;
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (attempt >= 6 || !["EPERM","EACCES","EBUSY"].includes(code ?? "")) throw error;
          await delay(15 * 2 ** attempt);
        }
      }
    } finally {
      await unlink(temporary).catch(()=>{});
    }
    return result;
  });
  globalState.selforaWrites = next;
  return next;
}
export async function getProducts(): Promise<Product[]> {
  return db ? db.product.findMany() : (await readState()).products;
}
export async function saveProduct(product:Product) {
  if (db) return db.product.upsert({where:{slug:product.slug},create:product,update:product});
  return editState(s => { s.products = [...s.products.filter(p => p.slug !== product.slug),product]; });
}
export async function deleteProduct(slug:string) {
  if (db) return db.product.deleteMany({where:{slug}});
  return editState(s => { s.products = s.products.filter(p => p.slug !== slug); });
}
export async function findUser(email:string):Promise<Customer | null> {
  return db ? db.user.findUnique({where:{email}}) : (await readState()).users.find(u => u.email === email) ?? null;
}
export async function createUser(user:Omit<Customer,"id"|"role"|"resetUntil">) {
  if (db) return db.user.create({data:user});
  return editState(s => {
    if (s.users.some(u => u.email === user.email)) throw new Error("An account already exists for this email.");
    const record:Customer = {...user,id:randomUUID(),role:"CUSTOMER"};
    s.users.push(record);
    return record;
  });
}
export async function requestReset(email:string,hash:string,expiry:Date) {
  if (db) return db.user.updateMany({where:{email},data:{resetHash:hash,resetUntil:expiry}});
  return editState(s => { const user = s.users.find(u => u.email === email); if (user) Object.assign(user,{resetHash:hash,resetUntil:expiry}); });
}
export async function applyReset(hash:string,password:string) {
  const now = new Date();
  if (db) return (await db.user.updateMany({where:{resetHash:hash,resetUntil:{gt:now}},data:{password,resetHash:null,resetUntil:null}})).count > 0;
  return editState(s => {
    const user = s.users.find(u => u.resetHash === hash && u.resetUntil && new Date(u.resetUntil) > now);
    if (!user) return false;
    Object.assign(user,{password,resetHash:null,resetUntil:null}); return true;
  });
}
const asEntry = (entry:{id:string;email:string;data:Prisma.JsonValue;status:string;createdAt:Date}):Entry => ({...entry,createdAt:entry.createdAt.toISOString(),data:entry.data as Prisma.JsonObject});
export async function entries(kind:"orders"|"appointments",email?:string):Promise<Entry[]> {
  if (db) {
    const query = {where:{email},orderBy:{createdAt:"desc" as const}};
    const records = kind === "orders" ? await db.order.findMany(query) : await db.appointment.findMany(query);
    return records.map(asEntry);
  }
  return (await readState())[kind].filter(r => !email || r.email === email).toReversed();
}
type OrderData = {id?:string;email:string; data:Prisma.JsonObject; lines:{slug:string;quantity:number;price:number}[]; paymentId?:string};
export async function createOrder({id,email,data,lines,paymentId}:OrderData):Promise<Entry> {
  if (db) return db.$transaction(async tx => {
    if (id) {
      const existing = await tx.order.findUnique({where:{id}});
      if (existing?.email===email) return asEntry(existing);
    }
    if (paymentId) {
      const existing = await tx.order.findUnique({where:{paymentId}});
      if (existing) return asEntry(existing);
    }
    for (const line of lines.toSorted((a,b)=>a.slug.localeCompare(b.slug))) {
      const result = await tx.product.updateMany({where:{slug:line.slug,price:line.price,stock:{gte:line.quantity}},data:{stock:{decrement:line.quantity}}});
      if (!result.count) throw new Error("An item changed or is out of stock. Refresh your cart.");
    }
    return asEntry(await tx.order.create({data:{id,email,data,paymentId}}));
  });
  return editState(s => {
    const existing = s.orders.find(o => (id && o.id===id) || (paymentId && o.paymentId===paymentId));
    if (existing && existing.email!==email) throw new Error("Order reference unavailable.");
    if (existing) return existing;
    for (const line of lines) {
      const p = s.products.find(item => item.slug === line.slug);
      if (!p || p.stock < line.quantity || p.price !== line.price) throw new Error("An item changed or is out of stock. Refresh your cart.");
      p.stock -= line.quantity;
    }
    const order = {id:id ?? randomUUID(),email,data,paymentId,status:"Placed",createdAt:new Date().toISOString()};
    s.orders.push(order);
    return order;
  });
}
export async function bookAppointment(email:string,data:Prisma.JsonObject,slotKey:string):Promise<Entry> {
  if (db) return asEntry(await db.appointment.create({ data:{email,data,slotKey} }));
  return editState(s => {
    if (s.appointments.some(a => a.slotKey === slotKey)) throw new Error("That time has already been booked.");
    const record = {id:randomUUID(),email,data,slotKey,status:"Confirmed",createdAt:new Date().toISOString()};
    s.appointments.push(record);
    return record;
  });
}
export async function bookingContext() {
  return {now:Date.now(),occupied:await occupiedSlots()};
}
export async function entryById(kind:"orders"|"appointments",id:string) {
  if (db) {
    const record = kind === "orders" ? await db.order.findUnique({where:{id}}) : await db.appointment.findUnique({where:{id}});
    return record ? asEntry(record) : null;
  }
  return (await readState())[kind].find(record=>record.id===id) ?? null;
}
export async function occupiedSlots() {
  if (db) return (await db.appointment.findMany({where:{slotKey:{not:null}},select:{slotKey:true}})).map(a => a.slotKey);
  return (await readState()).appointments.flatMap(a => a.slotKey ? [a.slotKey] : []);
}
export async function updateStatus(kind:"orders"|"appointments",id:string,status:string,email?:string) {
  if (db) {
    return kind === "orders" ? db.order.updateMany({where:{id,email},data:{status}}) : db.appointment.updateMany({where:{id,email},data:{status,...(status === "Cancelled" ? {slotKey:null} : {})}});
  }
  return editState(s => {
    const item = s[kind].find(r => r.id === id && (!email || r.email === email));
    if (item) { item.status = status; if (status === "Cancelled" && kind === "appointments") item.slotKey = null; }
  });
}
export async function subscribe(email:string) {
  if (db) return db.newsletterSubscriber.upsert({where:{email},create:{email},update:{}});
  return editState(s => { if (!s.newsletter.includes(email)) s.newsletter.push(email); });
}
export async function saveMessage(email:string,data:Prisma.JsonObject) {
  if (db) return db.contactMessage.create({data:{email,data}});
  return editState(s => { s.messages.push({email,data,id:randomUUID(),status:"New",createdAt:new Date().toISOString()}); });
}
export async function addresses(userId:string):Promise<Address[]> {
  if (db) return (await db.address.findMany({where:{userId}})).map(a => ({...a,data:a.data as Prisma.JsonObject}));
  return (await readState()).addresses.filter(a => a.userId === userId);
}
export async function saveAddress(userId:string,data:Prisma.JsonObject) {
  if (db) return db.address.create({data:{userId,data}});
  return editState(s => { s.addresses.push({ id:randomUUID(),userId,data }); });
}
export async function deleteAddress(userId:string,id:string) {
  if (db) return db.address.deleteMany({where:{userId,id}});
  return editState(s => { s.addresses = s.addresses.filter(a => a.userId !== userId || a.id !== id); });
}
export async function savePayment(payment:Payment) {
  if (db) return db.payment.create({data:payment});
  return editState(s => { s.payments.push(payment); });
}
export async function findPayment(id:string):Promise<Payment|null> {
  if (db) { const p = await db.payment.findUnique({where:{id}}); return p ? {...p,data:p.data as Prisma.JsonObject} : null; }
  return (await readState()).payments.find(p => p.id === id) ?? null;
}
export async function customerCount() {
  return db ? db.user.count({where:{role:"CUSTOMER"}}) : (await readState()).users.filter(user=>user.role==="CUSTOMER").length;
}

export async function readSetting(key:string) {
  if (db) return (await db.websiteSetting.findUnique({where:{key}}))?.data as Prisma.JsonObject | undefined;
  return (await readState()).settings[key];
}
export async function writeSetting(key:string,data:Prisma.JsonObject) {
  if (db) return db.websiteSetting.upsert({where:{key},create:{key,data},update:{data}});
  return editState(s=>{s.settings[key]=data;});
}

export async function listReviews(productSlug?:string) {
  if (db) return db.review.findMany({where:productSlug ? {productSlug,approved:true} : {},orderBy:{createdAt:"desc"}});
  return (await readState()).reviews.filter(item=>!productSlug || (item.productSlug===productSlug && item.approved)).toReversed();
}
export async function saveReview(userId:string,productSlug:string,rating:number,body:string) {
  if (db) return db.review.upsert({where:{userId_productSlug:{userId,productSlug}},update:{rating,body,approved:false},create:{userId,productSlug,rating,body}});
  return editState(s=>{
    const existing = s.reviews.find(item=>item.userId===userId && item.productSlug===productSlug);
    if (existing) Object.assign(existing,{rating,body,approved:false});
    else s.reviews.push({id:randomUUID(),userId,productSlug,rating,body,approved:false});
  });
}
export async function moderateReview(id:string,action:string) {
  if (db) return action==="delete" ? db.review.deleteMany({where:{id}}) : db.review.updateMany({where:{id},data:{approved:action==="approve"}});
  return editState(s=>{
    if (action==="delete") s.reviews=s.reviews.filter(item=>item.id!==id);
    else {
      const review=s.reviews.find(item=>item.id===id);
      if (review) review.approved=action==="approve";
    }
  });
}
export async function listCustomers() {
  if (db) return db.user.findMany({where:{role:"CUSTOMER"},select:{id:true,name:true,email:true},orderBy:{email:"asc"},take:100});
  return (await readState()).users.filter(user=>user.role==="CUSTOMER").slice(0,100).map(({id,name,email})=>({id,name,email}));
}
