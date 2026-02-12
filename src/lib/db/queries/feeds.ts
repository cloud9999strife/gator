import { db } from "..";
import { eq } from "drizzle-orm";
import { feeds, users } from "../schema";

export async function createFeed(name: string, url: string, userId: string) {
  const [result] = await db.insert(feeds).values({ name: name, url: url, userId: userId }).returning();
  return result;
}

// export async function getFeed(name: string) {
//     const [result] = await db.select().from(users).where(eq(users.name, name));
//     return result;
// }

export async function getFeeds() {
    const results = await db.select().from(feeds);
    return results;
}

// export async function resetUsers() {
//     await db.execute(`TRUNCATE TABLE users RESTART IDENTITY;`);
// }