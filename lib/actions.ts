"use server";

import { z } from "zod";
import { hash } from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { checkRate } from "@/lib/rate-limit";
import { calculateTotals, istDateTime, pinPattern } from "@/lib/commerce";
import { getSettings, saveSettings } from "@/lib/settings";
import { timeSlots, demo } from "@/lib/content";
import { uploadImage } from "@/lib/media";
import { sendMail } from "@/lib/mail";
import { gateway, validSignature } from "@/lib/razorpay";
import * as repo from "@/lib/repository";

const email = z.email().trim().toLowerCase();
const name = z.string().trim().min(2).max(100);
const password = z.string().min(8).refine(value => Buffer.byteLength(value) <= 72, "Use at most 72 bytes.");
const pin = z.string().regex(pinPattern,"Enter a valid six-digit Indian PIN code.");
const shippingAddress = z.object({name,phone:z.string().regex(/^[6-9][0-9]{9}$/,"Enter a valid Indian mobile number."),address:z.string().trim().min(8).max(240),city:z.string().trim().min(2).max(80),pin});
const checkoutSchema = shippingAddress.extend({email,coupon:z.string().max(30).default(""),cart:z.record(z.string().max(150),z.number().int().min(1).max(25))});
const digest = (token:string) => createHash("sha256").update(token).digest("hex");
type Result = { ok:boolean; message:string; redirect?:string; link?:string; totals?:ReturnType<typeof calculateTotals>; image?:string; payment?:{key:string;orderId:string;amount:number} };
const fail = (message:string):Result => ({ok:false,message});
const success = (message:string, options:Partial<Result> = {}):Result => ({ok:true,message,...options});
const fields = (body:FormData) => Object.fromEntries(body.entries());
const invalid = (error:z.ZodError):Result => fail(error.issues[0]?.message ?? "Check the form and try again.");

async function quote(body:FormData) {
  let cart:unknown;
  try { cart = JSON.parse(String(body.get("cart") ?? "{}")); }
  catch { return {error:fail("Your cart could not be read.")} as const; }
  const validated = checkoutSchema.safeParse({...fields(body),cart});
  if (!validated.success) return {error:invalid(validated.error)} as const;
  const {cart: quantities,coupon,...address} = validated.data;
  const items = Object.entries(quantities);
  if (!items.length || items.length > 50) return {error:fail("Add available products before checking out.")} as const;
  const catalog = await repo.getProducts();
  const lines = [];
  for (const [slug,quantity] of items) {
    const item = catalog.find(p => p.slug === slug);
    if (!item || item.stock < quantity) return {error:fail("An item is unavailable in that quantity.")} as const;
    lines.push({slug,quantity,price:item.price,name:item.name,size:item.size});
  }
  const {coupons} = await getSettings();
  if (coupon && !Object.hasOwn(coupons,coupon.trim().toUpperCase())) return {error:fail("That coupon is unavailable.")} as const;
  return {address,lines,totals:calculateTotals(lines.reduce((sum,item) => sum + item.quantity*item.price,0),coupon,coupons)} as const;
}

