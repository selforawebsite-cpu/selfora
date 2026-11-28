import { notFound, redirect } from "next/navigation";
import { Form } from "@/components/forms";
import { AdminStatus, ProductEditor, SettingsEditor } from "@/components/admin";
import { mediaEnabled } from "@/lib/media";
import { getSettings } from "@/lib/settings";
import { currentUser } from "@/lib/auth";
import { rupees } from "@/lib/content";
import { customerCount, entries, getProducts, listCustomers, listReviews } from "@/lib/repository";

export const metadata = {title:"Administration",robots:{index:false,follow:false}};
export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") notFound();
  const [orders,appointments,products,customers,settings,customerList,reviews] = await Promise.all([entries("orders"),entries("appointments"),getProducts(),customerCount(),getSettings(),listCustomers(),listReviews()]);
  const delivered = orders.filter(o=>o.status==="Delivered");
  const revenue = delivered.reduce((sum,o)=>sum+Number((o.data.totals as {total?:number})?.total ?? 0),0);
  const metrics = [["Delivered order value",rupees(revenue)],["Orders",orders.length],["Customers",customers],["Appointments",appointments.length]];
  const sales = new Map<string,number>();
  for (const order of delivered) {
    const day=order.createdAt.slice(0,10);
    sales.set(day,(sales.get(day) ?? 0)+Number((order.data.totals as {total?:number})?.total ?? 0));
  }
  const chart=[...sales].sort(([a],[b])=>a.localeCompare(b)).slice(-14);
  const peak=Math.max(1,...chart.map(([,value])=>value));
  return <section className="page"><h1>Administration</h1><div className="product-grid">{metrics.map(([label,value])=><div className="panel" key={label}><strong>{label}</strong><p>{value}</p></div>)}</div>
    <h2>Delivered sales by day</h2>{chart.length ? <div className="panel">{chart.map(([day,value])=><div className="chart-row" key={day}><time dateTime={day}>{day}</time><meter aria-label={"Delivered sales on "+day} value={value} min={0} max={peak}/><strong>{rupees(value)}</strong></div>)}</div> : <p>Delivered orders appear here.</p>}
    <h2>Products and inventory</h2><details className="panel"><summary>Add a product</summary><ProductEditor categories={settings.categories} uploadEnabled={mediaEnabled()}/></details>{products.map(p=><details className="panel" key={p.slug}><summary>{p.name} · {p.stock} in stock</summary><ProductEditor product={p} categories={settings.categories} uploadEnabled={mediaEnabled()}/></details>)}
    <h2>Storefront content</h2><details className="panel"><summary>Categories, services, locations, blog, coupons, banners, SEO and contact</summary><SettingsEditor settings={settings}/></details>
    <h2>Customers</h2><details className="panel"><summary>View customer directory</summary>{customerList.length ? customerList.map(customer=><p key={customer.id}>{customer.name} ? {customer.email}</p>) : <p>No customers yet.</p>}</details>
    <h2>Reviews</h2>{reviews.length ? reviews.map(review=><div className="panel" key={review.id}><strong>{review.productSlug} ? {review.rating} / 5 ? {review.approved ? "Published" : "Pending"}</strong><p>{review.body}</p><Form kind="admin" label="Apply moderation"><input type="hidden" name="type" value="review"/><input type="hidden" name="id" value={review.id}/><label>Action<select name="status"><option value="approve">Publish</option><option value="hide">Hide</option><option value="delete">Delete</option></select></label></Form></div>) : <p>No reviews yet.</p>}
    <h2>Orders</h2>{orders.length ? orders.map(o=><div className="panel" key={o.id}><p>{o.id} · {o.email} · {o.status}</p><AdminStatus kind="orders" id={o.id}/></div>) : <p>No orders yet.</p>}
    <h2>Appointments</h2>{appointments.length ? appointments.map(a=><div className="panel" key={a.id}><p>{a.id} · {a.email} · {a.status} · {String(a.data.date)} {String(a.data.time)}</p><AdminStatus kind="appointments" id={a.id}/></div>) : <p>No appointments yet.</p>}
  </section>;
}