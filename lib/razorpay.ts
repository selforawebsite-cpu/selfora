import "server-only";
import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";

export function gateway() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id?.startsWith("rzp_test_") || !secret) return null;
  return { client:new Razorpay({key_id:id,key_secret:secret}), id, secret };
}

export function validSignature(orderId:string,paymentId:string,signature:string,secret:string) {
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256",secret).update(orderId+"|"+paymentId).digest();
  return timingSafeEqual(expected,Buffer.from(signature,"hex"));
}