import { db } from "..";
import { eq } from "drizzle-orm";
import { Feed, feeds } from "../schema";

export async function createFeed(name: string, url: string, userId: string) {
  const [result] = await db.insert(feeds).values({ name: name, url: url, userId: userId }).returning();
  return result;
}

export async function getFeeds() {
    const results = await db.select().from(feeds);
    return results;
}

export async function getFeedByUrl(url: string): Promise<Feed> {
    const [results] = await db.select().from(feeds).where(eq(feeds.url, url));
    return results;
}