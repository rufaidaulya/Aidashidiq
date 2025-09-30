import React, { useState, useContext, useRef, useEffect, useMemo } from 'react';
import Card from './Card';
import { SettingsContext } from '../contexts/SettingsContext';
import * as videoService from '../services/gemini/videoService';
import { DownloadIcon } from './icons/Icons';
import { VeoModel, AspectRatio, Resolution, ServiceMode } from '../types';

type ImageData = { file: File | null; dataUrl: string; base64: string; mimeType: string; };

const ImageUploader: React.FC<{ onFileUpload: (data: ImageData) => void; children: React.ReactNode; previewUrl?: string; onClear: () => void; }> = ({ onFileUpload, children, previewUrl, onClear }) => {
    const [isDragging, setIsDragging] = useState(false);
    const processFile = (file: File) => {
        if (!file || !file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target?.result as string;
            const base64 = dataUrl.split(',')[1];
            onFileUpload({ file, dataUrl, base64, mimeType: file.type });
        };
        reader.readAsDataURL(file);
    };
    const handleDragEvents = (e: React.DragEvent<HTMLLabelElement>) => { e.preventDefault(); e.stopPropagation(); };
    const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => { handleDragEvents(e); setIsDragging(true); };
    const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => { handleDragEvents(e); setIsDragging(false); };
    const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => { handleDragEvents(e); setIsDragging(false); processFile(e.dataTransfer.files[0]); };
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files?.[0]) { processFile(e.target.files[0]); } };
    
    return (
        <div className="relative group">
            <label className={`upload-box w-full h-48 rounded-lg flex items-center justify-center cursor-pointer relative overflow-hidden ${isDragging ? 'dragging' : ''}`} onDragEnter={handleDragEnter} onDragOver={handleDragEvents} onDragLeave={handleDragLeave} onDrop={handleDrop}>
                {previewUrl ? <img src={previewUrl} className="absolute top-0 left-0 w-full h-full object-contain" alt="Preview" /> : children}
                <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
            </label>
            {previewUrl && (
                 <button onClick={onClear} className="absolute top-2 right-2 bg-red-600/70 p-1.5 rounded-full text-white hover:bg-red-700 transition-all z-10 opacity-0 group-hover:opacity-100" aria-label="Hapus gambar">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            )}
        </div>
    );
};

const OptionSelector: React.FC<{ label: string; value: string; options: {value: string, label: string, description: string}[]; onChange: (value: any) => void; isDisabled?: boolean; }> = ({ label, value, options, onChange, isDisabled = false }) => (
    <div className={isDisabled ? 'opacity-50' : ''}>
        <h4 className="text-md font-semibold text-gray-200 mb-2">{label}</h4>
        <div className="grid grid-cols-3 gap-2">
            {options.map(opt => (
                <button key={opt.value} onClick={() => !isDisabled && onChange(opt.value)} disabled={isDisabled} className={`text-center p-2 rounded-lg border-2 transition-all ${value === opt.value ? 'bg-indigo-600 border-indigo-500' : 'bg-gray-700 border-gray-600 hover:border-indigo-500'} ${isDisabled ? 'cursor-not-allowed' : ''}`}>
                    <span className="block text-xs font-semibold">{opt.label}</span>
                    <span className="block text-[10px] text-gray-400">{opt.description}</span>
                </button>
            ))}
        </div>
    </div>
);

