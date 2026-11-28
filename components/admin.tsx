"use client";
import { useState, type ChangeEvent } from "react";
import { adminAction } from "@/lib/actions";
import { Field, Form } from "@/components/forms";
import type { Settings } from "@/lib/settings";
import { type Product } from "@/lib/content";

export function ProductEditor({product:p,categories,uploadEnabled}:{product?:Product;categories:Settings["categories"];uploadEnabled:boolean}) {
  const [image,setImage] = useState(p?.image ?? "");
  const [uploadStatus,setUploadStatus] = useState("");
  const [uploading,setUploading] = useState(false);
  async function upload(event:ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 750000) {setUploadStatus("Choose an image under 750 KB.");return;}
    const data=new FormData();
    data.set("type","upload-image");
    data.set("image",file);
    setUploading(true);
    try {
      const result=await adminAction(data);
      if (result.image) setImage(result.image);
      setUploadStatus(result.message);
    } catch {setUploadStatus("Image upload failed.");}
    finally {setUploading(false);}
  }
  return <div className="split"><Form kind="admin" label="Save product"><input type="hidden" name="type" value="product"/>
    {p ? <input type="hidden" name="slug" value={p.slug}/> : <Field name="slug" label="Product slug"/>}
    <Field name="name" label="Name" value={p?.name}/><label>Category<select name="category" defaultValue={p?.category}>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
    <Field name="price" label="Selling price" type="number" value={p && String(p.price)}/><Field name="mrp" label="MRP" type="number" value={p && String(p.mrp)}/><Field name="stock" label="Stock units" type="number" value={p && String(p.stock)}/>
    <Field name="size" label="Size" value={p?.size}/><label>Local image path or Cloudinary URL<input name="image" value={image} onChange={e=>setImage(e.target.value)} required/></label>{uploadEnabled && <><label>Upload product image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} disabled={uploading}/></label><p role="status">{uploading ? "Uploading?" : uploadStatus}</p></>}
    <label>Description<textarea name="description" required defaultValue={p?.description}/></label><label>How to use<textarea name="usage" required defaultValue={p?.usage}/></label>
  </Form>{p && <Form kind="admin" label="Delete product"><input type="hidden" name="type" value="delete-product"/><input type="hidden" name="id" value={p.slug}/></Form>}</div>;
}
export function AdminStatus({kind,id}:{kind:"orders"|"appointments";id:string}) {
  const statuses = kind==="orders" ? ["Placed","Processing","Shipped","Delivered","Cancelled"] : ["Completed","Cancelled"];
  return <Form kind="admin" label="Update status"><input type="hidden" name="type" value={kind}/><input type="hidden" name="id" value={id}/><label>Status<select name="status">{statuses.map(status=><option key={status}>{status}</option>)}</select></label></Form>;
}

export function SettingsEditor({settings}:{settings:Settings}) {
  return <Form kind="admin" label="Save storefront settings"><input type="hidden" name="type" value="settings"/><label>Storefront settings JSON<textarea className="settings-input" name="settings" required defaultValue={JSON.stringify(settings,null,2)}/></label></Form>;
}
