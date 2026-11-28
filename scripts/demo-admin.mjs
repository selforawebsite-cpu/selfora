import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12 || Buffer.byteLength(password) > 72) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12 to 72 bytes).");
const folder = process.env.SELFORA_DATA_DIR || ".data";
await mkdir(folder,{recursive:true});
let state;
try { state = JSON.parse(await readFile(folder + "/store.json","utf8")); }
catch (error) { if (error.code !== "ENOENT") throw error; state = {}; }
state.users ??= [];
const existing = state.users.find(user=>user.email===email);
if (existing && existing.role !== "ADMIN") throw new Error("Choose an unused administrator email.");
if (!existing) state.users.push({id:randomUUID(),email,name:"SELFORA Administrator",role:"ADMIN",password:await hash(password,12)});
await writeFile(folder + "/admin.tmp",JSON.stringify(state),{mode:0o600});
await rename(folder + "/admin.tmp",folder + "/store.json");