import { GoogleGenAI } from "@google/genai";

const API_KEY_STORAGE_KEY = 'super_affiliate_api_key';
const GEMINIGEN_API_KEY_STORAGE_KEY = 'geminigen_api_key';

// --- Google Gemini API Key ---
export const getApiKey = (): string | null => {
    return localStorage.getItem(API_KEY_STORAGE_KEY);
};

export const setApiKey = (key: string): void => {
    localStorage.setItem(API_KEY_STORAGE_KEY, key);
};

export const removeApiKey = (): void => {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
};

export const testApiKey = async (key: string): Promise<boolean> => {
    if (!key) return false;
    try {
        const testAi = new GoogleGenAI({ apiKey: key });
        // Make a simple, low-cost call to verify the key
        await testAi.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: 'test',
        });
        return true;
    } catch (error) {
        console.error("API Key test failed:", error);
        return false;
    }
};

// --- Geminigen.ai API Key ---
export const getGeminigenApiKey = (): string | null => {
    return localStorage.getItem(GEMINIGEN_API_KEY_STORAGE_KEY);
};

export const setGeminigenApiKey = (key: string): void => {
    localStorage.setItem(GEMINIGEN_API_KEY_STORAGE_KEY, key);
};

export const removeGeminigenApiKey = (): void => {
    localStorage.removeItem(GEMINIGEN_API_KEY_STORAGE_KEY);
};
