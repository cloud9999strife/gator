import * as fs from 'fs';
import os from "os";
import path from "path";

export type Config = {
    dbUrl: string,
    currentUserName: string
};

export function setUser(currentUserName: string): void {
    const existingConfig = readConfig();
    if (!existingConfig) {
        return;
    }

    existingConfig.currentUserName = currentUserName;
    
    const configToSave = {
        db_url: existingConfig.dbUrl,
        current_user_name: existingConfig.currentUserName
    };

    const jsonString = JSON.stringify(configToSave, null, 4);
    fs.writeFileSync(getConfigFilePath(), jsonString);
}

export function readConfig(): Config | null {
    try {
        const raw = fs.readFileSync(getConfigFilePath(), 'utf8');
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