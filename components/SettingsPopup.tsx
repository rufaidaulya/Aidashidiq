import React, { useContext, useState, useEffect } from 'react';
import { SettingsContext } from '../contexts/SettingsContext';
import Card from './Card';

const SettingsPopup: React.FC = () => {
    const settings = useContext(SettingsContext);
    
    // State for Google Gemini Key
    const [localApiKey, setLocalApiKey] = useState('');
    const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');

    // State for Geminigen.ai Key
    const [geminigenApiKey, setGeminigenApiKey] = useState('');

    useEffect(() => {
        setLocalApiKey(settings?.apiKey || '');
        setGeminigenApiKey(settings?.geminigenApiKey || '');
        if (settings?.isApiKeyValid) {
            setTestStatus('success');
        } else if (settings?.isApiKeyValid === false && settings?.apiKey) {
            setTestStatus('error');
        } else {
            setTestStatus('idle');
        }
    }, [settings?.apiKey, settings?.isApiKeyValid, settings?.geminigenApiKey]);

    if (!settings) return null;

    const handleTest = async () => {
        setTestStatus('testing');
        try {
            const isValid = await settings.testApiKey();
            setTestStatus(isValid ? 'success' : 'error');
        } catch {
            setTestStatus('error');
        }
    };

    const handleSave = () => {
        settings.setApiKey(localApiKey);
        if (localApiKey) {
            handleTest();
        } else {
            setTestStatus('idle');
        }
    };
    
    const handleRemove = () => {
        settings.setApiKey(null);
        setLocalApiKey('');
        setTestStatus('idle');
    }

    const handleSaveGeminigenKey = () => {
        settings.setGeminigenApiKey(geminigenApiKey);
    }
    
    const handleRemoveGeminigenKey = () => {
        settings.setGeminigenApiKey(null);
        setGeminigenApiKey('');
    }

    const getStatusIndicator = () => {
        switch (testStatus) {
            case 'testing':
                return <div className="w-4 h-4 border-2 border-dashed rounded-full animate-spin border-yellow-400"></div>;
            case 'success':
                return <div className="w-4 h-4 rounded-full bg-green-500 animate-pulse"></div>;
            case 'error':
                 return <div className="w-4 h-4 rounded-full bg-red-500"></div>;
            default:
                return <div className="w-4 h-4 rounded-full bg-gray-500"></div>;
        }
    };

    return (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => settings.setIsSettingsOpen(false)}>
            <Card className="w-full max-w-lg mx-auto" onClick={(e) => e.stopPropagation()}>
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-indigo-400">Pengaturan API Keys</h2>
                        <button onClick={() => settings.setIsSettingsOpen(false)} className="text-gray-400 hover:text-white text-3xl">&times;</button>
                    </div>

                    {/* Geminigen.ai API Key Section */}
                    <div className="space-y-4 p-4 bg-gray-900/50 rounded-lg border border-gray-700">
                         <h3 className="text-lg font-semibold text-gray-200">Geminigen.ai API Key (Untuk Video)</h3>
                         <p className="text-gray-400 text-sm">
                            Masukkan API Key dari Geminigen.ai untuk mengaktifkan fitur pembuatan video.
                        </p>
                        <div>
                            <label htmlFor="geminigen-api-key" className="block text-sm font-medium text-gray-300">Geminigen.ai API Key</label>
                            <div className="flex items-center gap-2 mt-2">
                               <input
                                    id="geminigen-api-key"
                                    type="password"
                                    value={geminigenApiKey}
                                    onChange={(e) => setGeminigenApiKey(e.target.value)}
                                    placeholder="Masukkan API Key Geminigen.ai"
                                    className="flex-grow w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500"
                                />
                                {settings.isGeminigenApiKeyValid ? <div className="w-4 h-4 rounded-full bg-green-500" title="Key tersimpan"></div> : <div className="w-4 h-4 rounded-full bg-gray-500" title="Key kosong"></div>}
                            </div>
                        </div>
                         <div className="flex flex-col sm:flex-row gap-2">
                            <button onClick={handleSaveGeminigenKey} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                                Simpan Kunci
                            </button>
                             {geminigenApiKey && (
                                <button onClick={handleRemoveGeminigenKey} className="w-full bg-red-800 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                                    Hapus Kunci
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Google Gemini API Key Section */}
                    <div className="space-y-4 mt-6 p-4 bg-gray-900/50 rounded-lg border border-gray-700">
                         <h3 className="text-lg font-semibold text-gray-200">Google Gemini API Key (Untuk Non-Video)</h3>
                         <p className="text-gray-400 text-sm">
                            Kunci ini digunakan untuk fitur seperti pembuatan avatar, storyboard, dan SEO.
                        </p>
                        <div>
                            <label htmlFor="api-key" className="block text-sm font-medium text-gray-300">Google Gemini API Key</label>
                            <div className="flex items-center gap-2 mt-2">
                               <input
                                    id="api-key"
                                    type="password"
                                    value={localApiKey}
                                    onChange={(e) => setLocalApiKey(e.target.value)}
                                    placeholder="Masukkan API Key Google Gemini"
                                    className="flex-grow w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500"
                                />
                                {getStatusIndicator()}
                            </div>
                        </div>
                         <div className="flex flex-col sm:flex-row gap-2">
                            <button onClick={handleTest} disabled={!localApiKey || testStatus === 'testing'} className="w-full bg-gray-600 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded-lg transition-colors disabled:opacity-50">
                                {testStatus === 'testing' ? 'Menguji...' : 'Tes Kunci'}
                            </button>
                            <button onClick={handleSave} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                                Simpan Kunci
                            </button>
                        </div>
                        {localApiKey && (
                             <button onClick={handleRemove} className="w-full bg-red-800 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                                Hapus Kunci
                            </button>
                        )}
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default SettingsPopup;