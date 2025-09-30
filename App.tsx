
import React, { useState, useEffect, useContext } from 'react';
import Sidebar from './components/Sidebar';
import Home from './components/Home';
import AssetManager from './components/AssetManager';
import History from './components/History';
import FashionManager from './components/FashionManager';
import GeneralProductManager from './components/GeneralProductManager';
import TextToSpeech from './components/TextToSpeech';
import VideoGenerator from './components/VideoGenerator';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import SettingsPopup from './components/SettingsPopup';
import { SettingsProvider, SettingsContext } from './contexts/SettingsContext';
import { Page } from './types';

const AppContent: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const settings = useContext(SettingsContext);

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty('--global-mouse-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--global-mouse-y', `${e.clientY}px`);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
    };
  }, []);

  // FIX: The function can receive 'settings' as a page, so the type is updated to Page | 'settings'.
  const handleSetCurrentPage = (page: Page | 'settings') => {
    if (page === 'settings') {
        settings?.setIsSettingsOpen(true);
    } else {
        setCurrentPage(page);
    }
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Home setCurrentPage={setCurrentPage} />;
      case 'general-product':
        return <GeneralProductManager setCurrentPage={setCurrentPage} />;
      case 'asset':
        return <AssetManager />;
      case 'fashion':
        return <FashionManager />;
      case 'text-to-speech':
        return <TextToSpeech />;
      case 'video-generator':
        return <VideoGenerator />;
      case 'history':
        return <History />;
      default:
        return <Home setCurrentPage={setCurrentPage} />;
    }
  };

  return (
    <div className="text-white min-h-screen flex">
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={handleSetCurrentPage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="flex flex-col flex-1 md:ml-64">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />
        <main key={currentPage} className="flex-1 p-4 sm:p-6 lg:p-10 overflow-y-auto pb-24 md:pb-10 page-fade-in">
          {renderPage()}
        </main>
        <BottomNav currentPage={currentPage} setCurrentPage={handleSetCurrentPage} />
      </div>
      {settings?.isSettingsOpen && <SettingsPopup />}
    </div>
  );
};


const App: React.FC = () => {
  return (
    <SettingsProvider>
      <AppContent />
    </SettingsProvider>
  )
}

export default App;