export async function submitForm(kind:string, body:FormData):Promise<Result> {
  try {
    const input = fields(body);
    switch (kind) {
      case "newsletter": {
        const value = email.safeParse(input.email);
        if (!value.success) return invalid(value.error);
        if (!await checkRate("newsletter:" + value.data,5)) return fail("Try again later.");
        await repo.subscribe(value.data);
        return success("You’re subscribed to SELFORA updates.");
      }
      case "contact": {
        const value = z.object({name,email,message:z.string().trim().min(10).max(2500)}).safeParse(input);
        if (!value.success) return invalid(value.error);
        if (!await checkRate("contact:" + value.data.email,5)) return fail("Try again later.");
        await repo.saveMessage(value.data.email,value.data);
        return success("Your message has been received.");
      }
      case "register": {
        const value = z.object({name,email,password}).safeParse(input);
        if (!value.success) return invalid(value.error);
        if (!await checkRate("register:" + value.data.email,5)) return fail("Try again later.");
        if (await repo.findUser(value.data.email)) return fail("An account already exists for this email.");
        await repo.createUser({...value.data,password:await hash(value.data.password,12)});
        return success("Account created.",{redirect:"/login"});
      }
      case "forgot-password": {
        const value = email.safeParse(input.email);
        if (!value.success) return invalid(value.error);
        const message = "If an account exists, a reset link will be sent.";
        if (!await checkRate("reset:" + value.data,4)) return success(message);
        if (!await repo.findUser(value.data)) return success(message);
        const token = randomBytes(32).toString("hex");
        await repo.requestReset(value.data,digest(token),new Date(Date.now()+30*60*1000));
        const path = "/reset-password?token=" + token;
        const mailed = await sendMail(value.data,"Reset your SELFORA password",new URL(path,process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").href);
        return success(message,{link:demo && !mailed ? path : undefined});
      }
      case "reset-password": {
        const value = z.object({token:z.string().regex(/^[a-f0-9]{64}$/),password}).safeParse(input);
        if (!value.success) return invalid(value.error);
        if (!await repo.applyReset(digest(value.data.token),await hash(value.data.password,12))) return fail("This reset link is invalid or expired.");
        return success("Password updated.",{redirect:"/login"});
      }
      case "start-payment": {
        const provider = gateway();
        if (!provider) return fail("Online payment is unavailable.");
        const result = await quote(body);
        if (result.error) return result.error;
        const {address,lines,totals} = result;
        if (!await checkRate("payment:" + address.email,6)) return fail("Try again later.");
        const remote = await provider.client.orders.create({amount:totals.total*100,currency:"INR",receipt:randomBytes(16).toString("hex")});
        const user = await currentUser();
        await repo.savePayment({id:remote.id,email:address.email,amount:totals.total*100,data:{address,lines,totals,ownerId:user?.email === address.email ? user.id : null}});
        return success("Online payment is ready.",{payment:{key:provider.id,orderId:remote.id,amount:totals.total*100}});
      }
      case "verify-payment": {
        const provider = gateway();
        if (!provider) return fail("Online payment is unavailable.");
        const proof = z.object({orderId:z.string().regex(/^order_[A-Za-z0-9]+$/),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string()}).safeParse(input);
        if (!proof.success) return invalid(proof.error);
        const {orderId,paymentId,signature} = proof.data;
        if (!validSignature(orderId,paymentId,signature,provider.secret)) return fail("Payment signature did not verify.");
        const pending = await repo.findPayment(orderId);
        if (!pending) return fail("Payment order is unavailable.");
        const remote = await provider.client.payments.fetch(paymentId);
        if (remote.order_id !== orderId || Number(remote.amount) !== pending.amount || remote.currency !== "INR" || remote.status !== "captured") return fail("Payment capture is pending or could not be verified.");
        const lines = z.array(z.object({slug:z.string(),price:z.number().int().positive(),quantity:z.number().int().positive()})).parse(pending.data.lines);
        const order = await repo.createOrder({email:pending.email,data:{...pending.data,method:"Razorpay test"},lines,paymentId});
        revalidatePath("/", "layout");
        return success("Payment verified.",{redirect:"/order-confirmation?id="+order.id});
      }
      case "quote":
      case "checkout": {
        const request = z.object({id:z.uuid(),email}).safeParse({id:input.requestId,email:input.email});
        if (kind === "checkout" && !request.success) return invalid(request.error);
        if (kind === "checkout" && request.success) {
          const previous = await repo.entryById("orders",request.data.id);
          if (previous?.email === request.data.email) return success("Order placed.",{redirect:"/order-confirmation?id=" + previous.id});
        }
        const result = await quote(body);
        if (result.error) return result.error;
        if (kind === "quote") return success("Order total updated.",{totals:result.totals});
        const { address,lines,totals } = result;
        if (!await checkRate("checkout:" + address.email,8)) return fail("Try again later.");
        const user = await currentUser();
        const order = await repo.createOrder({id:request.data?.id,email:address.email,data:{address,lines,totals,method:"Cash on delivery",ownerId:user?.email === address.email ? user.id : null},lines});
        await sendMail(address.email,"Your SELFORA order", "Your order reference is " + order.id);
        revalidatePath("/", "layout");
        return success("Order placed.",{redirect:"/order-confirmation?id=" + order.id});
      }
      case "appointment": {
        const value = z.object({name,email,phone:shippingAddress.shape.phone,service:z.string(),location:z.string().max(100),date:z.iso.date(),time:z.enum(timeSlots as [string,...string[]]),payment:z.literal("Pay at studio")}).safeParse(input);
        if (!value.success) return invalid(value.error);
        const {email:address,date,time,service,location} = value.data;
        const {services,locations} = await getSettings();
        if (!locations.includes(location)) return fail("Choose an available location.");
        const selected = services.find(item => item.slug === service);
        if (!selected) return fail("Choose an available service.");
        const now = new Date();
        const current = istDateTime(now);
        if (date < current.date || (date === current.date && time <= current.time) || date > istDateTime(new Date(now.getTime()+90*86400000)).date) return fail("Choose a future date within the next 90 days.");
        if (!await checkRate("appointment:" + address,8)) return fail("Try again later.");
        const key = [location,date,time].join("|");
        if ((await repo.occupiedSlots()).includes(key)) return fail("That time has already been booked.");
        const user = await currentUser();
        const booking = await repo.bookAppointment(address,{...value.data,serviceName:selected.name,price:selected.price,ownerId:user?.email === address ? user.id : null},key);
        await sendMail(address,"Your SELFORA appointment","Your appointment reference is " + booking.id);
        revalidatePath("/appointment");
        return success("Appointment booked.",{redirect:"/appointment-confirmation?id=" + booking.id});
      }
      case "cancel-appointment": {
        const user = await currentUser();
        if (!user) return fail("Sign in to manage appointments.");
        const item = (await repo.entries("appointments",user.email)).find(record => record.id === input.id && record.data.ownerId === user.id);
        if (!item || item.status !== "Confirmed") return fail("This appointment is unavailable.");
        if (Date.parse(item.data.date + "T" + item.data.time + ":00+05:30") - Date.now() < 24*60*60*1000) return fail("Only appointments more than 24 hours away can be cancelled online.");
        await repo.updateStatus("appointments",item.id,"Cancelled",user.email);
        revalidatePath("/account/appointments");
        return success("Appointment cancelled.");
      }
      case "add-address":
      case "delete-address": {
        const user = await currentUser();
        if (!user) return fail("Sign in to manage addresses.");
        if (kind === "delete-address") {
          const id = z.uuid().safeParse(input.id);
          if (!id.success) return invalid(id.error);
          await repo.deleteAddress(user.id,id.data);
        } else {
          const address = shippingAddress.safeParse(input);
          if (!address.success) return invalid(address.error);
          await repo.saveAddress(user.id,address.data);
        }
        revalidatePath("/account/addresses");
        return success(kind === "add-address" ? "Address saved." : "Address removed.");
      }
      case "review": {
        const user = await currentUser();
        if (!user) return fail("Sign in to submit a review.");
        const value = z.object({slug:z.string().min(1).max(100),rating:z.coerce.number().int().min(1).max(5),body:z.string().trim().min(10).max(900)}).safeParse(input);
        if (!value.success) return invalid(value.error);
        const purchased = (await repo.entries("orders",user.email)).some(order=>order.status==="Delivered" && order.data.ownerId===user.id && Array.isArray(order.data.lines) && order.data.lines.some(line=>line && typeof line==="object" && "slug" in line && line.slug===value.data.slug));
        if (!purchased) return fail("Reviews are available for delivered purchases linked to your account.");
        await repo.saveReview(user.id,value.data.slug,value.data.rating,value.data.body);
        revalidatePath("/products/"+value.data.slug);
        return success("Review submitted for moderation.");
      }
      case "track": {
        const value = z.object({email,id:z.uuid()}).safeParse(input);
        if (!value.success) return invalid(value.error);
        if (!await checkRate("track:" + value.data.email,12)) return fail("Try again later.");
        const order = (await repo.entries("orders",value.data.email)).find(item => item.id === value.data.id);
        return order ? success("Order status: " + order.status) : fail("No order matches that reference and email.");
      }
    }
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return fail("That record already exists or the selected time was just booked.");
    if (error instanceof Error && ["An item changed or is out of stock. Refresh your cart.","That time has already been booked.","An account already exists for this email."].includes(error.message)) return fail(error.message);
    console.error("SELFORA form failed",kind,error instanceof Error ? {name:error.name,source:error.stack?.split(String.fromCharCode(10))[1]?.trim(),code:"code" in error ? error.code : undefined} : undefined);
    return fail("Something went wrong. Please try again.");
  }
  return fail("Unsupported request.");
}

const productSchema = z.object({
  slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),name,category:z.string().regex(/^[a-z0-9-]+$/).max(100),
  price:z.coerce.number().int().min(1).max(1000000),mrp:z.coerce.number().int().min(1).max(1000000),stock:z.coerce.number().int().min(0).max(100000),
  size:z.string().trim().min(1).max(35),description:z.string().trim().min(1).max(1500),usage:z.string().trim().min(1).max(1000),
  image:z.string().max(350).regex(/^(?:\/images\/[a-z0-9/-]+\.(?:png|jpe?g|webp)|https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_/-]+\.(?:png|jpe?g|webp))$/),
}).refine(p => p.mrp >= p.price,{message:"MRP must be at least the selling price."});

