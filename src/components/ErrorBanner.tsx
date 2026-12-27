import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBannerProps {
  message: string | null;
  onRetry?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message, onRetry }) => {
  if (!message) return null;
  return (
    <div role="alert" className="bg-rose-50 border border-rose-200 rounded p-4 text-rose-900 text-xs flex items-center justify-between gap-3">
      <div className="flex items-center space-x-2 text-rose-800 font-semibold">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-3 py-1 bg-rose-800 hover:bg-rose-900 text-white font-semibold rounded shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  );
};
