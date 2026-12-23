import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  GraduationCap,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I’m Edu Bot. Ask me anything about B.Tech branches, ₹2,40,000 annual tuition, seat intake, accepted exams, or how to apply on OnboardEdu.',
};

const QUICK_PROMPTS = [
  'Tuition & seat intake?',
  'Which exams are accepted?',
  'How do I check eligibility?',
];

export function EduChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, open]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setError('');
    setInput('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await fetch('/api/public/edu-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Edu Bot could not respond right now.');
        return;
      }
      if (!data.reply || typeof data.reply !== 'string') {
        setError('Edu Bot returned an empty reply. Please try again.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply.trim(),
        },
      ]);
    } catch {
      setError('Unable to connect to Edu Bot. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_MESSAGE]);
    setError('');
    setInput('');
    inputRef.current?.focus();
  };

  const showQuickPrompts = messages.length === 1 && !sending;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Edu Bot Admissions Chat"
          className="w-[340px] max-w-[calc(100vw-2rem)] h-[440px] max-h-[calc(100vh-6.5rem)] bg-[#F8FCFF] border border-[#BDD4E7] rounded-sm shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0EA5E9] via-[#27B2F0] to-[#0284C7] text-white px-4 py-3 flex items-center justify-between border-b border-[#BAE6FD]/50 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/20 border border-white/40 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="font-display text-lg font-medium leading-none">Edu Bot</p>
                <p className="text-[11px] text-[#E0F2FE] mt-0.5">OnboardEdu Admissions Guide</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 text-[#E0F2FE] hover:text-white hover:bg-white/15 rounded-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chat"
                aria-label="Close Edu Bot chat"
                className="p-1.5 text-[#E0F2FE] hover:text-white hover:bg-white/15 rounded-sm transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2 text-xs leading-relaxed rounded-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#0284C7] text-[#F8FCFF]'
                      : 'bg-white border border-[#CFE0EE] text-[#0F172A]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {showQuickPrompts && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-[#0369A1] bg-white hover:bg-[#E0F2FE] border border-[#CFE0EE] hover:border-[#0369A1] rounded-sm transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#CFE0EE] text-[#475569] px-3 py-2 text-xs rounded-sm inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0369A1]" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-[11px] text-[#8B1A16] bg-[#FDF2F2] border border-[#E8C5C3] px-2.5 py-1.5 rounded-sm"
              >
                {error}
              </p>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-[#DCE9F5] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about admissions, fees..."
              maxLength={600}
              disabled={sending}
              className="flex-1 px-3 py-2 text-xs bg-[#F8FCFF] text-[#0F172A] placeholder:text-[#7B8FA3] border border-[#CFE0EE] focus:border-[#0369A1] focus:outline-none rounded-sm disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="p-2 bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] text-white rounded-sm transition-colors disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Compact Floating Launcher */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Close Edu Bot' : 'Open Edu Bot'}
        className="group h-12 px-4 rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] text-white border border-[#BAE6FD] shadow-lg inline-flex items-center gap-2 transition-colors cursor-pointer"
      >
        {open ? (
          <X className="w-4 h-4 text-white" />
        ) : (
          <MessageCircle className="w-4 h-4 text-white" />
        )}
        <span className="text-xs font-semibold tracking-wide">Edu Bot</span>
      </button>
    </div>
  );
}
