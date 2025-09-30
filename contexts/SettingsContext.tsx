import React, { createContext, useState, useEffect, useCallback } from 'react';
import * as apiKeyService from '../services/apiKeyService';
import { initAi } from '../services/gemini/aiService';

interface SettingsContextType {
    apiKey: string | null;
    isApiKeyValid: boolean | null;
    setApiKey: (key: string | null) => void;
    
    geminigenApiKey: string | null;
    setGeminigenApiKey: (key: string | null) => void;
    isGeminigenApiKeyValid: boolean;

    isSettingsOpen: boolean;
    setIsSettingsOpen: (isOpen: boolean) => void;
    testApiKey: () => Promise<boolean>;
}

export const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [apiKey, _setApiKey] = useState<string | null>(null);
    const [isApiKeyValid, setIsApiKeyValid] = useState<boolean | null>(null);
    const [geminigenApiKey, _setGeminigenApiKey] = useState<string | null>(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    const isGeminigenApiKeyValid = !!geminigenApiKey;

    const testApiKey = useCallback(async (keyToTest?: string): Promise<boolean> => {
        const key = keyToTest ?? apiKey;
        if (!key) {
            setIsApiKeyValid(false);
            return false;
        }
        try {
            const isValid = await apiKeyService.testApiKey(key);
            setIsApiKeyValid(isValid);
            return isValid;
        } catch (error) {
            setIsApiKeyValid(false);
            return false;
        }
    }, [apiKey]);

    useEffect(() => {
        // Load Google Gemini Key
        const storedKey = apiKeyService.getApiKey();
        if (storedKey) {
            _setApiKey(storedKey);
            try {
                initAi(storedKey);
                testApiKey(storedKey);
            } catch (e) {
                console.error("Failed to init AI with stored key", e);
                setIsApiKeyValid(false);
            }
        } else {
             setIsApiKeyValid(false);
        }

        // Load Geminigen.ai Key
        const storedGeminigenKey = apiKeyService.getGeminigenApiKey();
        if (storedGeminigenKey) {
            _setGeminigenApiKey(storedGeminigenKey);
        }

    }, [testApiKey]);

    const setApiKey = (key: string | null) => {
        if (key) {
            apiKeyService.setApiKey(key);
            _setApiKey(key);
             try {
                initAi(key);
                testApiKey(key);
            } catch (e) {
                console.error("Failed to init AI with new key", e);
                setIsApiKeyValid(false);
            }
        } else {
            apiKeyService.removeApiKey();
            _setApiKey(null);
            setIsApiKeyValid(false);
        }
    };

    const setGeminigenApiKey = (key: string | null) => {
        if (key) {
            apiKeyService.setGeminigenApiKey(key);
            _setGeminigenApiKey(key);
        } else {
            apiKeyService.removeGeminigenApiKey();
            _setGeminigenApiKey(null);
        }
    }

    return (
        <SettingsContext.Provider value={{ 
            apiKey, isApiKeyValid, setApiKey, 
            geminigenApiKey, isGeminigenApiKeyValid, setGeminigenApiKey,
            isSettingsOpen, setIsSettingsOpen, 
            testApiKey: () => testApiKey() 
        }}>
            {children}
        </SettingsContext.Provider>
    );
};