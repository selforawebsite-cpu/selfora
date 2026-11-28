import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { readFile } from "node:fs/promises";
const db = new PrismaClient();
try {
  const catalog = JSON.parse(await readFile(new URL("../lib/catalog.json",import.meta.url),"utf8"));
  for (const product of catalog) {
    await db.product.upsert({where:{slug:product.slug},update:{},create:product});
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error("ADMIN_PASSWORD must be 12 to 72 bytes.");
    const existing = await db.user.findUnique({where:{email}});
    if (existing && existing.role !== "ADMIN") throw new Error("Choose an unused administrator email.");
    if (!existing) await db.user.create({data:{email,name:"SELFORA Administrator",role:"ADMIN",password:await hash(password,12)}});
  }
} finally { await db.$disconnect(); }