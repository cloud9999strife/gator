import { db } from "..";
import { eq, asc, sql } from "drizzle-orm";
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

export async function markFeedFetched(feedId: string) {
  await db.update(feeds).set({
    lastFetchedAt: new Date(),
    updatedAt: new Date(),
  })
  .where(eq(feeds.id, feedId));
}

export async function getNextFeedToFetch(): Promise<Feed | null> {
  const [oldestFeed] = await db.select().from(feeds)
  .orderBy(sql`${feeds.lastFetchedAt} ASC NULLS FIRST`)
  .limit(1)

  return oldestFeed ?? null;
}