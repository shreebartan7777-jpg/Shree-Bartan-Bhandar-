import React from 'react';
import {ArrowUpCircle, ExternalLink, Sparkles, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import type {AppStoreUpdateInfo} from '../lib/appUpdate';

interface NativeAppUpdateModalProps {
  update: AppStoreUpdateInfo | null;
  onDismiss: () => void;
}

export const NativeAppUpdateModal: React.FC<NativeAppUpdateModalProps> = ({
  update,
  onDismiss,
}) => {
  const {pick} = useLanguage();

  if (!update) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white border border-amber-200/80 shadow-2xl overflow-hidden">
        {/* Royal Brand Header */}
        <div className="bg-brand text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-amber-300/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
                {pick('नया ऐप अपडेट उपलब्ध है!', 'New App Update Available!')}
              </h3>
              <p className="text-[11px] text-amber-200/95 font-medium tabular-nums mt-0.5">
                {update.currentVersion} → {update.latestVersion}
              </p>
            </div>
          </div>
          {!update.forceUpdate && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={pick('बंद करें', 'Close')}
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-amber-100 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {update.message ||
              pick(
                'बेहतर सुविधाओं, नए बर्तन कैटलॉग और तेज़ अनुभव के लिए कृपया ऐप को नए वर्जन में अपडेट करें।',
                'Please update to the latest version for new features, faster performance, and improvements.'
              )}
          </p>

          <div className="space-y-2.5">
            <a
              href={update.storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-amber-200 text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <ArrowUpCircle className="w-4 h-4 text-amber-300" />
              <span>{pick('अभी अपडेट करें', 'Update Now')}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            {!update.forceUpdate && (
              <button
                type="button"
                onClick={onDismiss}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
              >
                {pick('बाद में याद दिलाएं', 'Remind Me Later')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
