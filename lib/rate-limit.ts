import "server-only";
import { db } from "@/lib/repository";

const windowMs = 15 * 60 * 1000;
const attempts = new Map<string,{ count:number; until:number }>();
export async function checkRate(key:string,limit:number) {
  const now = Date.now();
  if (db) {
    const current = new Date(now);
    const expires = new Date(now + windowMs);
    const [record] = await db.$queryRaw<{count:number}[]>`
      INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${key}, 1, ${expires})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."expiresAt" <= ${current} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${current} THEN ${expires} ELSE "RateLimit"."expiresAt" END
      RETURNING "count"`;
    return record.count <= limit;
  }
  for (const [id,value] of attempts) if (value.until <= now) attempts.delete(id);
  const entry = attempts.get(key) ?? {count:0,until:now+windowMs};
  entry.count++;
  attempts.set(key,entry);
  return entry.count <= limit;
}