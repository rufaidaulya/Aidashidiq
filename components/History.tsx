import React, { useState, useEffect, useCallback, useContext } from 'react';
import { dbService } from '../services/db';
import { Project, FashionHistoryItem, TTSHistoryItem, SeoContent, Scene } from '../types';
import Card from './Card';
import { DownloadIcon, ClipboardIcon, CheckIcon, CropIcon } from './icons/Icons';
import ImageCropper from './ImageCropper';
import SeoDisplay from './SeoDisplay';
import { SettingsContext } from '../contexts/SettingsContext';
import * as videoService from '../services/gemini/videoService';


type Tab = 'ads' | 'fashion' | 'tts';

// FIX: Define a type for grouped fashion history items to resolve type errors.
type FashionHistoryGroup = {
    items: FashionHistoryItem[];
    seoContent: SeoContent | null;
    createdAt: string;
};

// --- Audio Helper Functions (copied from TextToSpeech.tsx) ---
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function createWavBlob(decodedPcmData: Uint8Array, sampleRate: number = 24000, numChannels: number = 1): Blob {
    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const dataSize = decodedPcmData.length;
    const bitsPerSample = 16;
    const blockAlign = numChannels * (bitsPerSample / 8);

    function writeString(view: DataView, offset: number, str: string) {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    }

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    return new Blob([view, decodedPcmData], { type: 'audio/wav' });
}

const TtsAudioPlayer: React.FC<{ item: TTSHistoryItem }> = ({ item }) => {
    const [audioUrl, setAudioUrl] = useState<string | null>(null);

    useEffect(() => {
        const pcmData = decode(item.audioBase64);
        const wavBlob = createWavBlob(pcmData);
        const url = URL.createObjectURL(wavBlob);
        setAudioUrl(url);

        return () => URL.revokeObjectURL(url);
    }, [item.audioBase64]);

    if (!audioUrl) return <div className="h-10 bg-gray-700 rounded-md animate-pulse w-full"></div>;
    return <audio controls src={audioUrl} className="w-full" />;
};