export async function adminAction(body:FormData):Promise<Result> {
  const user = await currentUser();
  if (user?.role !== "ADMIN") return fail("Administrator access required.");
  const type = body.get("type");
  const id = String(body.get("id") ?? "");
  try {
    if (type === "upload-image") {
      const file = body.get("image");
      if (!(file instanceof File)) return fail("Choose an image to upload.");
      if (!await checkRate("upload:"+user.id,15)) return fail("Try again later.");
      return success("Image uploaded.",{image:await uploadImage(file)});
    }
    if (type === "product") {
      const value = productSchema.safeParse(fields(body));
      if (!value.success) return invalid(value.error);
      const {categories} = await getSettings();
      if (!categories.some(category=>category.slug===value.data.category)) return fail("Choose an available category.");
      await repo.saveProduct(value.data);
    } else if (type === "settings") {
      const raw = JSON.parse(String(body.get("settings")));
      await saveSettings(raw);
    } else if (type === "delete-product") {
      await repo.deleteProduct(id);
    } else if (type === "review") {
      const status = String(body.get("status"));
      if (!z.uuid().safeParse(id).success || !["approve","hide","delete"].includes(status)) return fail("Choose a valid review action.");
      await repo.moderateReview(id,status);
    } else if (type === "orders" || type === "appointments") {
      const status = String(body.get("status") ?? "");
      const allowed = type === "orders" ? ["Placed","Processing","Shipped","Delivered","Cancelled"] : ["Completed","Cancelled"];
      if (!z.uuid().safeParse(id).success || !allowed.includes(status)) return fail("Choose a valid status.");
      await repo.updateStatus(type,id,status);
    } else return fail("Unsupported request.");
    revalidatePath("/", "layout");
    return success("Changes saved.");
  } catch {
    return fail("Could not save changes. Check the values and try again.");
  }
}
