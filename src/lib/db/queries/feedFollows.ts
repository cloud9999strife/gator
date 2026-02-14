import { db } from "..";
import { eq, and } from "drizzle-orm";
import { feedFollows, feeds, users } from "../schema";

export async function createFeedFollow(userId: string, feedId: string) {
    const [feedFollowsResult] = await db.insert(feedFollows).values({ userId: userId, feedId: feedId }).returning();
  
    const result = await db.select()
        .from(feedFollows)
        .where(and(eq(feedFollows.userId, userId), eq(feedFollows.feedId, feedId)))
        .innerJoin(feeds, eq(feedFollows.feedId, feeds.id))
        .innerJoin(users, eq(feedFollows.userId, users.id));

    return result;
}

export async function unfollowFeed(userId: string, feedId: string) {
    await db.delete(feedFollows).where(and(eq(feedFollows.userId, userId), eq(feedFollows.feedId, feedId)));
}

export async function getFeedFollowsForUser(userId: string) {
    const results = await db.select()
        .from(feedFollows)
        .where(eq(feedFollows.userId, userId))
        .innerJoin(feeds, eq(feedFollows.feedId, feeds.id))
        .innerJoin(users, eq(feedFollows.userId, users.id));

    return results;
}

