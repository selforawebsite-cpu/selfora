import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export function mediaEnabled() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export async function uploadImage(file:File) {
  if (!mediaEnabled()) throw new Error("Image uploads are unavailable.");
  if (file.size < 12 || file.size > 750000) throw new Error("Choose an image under 750 KB.");
  const blob = Buffer.from(await file.arrayBuffer());
  const isPng = blob.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex"));
  const isJpeg = blob.subarray(0,3).equals(Buffer.from("ffd8ff","hex"));
  const isWebp = blob.toString("ascii",0,4)==="RIFF" && blob.toString("ascii",8,12)==="WEBP";
  if (!isPng && !isJpeg && !isWebp) throw new Error("Choose a PNG, JPEG or WebP image.");
  cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET,secure:true});
  const result = await new Promise<string>((resolve,reject)=>{
    cloudinary.uploader.upload_stream({
      folder:"selfora/products",public_id:randomUUID(),resource_type:"image",allowed_formats:["png","jpg","jpeg","webp"],format:"webp",overwrite:false,
      transformation:[{width:1600,height:1600,crop:"limit",quality:"auto"}],
    },(error,image)=>error || !image ? reject(new Error("Image upload failed.")) : resolve(image.secure_url)).end(blob);
  });
  return result;
}
