import { CommandHandler } from "./command_handler";
import { readConfig, setUser } from "./config";
import { createUser, getUser, getUsers, resetUsers } from "./lib/db/queries/users";

export type CommandsRegistry = Record<string, CommandHandler>;

async function main() {
    var registry: CommandsRegistry = {};
    registerCommand(registry, 'login', handlerLogin);
    registerCommand(registry, 'register', handlerRegister);
    registerCommand(registry, 'reset', handlerResetUsers);
    registerCommand(registry, 'users', handlerListUsers);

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