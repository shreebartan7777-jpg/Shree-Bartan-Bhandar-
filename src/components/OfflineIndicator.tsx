import React from 'react';
import {WifiOff} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useOnlineStatus} from '../hooks/usePWA';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const {pick} = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-slate-900 border border-amber-500/40 px-4 py-2 text-xs font-medium text-amber-100 shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>
        {pick(
          'ऑफ़लाइन मोड — सहेजा गया डेटा दिखाया जा रहा है',
          'Offline Mode — Showing saved data'
        )}
      </span>
    </div>
  );
};
