'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Plus,
  ExternalLink,
  Bot,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { MenuItem, ShopSettings } from '@/lib/types';
import { useCartStore } from '@/lib/cart-store';
import { FoodImage } from './FoodImage';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedItems?: MenuItem[];
  quickReplies?: string[];
}

interface FloatingContactWidgetProps {
  settings: ShopSettings;
  hasCartItems: boolean;
  onSelectDish?: (item: MenuItem) => void;
}

const INITIAL_QUICK_REPLIES = [
  '👑 แนะนำเมนูขายดี',
  '🌶️ เมนูไม่เผ็ดสำหรับเด็ก',
  '🏷️ มีโค้ดส่วนลดไหม?',
  '📍 ร้านเปิดกี่โมง / อยู่ที่ไหน?',
  '🧋 แนะนำเครื่องดื่ม & ของหวาน',
];

function LineIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function FloatingContactWidget({
  settings,
  hasCartItems,
  onSelectDish,
}: FloatingContactWidgetProps) {
  const { addItem } = useCartStore();
  const [chatOpen, setChatOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `สวัสดีครับ! ผมคือ **AI ผู้ช่วยร้าน ${settings.shop_name}** (Powered by Gemini) ✨\nคุยตอบโต้ได้ทุกเรื่องเลยครับ ทั้งแนะนำเมนู จับคู่อาหาร โค้ดส่วนลด หรือคำถามทั่วไป พิมพ์มาได้เลยครับ!`,
      quickReplies: INITIAL_QUICK_REPLIES,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, chatOpen, sending]);

  const lineHref =
    settings.line_url?.trim() ||
    `https://line.me/R/ti/p/${encodeURIComponent(settings.line_id || '@mayuan')}`;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Chat failed');
      }
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: json.reply,
        suggestedItems: json.suggestedItems ?? [],
        quickReplies: json.quickReplies ?? [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'ขออภัยครับ ระบบขัดข้องชั่วคราว ลองส่งข้อความอีกครั้ง หรือกดทัก **LINE ร้าน** ด้านบนได้เลยครับ 🙏',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleQuickAddFromChat = (item: MenuItem) => {
    addItem(item, 1, '');
    toast.success(`เพิ่ม "${item.name}" ลงตะกร้าแล้ว`);
  };

  // Position lifts cleanly when floating Cart Pill is visible so nothing overlaps
  const bottomPosClass = hasCartItems
    ? 'bottom-36 sm:bottom-24'
    : 'bottom-20 sm:bottom-6';

  return (
    <>
      {/* FLOATING DUAL CONTACT DOCK (BOTTOM-RIGHT) */}
      {!chatOpen && (
        <div
          className={`fixed right-4 ${bottomPosClass} z-40 flex flex-col items-end gap-2.5 transition-all duration-300`}
        >
          {/* Channel 1: LINE Direct Contact */}
          <a
            href={lineHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ติดต่อทาง LINE"
            className="group flex items-center gap-2 pl-3.5 pr-3 h-12 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white shadow-xl transition-all hover:scale-105 active:scale-95"
            style={{ boxShadow: '0 8px 24px rgba(6, 199, 85, 0.35)' }}
          >
            <span className="hidden sm:inline font-display font-semibold text-xs tracking-wide">
              แชท LINE ร้าน
            </span>
            <LineIcon className="w-5 h-5 shrink-0" />
          </a>

          {/* Channel 2: AI Chatbot Concierge */}
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="เปิดแชทบอท AI ผู้ช่วยร้าน"
            className="group relative flex items-center gap-2 pl-3.5 pr-3 h-12 rounded-full shadow-2xl transition-all hover:scale-105 active:scale-95 border"
            style={{
              background: 'linear-gradient(135deg, var(--hero-from) 0%, var(--hero-via) 100%)',
              color: '#FFFFFF',
              borderColor: 'rgba(226, 189, 112, 0.55)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <span className="hidden sm:inline font-display font-semibold text-xs tracking-wide">
              AI ผู้ช่วยร้าน
            </span>
            <div className="relative flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-300" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B2E22]" />
            </div>
          </button>
        </div>
      )}

      {/* AI CHATBOT CONCIERGE PANEL */}
      {chatOpen && (
        <div
          className="fixed inset-0 sm:inset-auto sm:right-5 sm:bottom-5 z-50 flex items-end sm:items-end justify-end bg-black/50 sm:bg-transparent backdrop-blur-xs sm:backdrop-blur-none"
          onClick={() => setChatOpen(false)}
        >
          <div
            className="w-full sm:w-[400px] h-[85vh] sm:h-[600px] sm:max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden animate-slide-up"
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-lg)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Chat Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between gap-2 text-white shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--hero-from) 0%, var(--hero-via) 100%)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white/15 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
                    <span>AI ผู้ช่วยร้าน {settings.shop_name}</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <div className="text-[11px] text-white/75 truncate">
                    แนะนำเมนู · เช็กโปร · ตอบทันที 24 ชม.
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={lineHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="สลับไปแชท LINE กับแอดมินร้าน"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-display font-semibold bg-[#06C755] hover:bg-[#05b34c] text-white transition"
                >
                  <LineIcon className="w-3.5 h-3.5" />
                  <span>LINE</span>
                </a>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label="ปิดแชท"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                        isUser ? 'rounded-br-md' : 'rounded-bl-md'
                      }`}
                      style={
                        isUser
                          ? { background: 'var(--primary)', color: 'var(--primary-fg)' }
                          : {
                              background: 'var(--bg-card)',
                              color: 'var(--text)',
                              border: '1px solid var(--border)',
                            }
                      }
                    >
                      {renderFormattedText(msg.content)}
                    </div>

                    {/* Inline Recommended Dish Cards */}
                    {msg.suggestedItems && msg.suggestedItems.length > 0 && (
                      <div className="w-full space-y-2">
                        {msg.suggestedItems.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl p-2.5 flex items-center gap-2.5 border transition"
                            style={{
                              background: 'var(--bg-card)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (onSelectDish) {
                                  setChatOpen(false);
                                  onSelectDish(item);
                                }
                              }}
                              className="w-12 h-12 rounded-xl overflow-hidden shrink-0"
                            >
                              <FoodImage
                                src={item.image_url}
                                alt={item.name}
                                className="w-full h-full"
                              />
                            </button>
                            <div className="flex-1 min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (onSelectDish) {
                                    setChatOpen(false);
                                    onSelectDish(item);
                                  }
                                }}
                                className="text-left font-display font-semibold text-xs leading-snug line-clamp-1 hover:underline"
                              >
                                {item.name}
                              </button>
                              <div
                                className="font-display font-bold text-xs mt-0.5"
                                style={{ color: 'var(--primary)' }}
                              >
                                ฿{item.special_price ?? item.price}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQuickAddFromChat(item)}
                              className="shrink-0 btn-luxe btn-luxe-primary px-2.5 py-1.5 text-[11px]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>ใส่ตะกร้า</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Reply Chips */}
                    {msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr}
                            type="button"
                            onClick={() => sendMessage(qr)}
                            className="px-3 py-1.5 rounded-full text-[11px] font-display font-medium border transition hover:scale-[1.02]"
                            style={{
                              background: 'var(--bg-card)',
                              borderColor: 'var(--border-strong)',
                              color: 'var(--text)',
                            }}
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
                  <span>AI กำลังคิดคำตอบ...</span>
                </div>
              )}
            </div>

            {/* Secondary LINE Banner inside Chat */}
            <div
              className="px-4 py-2 border-t flex items-center justify-between gap-2 text-[11px]"
              style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
            >
              <span className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <MessageCircle className="w-3.5 h-3.5 text-[#06C755]" />
                ต้องการคุยกับพนักงานโดยตรง?
              </span>
              <a
                href={lineHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-display font-semibold text-[#06C755] hover:underline shrink-0"
              >
                <span>ทัก LINE {settings.line_id || '@mayuan'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-3 border-t flex items-center gap-2 pb-safe shrink-0"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="พิมพ์ถาม AI เช่น เมนูขายดี, ไม่เผ็ด, โค้ดส่วนลด..."
                className="flex-1 px-3.5 py-2.5 rounded-full text-xs sm:text-sm border outline-none"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="ส่งข้อความ"
                className="w-10 h-10 rounded-full flex items-center justify-center btn-luxe-primary shrink-0 disabled:opacity-45"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
