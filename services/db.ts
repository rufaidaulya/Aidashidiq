
import { Avatar, Product, Project, FashionHistoryItem, Location, TTSHistoryItem } from '../types';

const DB_NAME = 'SuperAffiliateDB';
// FIX: Incremented DB version to handle schema change for fashionHistory.
const DB_VERSION = 5; 

let db: IDBDatabase;

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database error:', request.error);
      reject('Error opening database');
    };

    request.onsuccess = (event) => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const dbInstance = (event.target as IDBOpenDBRequest).result;
      if (!dbInstance.objectStoreNames.contains('avatars')) {
        dbInstance.createObjectStore('avatars', { keyPath: 'id', autoIncrement: true });
      }
      if (!dbInstance.objectStoreNames.contains('products')) {
        dbInstance.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
      }
      if (!dbInstance.objectStoreNames.contains('projects')) {
        dbInstance.createObjectStore('projects', { keyPath: 'id', autoIncrement: true });
      }
      if (!dbInstance.objectStoreNames.contains('fashionHistory')) {
        dbInstance.createObjectStore('fashionHistory', { keyPath: 'id', autoIncrement: true });
      }
      if (!dbInstance.objectStoreNames.contains('locations')) {
        dbInstance.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
      }
      // FIX: Add 'ttsHistory' object store.
      if (!dbInstance.objectStoreNames.contains('ttsHistory')) {
        dbInstance.createObjectStore('ttsHistory', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
};

export const saveData = <T,>(storeName: string, data: T): Promise<number> => {
  return new Promise(async (resolve, reject) => {
    const db = await initDB();
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.add(data);

    request.onsuccess = () => resolve(request.result as number);
    request.onerror = () => reject(request.error);
  });
};

export const getAllData = <T,>(storeName: string): Promise<T[]> => {
    return new Promise(async (resolve, reject) => {
        const db = await initDB();
        if (!db.objectStoreNames.contains(storeName)) {
            return resolve([]);
        }
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const updateData = <T extends { id?: number }>(storeName: string, data: T): Promise<number> => {
    return new Promise(async (resolve, reject) => {
        if (!data.id) return reject("Data must have an id to be updated");
        const db = await initDB();
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(data);

        request.onsuccess = () => resolve(request.result as number);
        request.onerror = () => reject(request.error);
    });
};

export const deleteData = (storeName: string, id: number): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    const db = await initDB();
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const dbService = {
  addAvatar: (avatar: Avatar) => saveData<Avatar>('avatars', avatar),
  getAvatars: () => getAllData<Avatar>('avatars'),
  updateAvatar: (avatar: Avatar) => updateData<Avatar>('avatars', avatar),
  deleteAvatar: (id: number) => deleteData('avatars', id),
  
  addProduct: (product: Product) => saveData<Product>('products', product),
  getProducts: () => getAllData<Product>('products'),
  updateProduct: (product: Product) => updateData<Product>('products', product),
  deleteProduct: (id: number) => deleteData('products', id),

  addProject: (project: Project) => saveData<Project>('projects', project),
  updateProject: (project: Project) => updateData<Project>('projects', project),
  getProjects: () => getAllData<Project>('projects'),
  deleteProject: (id: number) => deleteData('projects', id),

  addFashionHistoryItem: (item: FashionHistoryItem) => saveData<FashionHistoryItem>('fashionHistory', item),
  getFashionHistoryItems: () => getAllData<FashionHistoryItem>('fashionHistory'),
  updateFashionHistoryItem: (item: FashionHistoryItem) => updateData<FashionHistoryItem>('fashionHistory', item),
  deleteFashionHistoryItem: (id: number) => deleteData('fashionHistory', id),

  addLocation: (location: Location) => saveData<Location>('locations', location),
  getLocations: () => getAllData<Location>('locations'),
  updateLocation: (location: Location) => updateData<Location>('locations', location),
  deleteLocation: (id: number) => deleteData('locations', id),

  // FIX: Add methods for managing TTS history.
  addTTSHistoryItem: (item: TTSHistoryItem) => saveData<TTSHistoryItem>('ttsHistory', item),
  getTTSHistoryItems: () => getAllData<TTSHistoryItem>('ttsHistory'),
  deleteTTSHistoryItem: (id: number) => deleteData('ttsHistory', id),
};