const VideoGenerator: React.FC = () => {
    const settings = useContext(SettingsContext);
    const [prompt, setPrompt] = useState('Seekor anak kucing lucu berbaring di bawah sinar matahari');
    const [image, setImage] = useState<ImageData | null>(null);
    const [status, setStatus] = useState<'idle' | 'generating' | 'done' | 'error'>('idle');
    const [error, setError] = useState<string | null>(null);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    
    const [selectedModel, setSelectedModel] = useState<VeoModel>('veo-3');
    const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatio>('9:16');
    const [selectedResolution, setSelectedResolution] = useState<Resolution>('720p');
    const [serviceMode, setServiceMode] = useState<ServiceMode>('unstable');

    useEffect(() => {
        if (selectedModel === 'veo-2') {
            setSelectedResolution('720p');
        }
    }, [selectedModel]);

    useEffect(() => {
        if (selectedResolution === '1080p' && selectedAspectRatio !== '16:9') {
            setSelectedAspectRatio('16:9');
        }
    }, [selectedResolution, selectedAspectRatio]);


    const handleGenerate = async () => {
        if (!settings?.geminigenApiKey || !settings.isGeminigenApiKeyValid) {
            setError('API Key Geminigen.ai yang valid diperlukan. Silakan periksa pengaturan Anda.');
            settings?.setIsSettingsOpen(true);
            return;
        }
        if (!prompt) {
            setError('Prompt tidak boleh kosong.');
            return;
        }

        setStatus('generating');
        setError(null);
        setVideoUrl(null);

        try {
            const resultUrl = await videoService.generateVideo({
                apiKey: settings.geminigenApiKey,
                prompt,
                model: selectedModel,
                aspectRatio: selectedAspectRatio,
                resolution: selectedResolution,
                serviceMode,
                imageBase64: image?.base64,
                mimeType: image?.mimeType
            });
            
            setVideoUrl(resultUrl);
            setStatus('done');

        } catch (err: any) {
            setError(err.message || 'Gagal memulai pembuatan video.');
            setStatus('error');
        }
    };

    const renderResultArea = () => {
        switch (status) {
            case 'generating':
                return (
                    <div className="flex flex-col items-center justify-center h-full bg-gray-800/50 rounded-lg p-8">
                        <div className="relative flex items-center justify-center mb-6">
                            <div className="absolute w-24 h-24 border-4 border-indigo-500/50 rounded-full"></div>
                            <div className="absolute w-24 h-24 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.55a2.5 2.5 0 010 4.9L15 19V5l4.55 2.55a2.5 2.5 0 010 4.9zM4 5h6a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7a2 2 0 012-2z" /></svg>
                        </div>
                        <h3 className="text-xl font-bold text-white mb-2 animate-pulse">AI Sedang Bekerja...</h3>
                        <p className="text-gray-400 text-center max-w-sm">Video sedang dibuat. Proses ini bisa memakan waktu beberapa menit. Jangan tutup halaman ini.</p>
                    </div>
                );
            case 'done':
                 if (!videoUrl) return renderError();
                 return (
                    <div className="flex flex-col items-center justify-center h-full">
                        <h3 className="text-2xl font-bold text-green-400 mb-4">Video Anda Siap!</h3>
                        <video controls src={videoUrl} className="w-full rounded-lg shadow-lg border-2 border-gray-700" />
                        <a href={videoUrl} download={`superaffiliate_video_${Date.now()}.mp4`} className="mt-6 inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors">
                            <DownloadIcon className="w-5 h-5" />
                            Unduh Video MP4
                        </a>
                    </div>
                 );
            case 'error':
                return renderError();
            case 'idle':
            default:
                return (
                    <div className="flex flex-col items-center justify-center h-full bg-gray-800/50 rounded-lg border-2 border-dashed border-gray-700 p-8">
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-gray-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <h3 className="text-xl font-bold text-gray-400">Hasil Video Anda</h3>
                        <p className="text-gray-500 mt-1">Video yang telah dibuat akan muncul di sini.</p>
                    </div>
                );
        }
    };
    
    const renderError = () => (
         <div className="flex flex-col items-center justify-center h-full bg-red-900/20 rounded-lg border-2 border-dashed border-red-500/50 p-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-red-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            <h3 className="text-xl font-bold text-red-400">Terjadi Kesalahan</h3>
            <p className="text-red-400/80 mt-1 text-center">{error || 'Gagal memproses permintaan Anda.'}</p>
        </div>
    );

    const is1080pDisabled = selectedModel !== 'veo-3' && selectedModel !== 'veo-3-fast';

    return (
        <div className="space-y-8">
             <header className="text-center">
                <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-500 to-pink-500">
                    AI Video Generator
                </h1>
                <p className="text-lg text-gray-400 mt-2">Ubah ide Anda menjadi video dengan VEO.</p>
            </header>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1">
                     <Card className="p-6 space-y-6 sticky top-10">
                        <div className="space-y-4">
                            <h3 className="text-xl font-bold text-indigo-400 border-b border-indigo-500/50 pb-2 mb-4">1. Konten Kreatif</h3>
                            <div>
                                <label htmlFor="video-prompt" className="block text-sm font-medium text-gray-300 mb-2">Prompt Teks</label>
                                <textarea id="video-prompt" rows={4} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 text-white focus:ring-indigo-500 focus:border-indigo-500" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Masukkan deskripsi video..." />
                            </div>
                             <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Gambar Referensi (Opsional)</label>
                                <ImageUploader onFileUpload={setImage} previewUrl={image?.dataUrl} onClear={() => setImage(null)}>
                                    <div className="text-center text-gray-500 p-4"><p className="font-semibold">Klik/seret gambar</p><p className="text-xs text-gray-500 mt-1">PNG, JPG</p></div>
                                </ImageUploader>
                            </div>
                        </div>

                        <div className="space-y-4">
                             <h3 className="text-xl font-bold text-indigo-400 border-b border-indigo-500/50 pb-2 mb-4">2. Pengaturan Teknis</h3>
                            <OptionSelector label="Model & Kualitas" value={selectedModel} onChange={setSelectedModel}
                                options={[
                                    { value: 'veo-2', label: 'VEO 2', description: 'Stabil' },
                                    { value: 'veo-3-fast', label: 'VEO 3', description: 'Cepat' },
                                    { value: 'veo-3', label: 'VEO 3', description: 'Kualitas' },
                                ]}
                            />
                             <div>
                                <h4 className="text-md font-semibold text-gray-200 mb-2">Rasio & Resolusi</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    <button onClick={() => setSelectedAspectRatio('9:16')} className={`p-3 rounded-lg border-2 transition-all ${selectedAspectRatio === '9:16' ? 'bg-indigo-600 border-indigo-500' : 'bg-gray-700 border-gray-600 hover:border-indigo-500'}`}><span className="block font-semibold">9:16</span><span className="block text-xs text-gray-400">Potret</span></button>
                                    <button onClick={() => setSelectedAspectRatio('16:9')} className={`p-3 rounded-lg border-2 transition-all ${selectedAspectRatio === '16:9' ? 'bg-indigo-600 border-indigo-500' : 'bg-gray-700 border-gray-600 hover:border-indigo-500'}`}><span className="block font-semibold">16:9</span><span className="block text-xs text-gray-400">Lanskap</span></button>
                                </div>
                                <div className="relative mt-2">
                                    <div className={`flex items-center justify-center bg-gray-700 border border-gray-600 rounded-lg p-1`}>
                                        <button onClick={() => setSelectedResolution('720p')} className={`w-1/2 py-1 text-sm rounded-md transition-colors ${selectedResolution === '720p' ? 'bg-indigo-600' : 'hover:bg-gray-600'}`}>720p</button>
                                        <button onClick={() => setSelectedResolution('1080p')} disabled={is1080pDisabled} className={`w-1/2 py-1 text-sm rounded-md transition-colors ${selectedResolution === '1080p' ? 'bg-indigo-600' : 'hover:bg-gray-600 disabled:bg-transparent disabled:text-gray-500'}`}>1080p</button>
                                    </div>
                                    {is1080pDisabled && <p className="text-center text-[10px] text-gray-400 mt-1">1080p hanya untuk model VEO 3.</p>}
                                </div>
                            </div>
                        </div>
                        
                         <div className="space-y-4">
                            <h3 className="text-xl font-bold text-indigo-400 border-b border-indigo-500/50 pb-2 mb-4">3. Mode Layanan</h3>
                            <OptionSelector label="Prioritas Proses" value={serviceMode} onChange={setServiceMode} 
                                options={[
                                    { value: 'unstable', label: 'Promo', description: 'Normal, harga promo' },
                                    { value: 'stable', label: 'Prioritas', description: 'Cepat, tanpa delay' }
                                ]} 
                            />
                         </div>

                        <div className="pt-6 border-t border-gray-700">
                            <button onClick={handleGenerate} disabled={status === 'generating' || !prompt} className="w-full btn-primary font-bold py-3 px-12 rounded-full shadow-lg text-lg">
                                {status === 'generating' ? 'Membuat Video...' : 'Generate Video'}
                            </button>
                             {!settings?.isGeminigenApiKeyValid && (
                                <p className="text-center text-yellow-500 text-xs mt-2">
                                    API Key Geminigen.ai tidak ditemukan. Silakan periksa di <button onClick={() => settings.setIsSettingsOpen(true)} className="underline font-bold hover:text-yellow-400">Pengaturan</button>.
                                </p>
                            )}
                        </div>
                    </Card>
                </div>

                 <div className="lg:col-span-2 min-h-[60vh]">
                    {renderResultArea()}
                </div>
            </div>
        </div>
    )
};

export default VideoGenerator;