import { XMLParser } from "fast-xml-parser";
import { CommandHandler, UserCommandHandler } from "./command_handler";
import { readConfig, setUser } from "./config";
import { createUser, getUser, getUserById, getUsers, resetUsers } from "./lib/db/queries/users";
import { RSSFeed, RSSItem } from "./rss_feed";
import { createFeed, getFeedByUrl, getFeeds, getNextFeedToFetch, markFeedFetched } from "./lib/db/queries/feeds";
import { Feed, User } from "./lib/db/schema";
import { createFeedFollow, getFeedFollowsForUser, unfollowFeed } from "./lib/db/queries/feedFollows";
import { createPost, getPostsForUser } from "./lib/db/queries/posts";

export type CommandsRegistry = Record<string, CommandHandler>;

var interval: NodeJS.Timeout;

async function main() {
    var registry: CommandsRegistry = {};
    registerCommand(registry, 'login', handlerLogin);
    registerCommand(registry, 'register', handlerRegister);
    registerCommand(registry, 'reset', handlerResetUsers);
    registerCommand(registry, 'users', handlerListUsers);
    registerCommand(registry, 'agg', handlerAggregate);
    registerCommand(registry, 'addfeed', await middlewareLoggedIn(handlerAddFeed));
    registerCommand(registry, 'feeds', handlerFeeds);
    registerCommand(registry, 'follow', await middlewareLoggedIn(handlerFollow));
    registerCommand(registry, 'following', await middlewareLoggedIn(handlerFollowing));
    registerCommand(registry, 'unfollow', await middlewareLoggedIn(handlerUnfollow));
    registerCommand(registry, 'browse', await middlewareLoggedIn(handlerBrowse));

    const args = process.argv
    console.log(args);

    if (args.length == 2) {
        console.log('Not enough arguments');
        process.exit(1);
    }

    const commandName = args[2];
    const commandArgs = args.slice(3);

    try {
        await runCommand(registry, commandName, ...commandArgs);
    } catch (error) {
        console.log((error as Error).message);
        process.exit(1);
    }

    process.exit(0);
}

main();

async function middlewareLoggedIn(handler: UserCommandHandler): Promise<CommandHandler> {
    return async (cmdName: string, ...args: string[]) => {
        const config = readConfig();
        const existingUser: User = await getUser(config.currentUserName);
        if (!existingUser) {
            throw new Error(`User ${args[0]} not found`);
        }

        return handler(cmdName, existingUser, ...args);
    };
}

async function handlerLogin(cmdName: string, ...args: string[]): Promise<void> {
    if (args.length == 0) {
        throw new Error('A username is required');
    }

    if (args.length != 1) {
        throw new Error('Login takes only one argument');
    }

    const userName = args[0];
    const existingUser = await getUser(userName);
    if (!existingUser) {
        throw new Error(`The user ${userName} does not exist`);
    }

    setUser(userName);
    console.log(`${userName} has been set as the current user.`);
}

async function handlerListUsers(cmdName: string, ...args: string[]): Promise<void> {
    const users = await getUsers();
    const currentUserName = readConfig().currentUserName;
    for(const user of users) {
        if (user.name == currentUserName) {
            console.log(`${user.name} (current)`);
        } else {
            console.log(`${user.name}`);
        }
    }
    process.exit(0);
}

async function handlerResetUsers(cmdName: string, ...args: string[]): Promise<void> {
    await resetUsers();
    process.exit(0);
}

async function handlerRegister(cmdName: string, ...args: string[]): Promise<void> {
    if (args.length == 0) {
        throw new Error('A username is required for registration');
    }

    if (args.length != 1) {
        throw new Error('Registration takes only one argument');
    }

    const userNameToRegister = args[0];
    const existingUser = await getUser(userNameToRegister);
    if (existingUser) {
        throw new Error(`The user ${userNameToRegister} already exists`);
    }

    const result = await createUser(userNameToRegister);
    setUser(userNameToRegister);
    console.log('User created:');
    console.log(result);
}

async function handlerAggregate(cmdName: string, ...args: string[]) {
    console.log('Aggregation started.');
    if (args.length == 0) {
        throw new Error('A refresh interval (time between requests) is required for aggregation');
    }

    if (args.length != 1) {
        throw new Error('Aggregation takes only one argument; the refresh interval');
    }

    const duration = parseDuration(args[0]);

    console.log(`Collecting feeds every ${args[0]}.`);

    try {
        await scrapeFeeds();

        interval = setInterval(async () => {
            await scrapeFeeds();
        }, duration);
    } catch (error) {
        console.log('Error scraping feeds');
        console.log(error);
    }

    await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
        console.log("Shutting down feed aggregator...");
        clearInterval(interval);
        resolve();
    });
});
}

