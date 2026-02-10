import * as fs from 'fs';
import os from "os";
import path from "path";

export type Config = {
    dbUrl: string,
    currentUserName: string
};

export async function setUser(currentUserName: string) {
    const existingConfig = await readConfig();
    if (!existingConfig) {
        return;
    }

    existingConfig.currentUserName = currentUserName;
    
    const configToSave = {
        db_url: existingConfig.dbUrl,
        current_user_name: existingConfig.currentUserName
    };

    const jsonString = JSON.stringify(configToSave, null, 4);
    await fs.promises.writeFile(getConfigFilePath(), jsonString);
}

export async function readConfig(): Promise <Config | null> {
    try {
        const raw = await fs.promises.readFile(getConfigFilePath(), 'utf8');
        const parsedData = JSON.parse(raw);
        return {
            dbUrl: parsedData.db_url,
            currentUserName: parsedData.current_user_name
        };
    } catch (error) {
        console.error('Error reading or parsing file:', error);
        return null;
    }
}

function getConfigFilePath(): string {
    const homeDir = os.homedir();
    return path.join(homeDir, '.gatorconfig.json');
}