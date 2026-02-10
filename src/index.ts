import { CommandHandler } from "./command_handler";
import { readConfig, setUser } from "./config";

export type CommandsRegistry = Record<string, CommandHandler>;

async function main() {
    var registry: CommandsRegistry = {};
    registerCommand(registry, 'login', handlerLogin);
    const args = process.argv
    console.log(args);

    if (args.length == 2) {
        console.log('Not enough arguments');
        process.exit(1);
    }

    const commandName = args[2];
    const commandArgs = args.slice(3);

    try {
        runCommand(registry, commandName, ...commandArgs);
    } catch (error) {
        console.log((error as Error).message);
        process.exit(1);
    }
}

main();

function handlerLogin(cmdName: string, ...args: string[]) {
    if (args.length == 0) {
        throw new Error('A username is required');
    }

    if (args.length != 1) {
        throw new Error('Login takes only one argument');
    }

    setUser(args[0]);
    console.log(`${args[0]} has been set as the current user.`);
}

function registerCommand(registry: CommandsRegistry, cmdName: string, handler: CommandHandler) {
    registry[cmdName] = handler;
}

function runCommand(registry: CommandsRegistry, cmdName: string, ...args: string[]) {
    const command = registry[cmdName];

    if (typeof command === "function") {
        command(cmdName, ...args);
    } else {
        console.error(`Unknown command: "${cmdName}"`);
        console.log(`Available: ${Object.keys(registry).join(", ")}`);
    }
}