function parseDuration(durationStr: string): number {
    const regex = /^(\d+)(ms|s|m|h)$/;
    const match = durationStr.match(regex);

    if (!match) {
        throw new Error(`Invalid duration format: ${durationStr}`)
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
        case "ms":
            return value;
        case "s":
            return value * 1000;
        case "m":
            return value * 60 * 1000;
        case "h":
            return value * 60 * 60 * 1000;
        default:
            return value;
    }
}

async function scrapeFeeds() {
    const nextFeedToFetch = await getNextFeedToFetch();

    if (!nextFeedToFetch) {
        return;
    }

    await markFeedFetched(nextFeedToFetch.id);

    const fetchedFeed = await fetchFeed(nextFeedToFetch.url);

    for(const item of fetchedFeed?.channel.item ?? []) {
        var publicationDate = parseFeedDate(item.pubDate);
        createPost(item.title, item.link, nextFeedToFetch.id, item.description, publicationDate);
    }
}

function parseFeedDate(dateString: string): Date | null {
  const parsedDate = new Date(dateString);

  if (isNaN(parsedDate.getTime())) {
    return null;
  }

  return parsedDate;
}

async function handlerBrowse(cmdName: string, user: User, ...args: string[]) {
    var limit = 2;

    if (args.length == 1) {
        const parsedLimit = Number(args[0]);
        limit = isNaN(parsedLimit) ? 2 : parsedLimit;
    }

    const posts = await getPostsForUser(user.id, limit);
    for (const post of posts) {
        console.log(post);
    }
}

async function handlerAddFeed(cmdName: string, user: User, ...args: string[]) {
    if (args.length != 2) {
        throw new Error('Specify a name and url for adding a feed');
    }

    const feed: Feed = await createFeed(args[0], args[1], user.id);
    printFeed(feed, user);
    await createFeedFollow(user.id, feed.id);
}

async function handlerFeeds(cmdName: string, ...args: string[]) {
    const feeds: Feed[] = await getFeeds();
    for(const feed of feeds) {
        const user: User = await getUserById(feed.userId);
        printFeed(feed, user);
    }
}

async function handlerFollow(cmdName: string, user: User, ...args: string[]) {
    if (args.length != 1) {
        throw new Error('You must specify a URL to follow.');
    }

    const feed = await getFeedByUrl(args[0]);

    await createFeedFollow(user.id, feed.id);
    console.log(feed.name);
    console.log(user.name);
}

async function handlerUnfollow(cmdName: string, user: User, ...args: string[]) {
    if (args.length != 1) {
        throw new Error('You must specify a URL to unfollow.');
    }

    const feed = await getFeedByUrl(args[0]);

    await unfollowFeed(user.id, feed.id);
    console.log(`${user.name} has unfollowed ${feed.name}.`);
}

async function handlerFollowing(cmdName: string, user: User, ...args: string[]) {
    const feedFollows = await getFeedFollowsForUser(user.id);

    for(const feedFollow of feedFollows) {
        console.log(feedFollow.feeds.name);
    }
}

async function printFeed(feed: Feed, user: User) {
    console.log(feed);
    console.log(user);
}

function registerCommand(registry: CommandsRegistry, cmdName: string, handler: CommandHandler) {
    registry[cmdName] = handler;
}

async function runCommand(registry: CommandsRegistry, cmdName: string, ...args: string[]) {
    const command = registry[cmdName];

    if (typeof command === "function") {
        await command(cmdName, ...args);
    } else {
        console.error(`Unknown command: "${cmdName}"`);
        console.log(`Available: ${Object.keys(registry).join(", ")}`);
    }
}

async function fetchFeed(feedURL: string): Promise<RSSFeed | null> {
    try {
        const response = await fetch(feedURL, {
        method: 'GET',
        headers: {
        'Accept': 'application/xml, text/xml, */*',
        'User-Agent': 'gator'
        },
        });

        const result = await response.text();
        const parser = new XMLParser({
            isArray: (name) => name === "item",
            ignoreAttributes: false 
        });

        const jsonObj = parser.parse(result);
        const feed: RSSFeed = jsonObj.rss.channel ? jsonObj.rss : jsonObj;

        return feed;
    } catch (error) {
        console.error("Error fetching feed:", error);
        return null;
    }
}