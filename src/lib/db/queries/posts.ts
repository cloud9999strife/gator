import { db } from "..";
import { desc, eq } from "drizzle-orm";
import { feedFollows, Post, posts } from "../schema";

export async function createPost(title: string, url: string, feedId: string, description: string | null, publishedAt: Date | null): Promise<Post> {
  const [result] = await db
    .insert(posts)
    .values({ title: title, url: url, feedId: feedId, description: description, publishedAt: publishedAt })
    .returning();
  return result;
}

export async function getPostsForUser(userId: string, numberOfPosts: number) {
    const results = await db
        .select({
            id: posts.id,
            title: posts.title,
            url: posts.url,
            description: posts.description,
            publishedAt: posts.publishedAt,
        })
        .from(posts)
        .innerJoin(feedFollows, eq(posts.feedId, feedFollows.feedId))
        .where(eq(feedFollows.userId, userId))
        .orderBy(desc(posts.publishedAt))
        .limit(numberOfPosts);

    return results;
}