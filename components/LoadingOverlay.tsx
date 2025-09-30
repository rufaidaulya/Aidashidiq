import React from 'react';

interface LoadingOverlayProps {
  text: string;
  onCancel?: () => void;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ text, onCancel }) => {
  return (
    <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center z-50">
      {/* Spinner is the top element */}
      <div className="relative flex items-center justify-center">
        <div className="absolute w-24 h-24 border-4 border-indigo-500/50 rounded-full"></div>
        <div className="absolute w-24 h-24 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <div className="absolute w-16 h-16 bg-indigo-500/20 rounded-full animate-ping"></div>
      </div>
      
      {/* Text is positioned below the spinner with a distinct margin */}
      <p className="mt-8 text-xl font-semibold text-white tracking-wider animate-pulse">{text}</p>
      
      {/* The cancel button is placed below the text */}
      {onCancel && (
        <button
          onClick={onCancel}
          className="mt-6 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg shadow-lg transition-transform transform hover:scale-105"
        >
          Hentikan Proses
        </button>
      )}
    </div>
  );
};

export default LoadingOverlay;