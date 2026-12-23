import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ChatActionSuggestion,
  ChatMessage,
  DirectoryEntry,
  Donation,
  RoutePath,
  UserProfile,
} from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { useSpeech } from '../hooks/useSpeech';
import { generateCopilotReply, getRoleSuggestions } from '../services/aiCopilot';

interface AaharaCopilotProps {
  user: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  unreadNotifications: number;
  onNavigate: (route: RoutePath) => void;
  onOpenCreate: () => void;
  onToggleOnline: () => void;
  onExportCsv: () => void;
  onToggleTheme: () => void;
}

export const AaharaCopilot: React.FC<AaharaCopilotProps> = ({
  user,
  donations,
  directory,
  unreadNotifications,
  onNavigate,
  onOpenCreate,
  onToggleOnline,
  onExportCsv,
  onToggleTheme,
}) => {
  const { language, t } = useLanguage();
  const { listening, speaking, recognitionSupported, synthesisSupported, startListening, stopListening, speak, stopSpeaking } = useSpeech(language);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hi ${user.displayName}! I am Aahara AI, your ${user.role} mission copilot. Ask me anything about rescues, food safety, QR steps, or live radar.`,
      timestamp: Date.now(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const suggestions = getRoleSuggestions(user.role);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    };
    const reply = generateCopilotReply(trimmed, {
      user,
      donations,
      directory,
      language,
      unreadNotifications,
    });
    const aiMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      content: reply.text,
      timestamp: Date.now() + 1,
      actions: reply.actions,
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
    if (voiceOutput && synthesisSupported) {
      speak(reply.text);
    }
  };

  const executeAction = (action: ChatActionSuggestion) => {
    switch (action.actionType) {
      case 'NAVIGATE':
        if (action.target) onNavigate(action.target);
        setOpen(false);
        break;
      case 'OPEN_CREATE':
        onNavigate('dashboard');
        onOpenCreate();
        setOpen(false);
        break;
      case 'TOGGLE_ONLINE':
        onToggleOnline();
        break;
      case 'EXPORT_CSV':
        onExportCsv();
        break;
      case 'TOGGLE_THEME':
        onToggleTheme();
        break;
    }
  };

  return (
    <>
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen(true)}
        className="fixed bottom-20 md:bottom-6 right-5 z-50 h-13 px-4 rounded-2xl bg-gradient-to-br from-[#072916] to-[#114B29] text-white border border-[#34D399]/40 shadow-[0_10px_30px_rgba(7,41,22,0.35)] flex items-center gap-2 font-display font-bold text-sm"
        aria-label="Open Aahara AI Copilot"
      >
        <Sparkles className="w-4.5 h-4.5 text-[#34D399]" />
        <span className="hidden sm:inline">{t('aiCopilot')}</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[75] flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#072916]/45 backdrop-blur-xs"
              onClick={() => {
                stopSpeaking();
                stopListening();
                setOpen(false);
              }}
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative w-full max-w-md h-full bg-white dark:bg-[#0F1D15] border-l border-[#DCE8E0] dark:border-[#284634] flex flex-col shadow-2xl"
              aria-label="Aahara AI Copilot Drawer"
            >
              <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#072916] to-[#114B29] text-white">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#10B981]/20 border border-[#34D399]/35 flex items-center justify-center">
                    <Bot className="w-5 h-5 text-[#34D399]" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-sm flex items-center gap-1.5">
                      {t('aiCopilot')}
                      <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                    </div>
                    <div className="text-[11px] text-[#D6F7E8]/75">
                      {user.role} mode · {language.toUpperCase()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {synthesisSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        if (speaking) stopSpeaking();
                        setVoiceOutput((v) => !v);
                      }}
                      className={`p-2 rounded-lg transition-colors ${
                        voiceOutput ? 'bg-[#10B981]/30 text-[#34D399]' : 'hover:bg-white/10 text-white/75'
                      }`}
                      aria-label="Toggle voice output"
                    >
                      {voiceOutput ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      stopListening();
                      setOpen(false);
                    }}
                    className="p-2 rounded-lg hover:bg-white/10 text-white/80"
                    aria-label="Close AI Copilot"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F8F5] dark:bg-[#07100B]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-[#114B29] text-white rounded-br-sm'
                          : 'bg-white dark:bg-[#0F1D15] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-[#ECFDF5] rounded-bl-sm'
                      }`}
                    >
                      {msg.content}
                    </div>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => executeAction(act)}
                            className="px-3 py-1.5 rounded-xl bg-[#D6F7E8] text-[#072916] border border-[#10B981]/35 hover:bg-[#10B981] hover:text-white text-xs font-semibold transition-colors dark:bg-[#10B981]/15 dark:text-[#34D399] dark:hover:bg-[#10B981] dark:hover:text-[#072916]"
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-3 border-t border-[#DCE8E0] dark:border-[#284634] bg-white dark:bg-[#0F1D15] space-y-2.5">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => sendMessage(s)}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#34D399] hover:border-[#10B981] transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage(input);
                  }}
                  className="flex items-center gap-2"
                >
                  {recognitionSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        listening
                          ? stopListening()
                          : startListening((text) => sendMessage(text))
                      }
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors ${
                        listening
                          ? 'bg-[#EA580C] text-white border-[#EA580C] animate-pulse'
                          : 'bg-[#F4F8F5] dark:bg-[#07100B] border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#34D399]'
                      }`}
                      aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={t('askAnything')}
                    className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="w-10 h-10 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] flex items-center justify-center shrink-0 hover:opacity-90 disabled:opacity-45"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
