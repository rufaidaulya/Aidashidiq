import { GoogleGenAI } from "@google/genai";

let ai: GoogleGenAI | null = null;

export const initAi = (apiKey: string) => {
    try {
        ai = new GoogleGenAI({ apiKey });
        return ai;
    } catch (error) {
        console.error("Failed to initialize GoogleGenAI:", error);
        ai = null;
        throw error;
    }
};

export const getAi = (): GoogleGenAI => {
    if (!ai) {
        const key = localStorage.getItem('super_affiliate_api_key') || process.env.API_KEY;
        if (key) {
            return initAi(key);
        } else {
            throw new Error("API Key not initialized. Please set it in the settings.");
        }
    }
    return ai;
};
