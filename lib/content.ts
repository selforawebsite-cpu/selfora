import catalog from "./catalog.json";

export type Product = (typeof catalog)[number];
export const products = catalog;
export const categories = [
  { slug: "skincare", name: "Skincare", line: "Nourish • Repair • Glow" },
  { slug: "haircare", name: "Haircare", line: "Strengthen • Hydrate • Shine" },
  { slug: "bodycare", name: "Bodycare", line: "Care • Moisturize • Protect" },
  { slug: "wellness", name: "Wellness", line: "Relax • Rejuvenate • Restore" },
];
export const services = [
  { slug: "facial-treatments", name: "Facial Treatments", price: 1399, duration: 60, description: "A guided cleansing and moisturizing facial tailored to your preferences." },
  { slug: "hair-treatments", name: "Hair Treatments", price: 1199, duration: 60, description: "A conditioning ritual with a scalp massage and hair care consultation." },
  { slug: "body-therapies", name: "Body Therapies", price: 1599, duration: 60, description: "A body care session with gentle exfoliation and moisturizer." },
  { slug: "wellness-rituals", name: "Wellness Rituals", price: 1799, duration: 60, description: "A quiet studio session designed around rest and relaxation." },
];
export const articles = [
  { slug: "simple-skincare-ritual", title: "A simple evening skincare ritual", text: "Start by cleansing gently to remove the day’s makeup and sunscreen. Pat your skin dry and apply a moisturizer while it is still slightly damp. Introduce new products one at a time so you can see how your skin responds." },
  { slug: "wash-day-ritual", title: "Make time for wash day", text: "Work shampoo into the scalp with your fingertips, then rinse thoroughly. Apply conditioner to the lengths and ends. Blot excess water with a towel and detangle gently, starting at the ends." }
];
export const rupees = (amount: number) => "₹" + amount.toLocaleString("en-IN");
export const discount = (price: number, mrp: number) => Math.round((1 - price / mrp) * 100);
export const demo = process.env.SELFORA_MODE !== "production";
export const studio = "Selfora Beauty Studio";
export const timeSlots = ["10:00", "11:30", "13:00", "14:30", "16:00", "17:30"];
export const contactPhone = process.env.NEXT_PUBLIC_CONTACT_PHONE;
export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;