const History: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('ads');
  const [projects, setProjects] = useState<Project[]>([]);
  const [fashionHistory, setFashionHistory] = useState<FashionHistoryItem[]>([]);
  const [ttsHistory, setTtsHistory] = useState<TTSHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [copiedFashionPromptId, setCopiedFashionPromptId] = useState<number | null>(null);
  const [croppingImage, setCroppingImage] = useState<{ image: string; id: number } | null>(null);
  const settings = useContext(SettingsContext);


  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [savedProjects, savedFashionHistory, savedTtsHistory] = await Promise.all([
        dbService.getProjects(),
        dbService.getFashionHistoryItems(),
        dbService.getTTSHistoryItems(),
      ]);
      setProjects(savedProjects.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setFashionHistory(savedFashionHistory.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setTtsHistory(savedTtsHistory.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    } catch (err) {
      console.error("Failed to fetch history:", err);
      setError("Gagal memuat riwayat.");
    } finally {
        setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDeleteProject = async (id: number) => {
    try {
        await dbService.deleteProject(id);
        setProjects(prev => prev.filter(p => p.id !== id));
    } catch (err) {
        console.error("Failed to delete project:", err);
        setError("Gagal menghapus proyek.");
    }
  };

  const handleDeleteFashionItem = async (id: number) => {
    try {
        await dbService.deleteFashionHistoryItem(id);
        setFashionHistory(prev => prev.filter(item => item.id !== id));
    } catch (err) {
        console.error("Failed to delete fashion history item:", err);
        setError("Gagal menghapus item fashion.");
    }
  };

  const handleDeleteTtsItem = async (id: number) => {
    try {
        await dbService.deleteTTSHistoryItem(id);
        setTtsHistory(prev => prev.filter(item => item.id !== id));
    } catch (err) {
        console.error("Failed to delete TTS history item:", err);
        setError("Gagal menghapus item suara.");
    }
  };

  const downloadImage = (base64Image: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = base64Image;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };
  
  const handleCopyFashionPrompt = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedFashionPromptId(id);
    setTimeout(() => setCopiedFashionPromptId(null), 2000);
  };

  const handleCropComplete = (croppedImageUrl: string) => {
    if (!croppingImage) return;
    setFashionHistory(prev => 
        prev.map(item => 
            item.id === croppingImage.id 
                ? { ...item, outputImage: croppedImageUrl } 
                : item
        )
    );
    setCroppingImage(null);
  };

  const handleGenerateFashionVideo = async (itemId: number) => {
    if (!settings?.geminigenApiKey) {
        settings?.setIsSettingsOpen(true);
        return;
    }

    const item = fashionHistory.find(i => i.id === itemId);
    if (!item || !item.veoPrompt || !item.outputImage) return;

    setFashionHistory(prev => prev.map(i => i.id === itemId ? { ...i, videoStatus: 'generating', videoError: undefined } : i));

    const imageBase64 = item.outputImage.split(',')[1];
    const mimeType = item.outputImage.split(';')[0].split(':')[1];

    try {
        const resultUrl = await videoService.generateVideo({
            apiKey: settings.geminigenApiKey,
            prompt: item.veoPrompt,
            imageBase64,
            mimeType,
            model: 'veo-2',
            aspectRatio: '9:16',
            resolution: '720p',
            serviceMode: 'unstable'
        });

        item.videoStatus = 'done';
        item.videoUrl = resultUrl;
        await dbService.updateFashionHistoryItem(item);
        await fetchData();

    } catch (err: any) {
        item.videoStatus = 'error';
        item.videoError = err instanceof Error ? err.message : String(err);
        await dbService.updateFashionHistoryItem(item);
        await fetchData();
    }
  };

  const handleGenerateProjectSceneVideo = async (projectId: number, sceneIndex: number) => {
    if (!settings?.geminigenApiKey) {
        settings?.setIsSettingsOpen(true);
        return;
    }
    
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const scene = project.storyboard[sceneIndex];
    if (!scene || !scene.veoPrompt || !scene.image) return;

    project.storyboard[sceneIndex].videoStatus = 'generating';
    project.storyboard[sceneIndex].videoError = undefined;
    setSelectedProject({ ...project });

    const imageBase64 = scene.image.split(',')[1];
    const mimeType = scene.image.split(';')[0].split(':')[1];
    
    try {
        const resultUrl = await videoService.generateVideo({
            apiKey: settings.geminigenApiKey,
            prompt: scene.veoPrompt,
            imageBase64,
            mimeType,
            model: 'veo-2',
            aspectRatio: '9:16',
            resolution: '720p',
            serviceMode: 'unstable'
        });
        
        project.storyboard[sceneIndex].videoStatus = 'done';
        project.storyboard[sceneIndex].videoUrl = resultUrl;
        await dbService.updateProject(project);
        await fetchData();
        setSelectedProject({ ...project }); 

    } catch (err: any) {
         project.storyboard[sceneIndex].videoStatus = 'error';
         project.storyboard[sceneIndex].videoError = err instanceof Error ? err.message : String(err);
         await dbService.updateProject(project);
         await fetchData();
         setSelectedProject({ ...project });
    }
  };

  const renderProjectDetailsModal = () => {
    if (!selectedProject) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setSelectedProject(null)}>
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-bold text-indigo-400">{selectedProject.productName} Campaign</h2>
                    <button onClick={() => setSelectedProject(null)} className="text-gray-400 hover:text-white text-3xl">&times;</button>
                </div>
                <p className="text-sm text-gray-400 mb-4">Dibuat pada: {new Date(selectedProject.createdAt).toLocaleString()}</p>
                
                <div className="space-y-6">
                    {selectedProject.storyboard.map((scene, index) => (
                        <Card key={index} className="p-4 flex flex-col md:flex-row gap-4">
                            <div className="relative w-full md:w-1/3 group">
                                <img src={scene.image} alt={`Scene ${scene.sceneNumber}`} className="rounded-lg object-cover w-full h-full" />
                                <button onClick={() => downloadImage(scene.image, `scene_${scene.sceneNumber}.jpg`)} className="absolute top-2 right-2 bg-black/50 p-2 rounded-full text-white hover:bg-indigo-600 transition-all opacity-0 group-hover:opacity-100">
                                    <DownloadIcon className="w-5 h-5"/>
                                </button>
                            </div>
                            <div className="flex-1 space-y-3">
                                <h3 className="font-bold text-lg">Adegan {scene.sceneNumber}</h3>
                                <div>
                                    <h4 className="font-semibold text-indigo-300">Naskah</h4>
                                    <p className="text-gray-300 bg-gray-900 p-2 rounded">{scene.script}</p>
                                 </div>
                                 {scene.veoPrompt && (
                                    <div>
                                        <div className="flex justify-between items-center">
                                            <h4 className="font-semibold text-indigo-300">Prompt VEO</h4>
                                            <button onClick={() => handleCopyToClipboard(scene.veoPrompt!, `${selectedProject.id}-${scene.sceneNumber}`)} className="flex items-center gap-1 text-sm bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded">
                                                {copiedPromptId === `${selectedProject.id}-${scene.sceneNumber}` ? <CheckIcon className="w-4 h-4 text-green-400" /> : <ClipboardIcon className="w-4 h-4" />}
                                                {copiedPromptId === `${selectedProject.id}-${scene.sceneNumber}` ? 'Disalin!' : 'Salin'}
                                            </button>
                                        </div>
                                        <p className="text-gray-300 bg-gray-900 p-2 rounded text-sm">{scene.veoPrompt}</p>
                                    </div>
                                 )}
                                {settings?.isGeminigenApiKeyValid && scene.veoPrompt && (
                                    <div className="mt-4 pt-4 border-t border-gray-700">
                                        {(!scene.videoStatus || scene.videoStatus === 'idle') && (
                                            <button onClick={() => handleGenerateProjectSceneVideo(selectedProject!.id!, index)} className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-lg">
                                                Buat Video (VEO)
                                            </button>
                                        )}
                                        {scene.videoStatus === 'generating' && <p className="text-center text-blue-400 animate-pulse">Video sedang dibuat...</p>}
                                        {scene.videoStatus === 'error' && <p className="text-center text-red-400">Error: {scene.videoError}</p>}
                                        {scene.videoStatus === 'done' && scene.videoUrl && (
                                            <div className="text-center">
                                                <video controls src={scene.videoUrl} className="w-full rounded-lg mb-2" />
                                                <a href={scene.videoUrl} download={`scene_${scene.sceneNumber}.mp4`} className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg">
                                                    <DownloadIcon className="w-5 h-5"/> Unduh Video
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </Card>
                    ))}
                    {selectedProject.seoContent && <SeoDisplay content={selectedProject.seoContent} />}
                </div>
            </Card>
        </div>
    )
  }

  const renderContent = () => {
    if (isLoading) return <p>Memuat riwayat...</p>;
    if (error) return <p className="text-red-400">{error}</p>;

    if (activeTab === 'ads') {
        if (projects.length === 0) return <Card className="p-6 text-center"><p className="text-gray-400">Belum ada proyek iklan yang disimpan.</p></Card>;
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects.map((project) => (
                <Card key={project.id} className="p-4 flex flex-col justify-between hover:border-indigo-500 transition-colors group">
                    <button 
                        onClick={() => handleDeleteProject(project.id!)}
                        className="absolute top-3 right-3 z-10 bg-red-600/70 p-1.5 rounded-full text-white hover:bg-red-700 transition-all opacity-0 group-hover:opacity-100"
                        aria-label="Hapus proyek"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                    <div onClick={() => setSelectedProject(project)} className="cursor-pointer h-full flex flex-col flex-grow">
                        <div className="flex-grow">
                            <h2 className="text-xl font-bold truncate">{project.productName}</h2>
                            <p className="text-sm text-gray-400 mb-2">Avatar: {project.avatarName}</p>
                            <p className="text-xs text-gray-500 mb-4">Dibuat pada: {new Date(project.createdAt).toLocaleDateString()}</p>
                            <div className="flex -space-x-4 mb-4">
                                {project.storyboard.slice(0, 4).map((scene, index) => (
                                    <img key={index} src={scene.image} alt={`Scene ${index+1}`} className="w-12 h-12 rounded-full border-2 border-gray-900 object-cover"/>
                                ))}
                                {project.storyboard.length > 4 && <div className="w-12 h-12 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold border-2 border-gray-900">+{project.storyboard.length - 4}</div>}
                            </div>
                        </div>
                        <div className="w-full text-center mt-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                            Lihat Detail
                        </div>
                    </div>
                </Card>
                ))}
            </div>
        );
    }

    if (activeTab === 'fashion') {
        if (fashionHistory.length === 0) return <Card className="p-6 text-center"><p className="text-gray-400">Belum ada riwayat fashion yang disimpan.</p></Card>;
        
        const groupedItems = fashionHistory.reduce<Record<string, FashionHistoryGroup>>((acc, item) => {
            const key = item.batchId || `item-${item.id}`; // Fallback for items without batchId
            if (!acc[key]) {
                acc[key] = { items: [], seoContent: null, createdAt: item.createdAt };
            }
            acc[key].items.push(item);
            if (item.seoContent && !acc[key].seoContent) {
                acc[key].seoContent = item.seoContent;
            }
            return acc;
        }, {});

        const historyGroups = Object.values(groupedItems);
        
        return (
            <div className="space-y-8">
                {historyGroups.map((group) => (
                    <Card key={group.items[0].id} className="p-4 space-y-4">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-bold text-indigo-400">
                                {group.items[0].type === 'tryon' ? 'Virtual Try-On' : `Sesi Pose Fashion (${group.items.length} Pose)`}
                            </h3>
                            <p className="text-xs text-gray-500 text-right">Dibuat pada: {new Date(group.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {group.items.map(item => (
                                <Card key={item.id} className="p-2 space-y-2 flex flex-col bg-gray-900/50">
                                     <div className="relative group">
                                        <img src={item.outputImage} alt="Hasil" className="rounded-lg w-full aspect-[9/16] object-cover" />
                                         <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => handleDeleteFashionItem(item.id!)} className="bg-red-600/70 p-2 rounded-full text-white hover:bg-red-700 transition-all" title="Hapus">
                                                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                            <button onClick={() => downloadImage(item.outputImage, `fashion_item_${item.id}.jpg`)} className="bg-black/50 p-2 rounded-full text-white hover:bg-indigo-600 transition-all" title="Unduh">
                                                <DownloadIcon className="w-5 h-5"/>
                                            </button>
                                            <button onClick={() => setCroppingImage({ image: item.outputImage, id: item.id! })} className="bg-black/50 p-2 rounded-full text-white hover:bg-blue-600 transition-all" title="Potong">
                                                <CropIcon className="w-5 h-5"/>
                                            </button>
                                        </div>
                                     </div>
                                     <div className="mt-auto space-y-2">
                                         {item.type === 'pose' && item.veoPrompt && (
                                            <button onClick={() => handleCopyFashionPrompt(item.veoPrompt!, item.id!)} className="w-full text-xs flex items-center justify-center bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-2 rounded-md">
                                                {copiedFashionPromptId === item.id ? (
                                                    <><CheckIcon className="w-4 h-4 mr-1 text-green-400"/> Disalin!</>
                                                ) : (
                                                    <><ClipboardIcon className="w-4 h-4 mr-1"/> Salin Prompt VEO</>
                                                )}
                                            </button>
                                        )}
                                        {settings?.isGeminigenApiKeyValid && item.veoPrompt && (
                                            <div className="mt-2 text-center">
                                                {(!item.videoStatus || item.videoStatus === 'idle') && (
                                                    <button onClick={() => handleGenerateFashionVideo(item.id!)} className="w-full text-xs flex items-center justify-center bg-teal-600 hover:bg-teal-700 text-white font-bold p-2 rounded-md">
                                                        Buat Video (VEO)
                                                    </button>
                                                )}
                                                {item.videoStatus === 'generating' && <p className="text-xs text-blue-400 animate-pulse">Membuat video...</p>}
                                                {item.videoStatus === 'error' && <p className="text-xs text-red-400">Error: {item.videoError}</p>}
                                                {item.videoStatus === 'done' && item.videoUrl && (
                                                    <div className="mt-2">
                                                        <video controls src={item.videoUrl} className="w-full rounded mb-1" />
                                                        <a href={item.videoUrl} download={`fashion_video_${item.id}.mp4`} className="w-full text-xs flex items-center justify-center bg-green-600 hover:bg-green-700 text-white font-bold p-2 rounded-md">
                                                            <DownloadIcon className="w-4 h-4 mr-1"/> Unduh Video
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                     </div>
                                </Card>
                            ))}
                        </div>
                        {group.seoContent && (
                            <div className="pt-4 border-t border-gray-700">
                                <SeoDisplay content={group.seoContent} />
                            </div>
                        )}
                    </Card>
                ))}
            </div>
        );
    }
    
    if (activeTab === 'tts') {
        if (ttsHistory.length === 0) return <Card className="p-6 text-center"><p className="text-gray-400">Belum ada riwayat suara yang disimpan.</p></Card>;
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {ttsHistory.map((item) => (
                    <Card key={item.id} className="p-4 space-y-3 flex flex-col group">
                        <button 
                            onClick={() => handleDeleteTtsItem(item.id!)}
                            className="absolute top-3 right-3 z-10 bg-red-600/70 p-1.5 rounded-full text-white hover:bg-red-700 transition-all opacity-0 group-hover:opacity-100"
                            aria-label="Hapus item"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                        <div className="flex-grow space-y-3">
                            <p className="text-gray-300 bg-gray-900 p-2 rounded text-sm h-20 overflow-y-auto">{item.text}</p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-400">
                                <span><strong>Suara:</strong> {item.voice}</span>
                                <span><strong>Gaya:</strong> {item.style || 'Default'}</span>
                                <span className="col-span-2"><strong>Kecepatan:</strong> {item.speakingRate ? `${item.speakingRate}x` : '1x'}</span>
                            </div>
                        </div>
                        <div className="mt-auto space-y-2">
                             <TtsAudioPlayer item={item} />
                             <p className="text-xs text-gray-500 text-center">Dibuat pada: {new Date(item.createdAt).toLocaleString()}</p>
                        </div>
                    </Card>
                ))}
            </div>
        );
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-500 to-pink-500">Riwayat Proyek</h1>
      
      <div className="border-b border-gray-700">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button onClick={() => setActiveTab('ads')} className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${activeTab === 'ads' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'}`}>
                Kampanye Iklan
            </button>
            <button onClick={() => setActiveTab('fashion')} className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${activeTab === 'fashion' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'}`}>
                Edit Fashion
            </button>
            <button onClick={() => setActiveTab('tts')} className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${activeTab === 'tts' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'}`}>
                Suara
            </button>
        </nav>
      </div>

      {renderContent()}
      {renderProjectDetailsModal()}
      {croppingImage && (
        <ImageCropper
            src={croppingImage.image}
            onCrop={handleCropComplete}
            onClose={() => setCroppingImage(null)}
        />
       )}
    </div>
  );
};

export default History;
