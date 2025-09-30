import React, { useState, useEffect, useCallback, useRef, useContext } from 'react';
import { dbService } from '../services/db';
import * as storyboardService from '../services/gemini/storyboardService';
import * as seoService from '../services/gemini/seoService';
import { Avatar, Product, Scene, Project, Page, Location, SeoContent } from '../types';
import LoadingOverlay from './LoadingOverlay';
import Card from './Card';
import { DownloadIcon, ClipboardIcon, CheckIcon, CropIcon } from './icons/Icons';
import ImageCropper from './ImageCropper';
import SeoDisplay from './SeoDisplay';
import { SettingsContext } from '../contexts/SettingsContext';
import * as videoService from '../services/gemini/videoService';

type Step = 'setup' | 'storyboard' | 'final';
type VoiceOverStyle = 'narasi' | 'lypsing';

interface GeneralProductManagerProps {
    setCurrentPage: (page: Page) => void;
}

const cancellableRetry = async <T,>(
  asyncFn: () => Promise<T>,
  options: {
    maxRetries?: number;
    delayMs?: number;
    onRetry: (attempt: number, error: any) => void;
    isCancelled: () => boolean;
  }
): Promise<T> => {
  const { maxRetries = 5, delayMs = 2000, onRetry, isCancelled } = options;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    if (isCancelled()) {
      throw new Error("Operation cancelled by user.");
    }
    try {
      return await asyncFn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries) {
        onRetry(attempt, error);
        // Exponential backoff
        const delay = delayMs * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
};


const AssetSelector: React.FC<{
    items: any[];
    selectedId: string;
    onSelect: (id: string) => void;
    title: string;
    renderItem: (item: any) => React.ReactNode;
    onAddNew: () => void;
}> = ({ items, selectedId, onSelect, title, renderItem, onAddNew }) => (
    <div className="space-y-3">
        <h3 className="text-lg font-semibold text-gray-200">{title}</h3>
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2">
            {items.map(item => (
                <Card 
                    key={item.id} 
                    onClick={() => onSelect(item.id!.toString())}
                    className={`p-1 cursor-pointer transition-colors duration-200 ${selectedId === item.id!.toString() ? 'border-indigo-500 ring-2 ring-indigo-500' : 'border-gray-700'}`}
                >
                    {renderItem(item)}
                </Card>
            ))}
             <Card 
                onClick={onAddNew}
                className="p-1 cursor-pointer transition-colors duration-200 border-gray-600 hover:border-indigo-500 bg-gray-700/50 flex flex-col items-center justify-center aspect-square"
            >
                <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-xl font-bold mb-1">+</div>
                <p className="text-[10px] text-center font-semibold leading-tight">Buat Baru</p>
            </Card>
        </div>
    </div>
);

const GeneralProductManager: React.FC<GeneralProductManagerProps> = ({ setCurrentPage }) => {
  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [sceneCount, setSceneCount] = useState<number>(3);
  const [language, setLanguage] = useState<string>('Bahasa Indonesia');
  const [customLanguage, setCustomLanguage] = useState<string>('');
  const [promotionStyle, setPromotionStyle] = useState<string>('');
  const [cta, setCta] = useState<string>('');
  const [customCta, setCustomCta] = useState<string>('');
  const [voice, setVoice] = useState<string>('');
  const [voiceOverStyle, setVoiceOverStyle] = useState<VoiceOverStyle>('narasi');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingText, setLoadingText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [storyboard, setStoryboard] = useState<Scene[]>([]);
  const [seoContent, setSeoContent] = useState<SeoContent | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [currentStep, setCurrentStep] = useState<Step>('setup');
  const [copiedPromptIndex, setCopiedPromptIndex] = useState<number | null>(null);
  const [croppingImage, setCroppingImage] = useState<{ image: string; index: number } | null>(null);
  const [openVeoAccordion, setOpenVeoAccordion] = useState<number | null>(null);
  const isCancelledRef = useRef(false);
  const settings = useContext(SettingsContext);


  const fetchData = useCallback(async () => {
    try {
      const [avatarsData, productsData, locationsData] = await Promise.all([
        dbService.getAvatars(),
        dbService.getProducts(),
        dbService.getLocations(),
      ]);
      setAvatars(avatarsData);
      setProducts(productsData);
      setLocations(locationsData);
    } catch (err) {
      console.error("Failed to fetch data:", err);
      setError("Gagal memuat data dari database.");
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (selectedAvatarId) {
      const selectedAvatar = avatars.find(a => a.id === parseInt(selectedAvatarId));
      if (selectedAvatar?.gender) {
        const voiceMapping = {
          'Pria': 'Pria / Male',
          'Wanita': 'Wanita / Female'
        };
        setVoice(voiceMapping[selectedAvatar.gender]);
      }
    } else {
        setVoice(''); // Reset if no avatar is selected
    }
  }, [selectedAvatarId, avatars]);

  const handleGenerateStoryboard = async () => {
    const finalLanguage = language === 'Isi Sendiri' ? customLanguage : language;
    const finalCta = cta === 'Isi Sendiri...' ? customCta : cta;
    if (!selectedAvatarId || !selectedProductId || !promotionStyle || !finalLanguage || !finalCta || !voice) {
      setError("Silakan lengkapi semua pilihan konsep iklan terlebih dahulu.");
      return;
    }
    setError(null);
    setIsLoading(true);
    setStoryboard([]);
    isCancelledRef.current = false;
    
    try {
      const avatar = avatars.find(a => a.id === parseInt(selectedAvatarId));
      const product = products.find(p => p.id === parseInt(selectedProductId));
      const location = locations.find(l => l.id === parseInt(selectedLocationId));
      if (!avatar || !product) throw new Error("Aset tidak ditemukan.");
      
      setLoadingText("Membuat konsep storyboard...");
      const generatedStoryboardText = await cancellableRetry(
        () => storyboardService.generateStoryboard(product, sceneCount, finalLanguage, promotionStyle),
        {
          onRetry: (attempt) => setLoadingText(`Gagal membuat storyboard. Mencoba lagi... (${attempt}/5)`),
          isCancelled: () => isCancelledRef.current
        }
      );

      if (generatedStoryboardText.length > 0) {
        const lastSceneIndex = generatedStoryboardText.length - 1;
        generatedStoryboardText[lastSceneIndex].script = `${generatedStoryboardText[lastSceneIndex].script} ${finalCta}.`;
      }
      
      const scenes: Scene[] = [];
      for (let i = 0; i < generatedStoryboardText.length; i++) {
        if (isCancelledRef.current) throw new Error("Operation cancelled by user.");
        setLoadingText(`Membuat gambar untuk adegan ${i + 1}/${sceneCount}...`);
        const sceneText = generatedStoryboardText[i];
        
        const sceneImage = await cancellableRetry(
          () => storyboardService.composeSceneImage(avatar.imageBase64, product.imageBase64, sceneText.description, location?.imageBase64),
          {
            onRetry: (attempt) => setLoadingText(`Gagal adegan ${i + 1}. Mencoba lagi... (${attempt}/5)`),
            isCancelled: () => isCancelledRef.current
          }
        );
        
        scenes.push({
          sceneNumber: i + 1,
          description: sceneText.description,
          script: sceneText.script,
          image: `data:image/jpeg;base64,${sceneImage}`
        });
      }
      setStoryboard(scenes);
      setCurrentStep('storyboard');
    } catch (err: any) {
      console.error(err);
      if (err.message.includes("cancelled")) {
        setError("Proses dihentikan oleh pengguna.");
      } else {
        setError("Terjadi kesalahan saat membuat storyboard. Coba lagi.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleScriptChange = (index: number, newScript: string) => {
    const updatedStoryboard = [...storyboard];
    updatedStoryboard[index].script = newScript;
    setStoryboard(updatedStoryboard);
  };

  const autoSaveProject = async (storyboardToSave: Scene[], seoToSave: SeoContent | null): Promise<number> => {
      const avatar = avatars.find(a => a.id === parseInt(selectedAvatarId));
      const product = products.find(p => p.id === parseInt(selectedProductId));
  
      if (!avatar || !product) {
        console.error("Auto-save failed: assets not found.");
        throw new Error("Aset tidak ditemukan untuk menyimpan proyek.");
      }
  
      const project: Project = {
        avatarId: avatar.id!,
        productId: product.id!,
        avatarName: avatar.name,
        productName: product.name,
        storyboard: storyboardToSave,
        createdAt: new Date().toISOString(),
        seoContent: seoToSave || undefined
      };
  
      const newId = await dbService.addProject(project);
      console.log("Project auto-saved successfully with ID:", newId);
      return newId;
  };
  
  const handleGenerateFinalPrompts = async () => {
    const avatar = avatars.find(a => a.id === parseInt(selectedAvatarId));
    const product = products.find(p => p.id === parseInt(selectedProductId));

    if (!avatar || !avatar.gender) {
        setError("Avatar yang dipilih tidak memiliki informasi jenis kelamin.");
        return;
    }
    if (!product) {
        setError("Produk tidak ditemukan.");
        return;
    }

    setIsLoading(true);
    setError(null);
    isCancelledRef.current = false;
    const finalLanguage = language === 'Isi Sendiri' ? customLanguage : language;
    try {
        setLoadingText("Membuat prompt VEO final...");
        const prompts = await cancellableRetry(
          () => storyboardService.generateVeoPrompts(storyboard, finalLanguage, voiceOverStyle, avatar.gender!),
          {
            onRetry: (attempt) => setLoadingText(`Gagal membuat prompt. Mencoba lagi... (${attempt}/5)`),
            isCancelled: () => isCancelledRef.current,
          }
        );
        
        const finalStoryboard = storyboard.map((scene, index) => ({
            ...scene,
            veoPrompt: prompts[index]
        }));
        setStoryboard(finalStoryboard);

        if (isCancelledRef.current) throw new Error("Operation cancelled by user.");

        setLoadingText("Membuat konten SEO...");
        const context = `Iklan untuk produk '${product.name}' (${product.description}). Naskah iklan: ${finalStoryboard.map(s => s.script).join(' ')}`;
        const generatedSeo = await seoService.generateSeoContent(context);
        setSeoContent(generatedSeo);
        
        if (isCancelledRef.current) throw new Error("Operation cancelled by user.");

        setLoadingText("Menyimpan proyek...");
        const newProjectId = await autoSaveProject(finalStoryboard, generatedSeo);
        setProjectId(newProjectId);
        setCurrentStep('final');

    } catch (err: any) {
      console.error(err);
       if (err.message.includes("cancelled")) {
        setError("Proses dihentikan oleh pengguna.");
      } else {
        setError("Gagal membuat hasil akhir. Coba lagi.");
      }
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleGenerateSingleSceneVideo = async (sceneIndex: number) => {
    if (!settings?.geminigenApiKey || !storyboard[sceneIndex].veoPrompt || !storyboard[sceneIndex].image) {
        if (!settings?.geminigenApiKey) settings?.setIsSettingsOpen(true);
        return;
    }

    const updateSceneStatus = (index: number, status: Scene['videoStatus'], data?: { url?: string; error?: string }) => {
        setStoryboard(prev => {
            const newStoryboard = [...prev];
            newStoryboard[index] = {
                ...newStoryboard[index],
                videoStatus: status,
                videoUrl: data?.url !== undefined ? data.url : newStoryboard[index].videoUrl,
                videoError: data?.error !== undefined ? data.error : newStoryboard[index].videoError,
            };
            return newStoryboard;
        });
    };
    
    updateSceneStatus(sceneIndex, 'generating', { url: undefined, error: undefined });
    
    const scene = storyboard[sceneIndex];
    const imageBase64 = scene.image.split(',')[1];
    const mimeType = scene.image.split(';')[0].split(':')[1];

    try {
        const resultUrl = await videoService.generateVideo({
            apiKey: settings.geminigenApiKey,
            prompt: scene.veoPrompt!,
            imageBase64,
            mimeType,
            model: 'veo-2',
            aspectRatio: '9:16',
            resolution: '720p',
            serviceMode: 'unstable'
        });
        
        updateSceneStatus(sceneIndex, 'done', { url: resultUrl });
        
        // Update database in the background
        const projects = await dbService.getProjects();
        const currentProject = projects.find(p => p.id === projectId);
        if (currentProject) {
            currentProject.storyboard[sceneIndex].videoStatus = 'done';
            currentProject.storyboard[sceneIndex].videoUrl = resultUrl;
            await dbService.updateProject(currentProject);
        }

    } catch (err: any) {
        updateSceneStatus(sceneIndex, 'error', { error: err instanceof Error ? err.message : String(err) });
    }
  };
  
  const handleGenerateAllVideos = () => {
    storyboard.forEach((scene, index) => {
      if (settings?.geminigenApiKey && scene.veoPrompt && scene.image && (!scene.videoStatus || ['idle', 'error'].includes(scene.videoStatus))) {
        handleGenerateSingleSceneVideo(index);
      }
    });
  };

  const handleCropComplete = (croppedImageUrl: string) => {
    if (croppingImage === null) return;
    const updatedStoryboard = [...storyboard];
    updatedStoryboard[croppingImage.index].image = croppedImageUrl;
    setStoryboard(updatedStoryboard);
    setCroppingImage(null);
  };

  const resetState = () => {
    setCurrentStep('setup');
    setStoryboard([]);
    setSelectedAvatarId('');
    setSelectedProductId('');
    setSelectedLocationId('');
    setPromotionStyle('');
    setCta('');
    setCustomCta('');
    setVoice('');
    setVoiceOverStyle('narasi');
    setError(null);
    setSeoContent(null);
    setProjectId(null);
  };

  const downloadImage = (base64Image: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = base64Image;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedPromptIndex(index);
    setTimeout(() => setCopiedPromptIndex(null), 2000);
  };

  const renderStep = (stepNum: number, title: string, children: React.ReactNode) => (
    <Card className="p-6">
        <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-xl font-bold">
                {stepNum}
            </div>
            <div className="flex-1">
                <h2 className="text-2xl font-bold mb-4">{title}</h2>
                {children}
            </div>
        </div>
    </Card>
  );
  
  const finalLang = language === 'Isi Sendiri' ? customLanguage : language;
  const finalCta = cta === 'Isi Sendiri...' ? customCta : cta;
  const isSetupComplete = selectedAvatarId && selectedProductId && promotionStyle && finalLang && finalCta && voice && voiceOverStyle;

  return (
    <div className="space-y-8">
      {isLoading && <LoadingOverlay text={loadingText} onCancel={() => isCancelledRef.current = true} />}
      <h1 className="text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-500 to-pink-500">Iklan Produk Umum</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {/* Left Card for Asset Selection */}
        <Card className="p-6 md:col-span-3">
            <div className="space-y-6">
                <AssetSelector 
                    title="1. Pilih Avatar"
                    items={avatars}
                    selectedId={selectedAvatarId}
                    onSelect={setSelectedAvatarId}
                    onAddNew={() => setCurrentPage('asset')}
                    renderItem={(item: Avatar) => (
                        <>
                            <img src={`data:image/jpeg;base64,${item.imageBase64}`} alt={item.name} className="aspect-square w-full object-cover rounded-md" />
                            <p className="text-[10px] font-medium truncate text-center mt-1 whitespace-nowrap">{item.name}</p>
                        </>
                    )}
                />
                <AssetSelector 
                    title="2. Pilih Produk"
                    items={products}
                    selectedId={selectedProductId}
                    onSelect={setSelectedProductId}
                    onAddNew={() => setCurrentPage('asset')}
                    renderItem={(item: Product) => (
                        <>
                            <div className="aspect-square w-full rounded-md bg-gray-900 flex items-center justify-center">
                               <img src={`data:image/jpeg;base64,${item.imageBase64}`} alt={item.name} className="max-h-full max-w-full" />
                            </div>
                            <p className="text-[10px] font-medium truncate text-center mt-1 whitespace-nowrap">{item.name}</p>
                        </>
                    )}
                />
                <AssetSelector 
                    title="3. Pilih Lokasi (Opsional)"
                    items={locations}
                    selectedId={selectedLocationId}
                    onSelect={(id) => setSelectedLocationId(id === selectedLocationId ? '' : id)} // Allow deselect
                    onAddNew={() => setCurrentPage('asset')}
                    renderItem={(item: Location) => (
                        <>
                            <img src={`data:image/jpeg;base64,${item.imageBase64}`} alt={item.name} className="aspect-square w-full object-cover rounded-md" />
                            <p className="text-[10px] font-medium truncate text-center mt-1 whitespace-nowrap">{item.name}</p>
                        </>
                    )}
                />
            </div>
        </Card>
        
        {/* Right Card for Ad Concept and Generation */}
        <Card className="p-6 md:col-span-2 flex flex-col">
            <div className="flex-grow">
                <h3 className="text-xl font-bold text-gray-200 mb-4">4. Atur Konsep Iklan</h3>
                <div className="space-y-4">
                    <div>
                        <label htmlFor="promotionStyle" className="block text-sm font-medium text-gray-300 mb-2">Gaya Promosi</label>
                        <select id="promotionStyle" value={promotionStyle} onChange={e => setPromotionStyle(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500">
                            <option value="">-- Pilih Gaya --</option>
                            <option>Informatif & Edukatif</option>
                            <option>Emosional & Aspiratif</option>
                            <option>Modern & Enerjik</option>
                        </select>
                    </div>
                     <div>
                        <label htmlFor="cta" className="block text-sm font-medium text-gray-300 mb-2">CTA / Ajakan Beli</label>
                        <select id="cta" value={cta} onChange={e => setCta(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500">
                            <option value="">-- Pilih CTA --</option>
                            <option>Cek Keranjang Kuning</option>
                            <option>Cek Keranjang Kiri Bawah</option>
                            <option>Cek Link di Profil</option>
                            <option>Isi Sendiri...</option>
                        </select>
                    </div>
                    {cta === 'Isi Sendiri...' && (
                        <div>
                            <label htmlFor="customCta" className="block text-sm font-medium text-gray-300 mb-2">Masukkan CTA Kustom</label>
                            <input type="text" id="customCta" value={customCta} onChange={e => setCustomCta(e.target.value)} placeholder="Contoh: Beli sekarang!" className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500" />
                        </div>
                    )}
                    <div>
                        <label htmlFor="scenes" className="block text-sm font-medium text-gray-300 mb-2">Jumlah Adegan</label>
                        <input type="number" id="scenes" value={sceneCount} onChange={e => setSceneCount(parseInt(e.target.value))} min="1" max="10" className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500" />
                    </div>
                    <div>
                        <label htmlFor="language" className="block text-sm font-medium text-gray-300 mb-2">Bahasa Naskah</label>
                        <select id="language" value={language} onChange={e => setLanguage(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500">
                            <option>Bahasa Indonesia</option>
                            <option>English</option>
                            <option>Isi Sendiri</option>
                        </select>
                    </div>
                    {language === 'Isi Sendiri' && (
                         <div>
                            <label htmlFor="customLanguage" className="block text-sm font-medium text-gray-300 mb-2">Masukkan Bahasa</label>
                            <input type="text" id="customLanguage" value={customLanguage} onChange={e => setCustomLanguage(e.target.value)} placeholder="Contoh: Bahasa Jawa, Sunda, Betawi..." className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500" />
                        </div>
                    )}
                     <div>
                        <label htmlFor="voiceOverStyle" className="block text-sm font-medium text-gray-300 mb-2">Gaya Voice Over</label>
                        <select id="voiceOverStyle" value={voiceOverStyle} onChange={e => setVoiceOverStyle(e.target.value as VoiceOverStyle)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2.5 text-white focus:ring-indigo-500 focus:border-indigo-500">
                            <option value="narasi">Narasi</option>
                            <option value="lypsing">Lypsing</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="mt-auto pt-6 border-t border-gray-700">
                <button
                    onClick={handleGenerateStoryboard}
                    disabled={isLoading || !isSetupComplete}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors text-lg"
                    >
                    Buat Storyboard & Gambar
                </button>
            </div>
        </Card>
      </div>
      
      {error && <p className="text-red-400 text-center p-4 bg-red-900/50 rounded-lg">{error}</p>}

      {(currentStep === 'storyboard' || currentStep === 'final') && storyboard.length > 0 && renderStep(2, currentStep === 'final' ? "Hasil Akhir: Gambar, Prompt & SEO" : "Review & Edit Storyboard", (
        <div className="space-y-6">
            {currentStep === 'final' && settings?.isGeminigenApiKeyValid && (
              <div className="flex justify-end">
                  <button
                      onClick={handleGenerateAllVideos}
                      disabled={isLoading || storyboard.every(s => s.videoStatus && ['generating', 'done'].includes(s.videoStatus))}
                      className="btn-primary font-bold py-2 px-6 rounded-lg text-sm"
                  >
                      Buat Semua Video
                  </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {storyboard.map((scene, index) => (
                    <Card key={index} className="p-4 flex flex-col gap-4 bg-gray-900">
                        <div className="relative w-full group aspect-[9/16]">
                            <img src={scene.image} alt={`Scene ${scene.sceneNumber}`} className="rounded-lg object-cover w-full h-full" />
                             <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => downloadImage(scene.image, `scene_${scene.sceneNumber}.jpg`)} className="bg-black/50 p-2 rounded-full text-white hover:bg-indigo-600" title="Unduh Gambar">
                                    <DownloadIcon className="w-5 h-5"/>
                                </button>
                                <button onClick={() => setCroppingImage({ image: scene.image, index: index })} className="bg-black/50 p-2 rounded-full text-white hover:bg-blue-600" title="Potong Gambar">
                                    <CropIcon className="w-5 h-5"/>
                                </button>
                             </div>
                        </div>
                        <div className="flex-1 flex flex-col space-y-3">
                            <div className="flex-grow">
                                <h3 className="font-bold text-lg text-indigo-400">Adegan {scene.sceneNumber}</h3>
                                <p className="text-sm text-gray-400">{scene.description}</p>
                                
                                {currentStep === 'final' && scene.veoPrompt ? (
                                     <div className="mt-3 space-y-3">
                                        {settings?.isGeminigenApiKeyValid && scene.veoPrompt && (
                                            <div>
                                                {(!scene.videoStatus || scene.videoStatus === 'idle') && (
                                                    <button onClick={() => handleGenerateSingleSceneVideo(index)} className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-lg text-sm">
                                                        Buat Video
                                                    </button>
                                                )}
                                                {scene.videoStatus === 'generating' && <p className="text-center text-blue-400 animate-pulse text-sm">Video dibuat...</p>}
                                                {scene.videoStatus === 'error' && <p className="text-center text-red-400 text-sm">Error: {scene.videoError}</p>}
                                                {scene.videoStatus === 'done' && scene.videoUrl && (
                                                    <div className="text-center">
                                                        <video controls src={scene.videoUrl} className="w-full rounded-lg mb-2" />
                                                        <a href={scene.videoUrl} download={`scene_${scene.sceneNumber}.mp4`} className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg text-sm">
                                                            <DownloadIcon className="w-5 h-5"/> Unduh
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        <div className="border border-gray-700 rounded-lg overflow-hidden">
                                            <div className="flex justify-between items-center p-3 bg-gray-800 hover:bg-gray-700">
                                                <button
                                                    onClick={() => setOpenVeoAccordion(openVeoAccordion === index ? null : index)}
                                                    className="flex-grow flex items-center justify-between text-left focus:outline-none"
                                                >
                                                    <h4 className="font-semibold text-gray-300 text-sm">Prompt VEO</h4>
                                                    <svg className={`w-5 h-5 transform transition-transform ${openVeoAccordion === index ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </button>
                                                 <button onClick={(e) => { e.stopPropagation(); handleCopyToClipboard(scene.veoPrompt!, index); }} className="ml-4 flex items-center gap-1 text-xs bg-gray-600 hover:bg-gray-500 px-2 py-1 rounded shrink-0">
                                                    {copiedPromptIndex === index ? <CheckIcon className="w-4 h-4 text-green-400" /> : <ClipboardIcon className="w-4 h-4" />}
                                                    {copiedPromptIndex === index ? 'Disalin' : 'Salin'}
                                                </button>
                                            </div>
                                            {openVeoAccordion === index && (
                                                <div className="p-4 bg-gray-900/50 max-h-40 overflow-y-auto">
                                                    <p className="text-gray-300 text-xs whitespace-pre-wrap">{scene.veoPrompt}</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                     <div className="mt-2">
                                        <label htmlFor={`script-${index}`} className="block text-sm font-medium text-gray-300">Naskah (Bisa diedit)</label>
                                         <textarea
                                            id={`script-${index}`}
                                            rows={4}
                                            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 text-white text-sm"
                                            value={scene.script}
                                            onChange={(e) => handleScriptChange(index, e.target.value)}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            {currentStep === 'final' && seoContent && <SeoDisplay content={seoContent} />}
            
            {currentStep === 'storyboard' && (
                <button
                    onClick={handleGenerateFinalPrompts}
                    disabled={isLoading}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-900 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
                >
                    Konfirmasi & Buat Hasil Akhir
                </button>
            )}
             {currentStep === 'final' && (
                 <div className="space-y-4 pt-6 border-t border-gray-700">
                     <button
                        onClick={resetState}
                        className="w-full bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-lg transition-colors"
                    >
                        Buat Iklan Baru
                    </button>
                 </div>
             )}
        </div>
      ))}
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

export default GeneralProductManager;