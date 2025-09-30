export type Page = 'home' | 'general-product' | 'asset' | 'fashion' | 'history' | 'text-to-speech' | 'video-generator';

export interface SeoContent {
  judul_clickbait: string;
  tiktok: {
    deskripsi: string;
    tagar: string;
  };
  shopee: {
    deskripsi: string;
    tagar: string;
  };
  reels_youtube: {
    deskripsi: string;
    tagar: string;
  };
  facebook_pro: {
    deskripsi: string;
    tagar: string;
  };
  whatsapp: {
    deskripsi: string;
    tagar: string;
  };
}

export interface Avatar {
  id?: number;
  name: string;
  imageBase64: string;
  gender?: 'Pria' | 'Wanita';
}

export interface Product {
  id?: number;
  name: string;
  description: string;
  imageBase64: string;
}

export interface Location {
  id?: number;
  name: string;
  imageBase64: string;
}

export interface Scene {
  sceneNumber: number;
  description: string;
  script: string;
  image: string;
  veoPrompt?: string;
  videoStatus?: 'idle' | 'generating' | 'done' | 'error';
  videoUrl?: string;
  videoError?: string;
}

export interface Project {
  id?: number;
  avatarId: number;
  productId: number;
  avatarName: string;
  productName: string;
  storyboard: Scene[];
  createdAt: string;
  seoContent?: SeoContent;
}

export interface FashionHistoryItem {
    id?: number;
    type: 'tryon' | 'pose';
    inputImage1: string;
    inputImage2?: string;
    outputImage: string;
    createdAt: string;
    veoPrompt?: string;
    seoContent?: SeoContent;
    batchId?: string;
    videoStatus?: 'idle' | 'generating' | 'done' | 'error';
    videoUrl?: string;
    videoError?: string;
}

export interface TTSHistoryItem {
    id?: number;
    text: string;
    voice: string;
    style: string;
    audioBase64: string;
    createdAt: string;
    speakingRate?: number;
}

// New types for Video Generator options
export type VeoModel = 'veo-2' | 'veo-3' | 'veo-3-fast';
export type AspectRatio = '9:16' | '16:9';
export type Resolution = '720p' | '1080p';
export type ServiceMode = 'unstable' | 'stable';