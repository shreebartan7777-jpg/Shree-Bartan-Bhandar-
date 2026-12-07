import React, {useState} from 'react';
import {Check, Copy, Download, MoreVertical, Share, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {usePWAInstall} from '../hooks/usePWA';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const {pick} = useLanguage();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-white hover:bg-amber-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>
          {compact
            ? pick('ऐप इंस्टॉल', 'Install App')
            : pick('होम स्क्रीन पर जोड़ें', 'Add to Home Screen')}
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-white hover:bg-amber-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>
          {compact
            ? pick('ऐप जोड़ें', 'Install App')
            : pick('होम स्क्रीन पर जोड़ें', 'Add to Home Screen')}
        </span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 text-slate-900">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                {isIOS
                  ? pick('iPhone / iPad में ऐप जोड़ें', 'Install on iPhone / iPad')
                  : pick(
                      'मोबाइल होम स्क्रीन पर ऐप जोड़ें',
                      'Add App to Home Screen'
                    )}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={pick('बंद करें', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isInIframe && (
              <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
                {pick(
                  'यह ऐप अभी Preview फ़्रेम के अंदर खुला है। Chrome केवल सीधे खुले टैब में ही "Add to Home Screen" दिखाता है। नीचे से ऐप का सीधा लिंक कॉपी करके Chrome के नए टैब में खोलें।',
                  'This app is currently inside a Preview frame. Chrome only shows "Add to Home Screen" in a direct browser tab. Copy the link below and open it in a new Chrome tab.'
                )}
              </div>
            )}

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">1.</span>
                  <span>
                    {pick('Safari ब्राउज़र के नीचे ', 'Tap the ')}
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      Share <Share className="w-3.5 h-3.5" />
                    </strong>{' '}
                    {pick('बटन दबाएं।', 'button in Safari toolbar.')}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">2.</span>
                  <span>
                    {pick('नीचे स्क्रॉल करें और ', 'Scroll down and tap ')}
                    <strong className="text-slate-900">
                      Add to Home Screen
                    </strong>
                    {pick(' चुनें।', '.')}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">3.</span>
                  <span>
                    {pick(
                      'ऊपर दाईं ओर "Add" पर टैप करें।',
                      'Tap "Add" in the top-right corner.'
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">1.</span>
                  <span>
                    {pick(
                      'ऐप को सीधे Google Chrome के अलग टैब में खोलें।',
                      'Open the app directly in a standalone Google Chrome tab.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">2.</span>
                  <span>
                    {pick('Chrome में ऊपर दाईं ओर ', 'Tap the ')}
                    <strong className="inline-flex items-center gap-0.5 text-slate-900">
                      {pick('3 डॉट्स', '3 dots')}{' '}
                      <MoreVertical className="w-3.5 h-3.5" />
                    </strong>{' '}
                    {pick('मेनू दबाएं।', 'menu in Chrome.')}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-amber-700">3.</span>
                  <span>
                    <strong className="text-slate-900">
                      Install app / Add to Home screen
                    </strong>{' '}
                    {pick('पर टैप करें।', 'to install.')}
                  </span>
                </li>
              </ol>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>
                      {pick(
                        'लिंक कॉपी हो गया! अब नए Chrome टैब में पेस्ट करें',
                        'Link copied! Paste it in a new Chrome tab'
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber-600" />
                    <span>
                      {pick('ऐप का सीधा लिंक कॉपी करें', 'Copy Direct App Link')}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full min-h-[44px] rounded-xl bg-brand text-sm font-semibold text-white hover:bg-brand-hover transition-colors cursor-pointer"
              >
                {pick('बंद करें', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
