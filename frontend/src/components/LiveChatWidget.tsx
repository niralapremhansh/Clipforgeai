'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Bot,
  User,
  CheckCircle2,
  RefreshCw,
  Trash2,
  ArrowRight,
  HelpCircle,
  Zap
} from 'lucide-react';
import api from '../lib/api';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  suggestions?: string[];
}

export default function LiveChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'ai',
      text: "👋 Welcome to ClipForge AI Studio! I'm your AI Creator Coach. Ask me anything about viral hooks, Hormozi/MrBeast subtitles, 2-speaker podcast split screen, or YouTube scheduling!",
      time: 'Just now',
      suggestions: [
        "How to boost Viral Score to 95+?",
        "What is the Hormozi subtitle preset?",
        "How to use 2-speaker podcast split screen?",
        "Why is my download missing sound?"
      ]
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [starters, setStarters] = useState<string[]>([
    "How to boost Viral Score to 95+?",
    "How to use 2-speaker podcast split screen?",
    "How to convert Devanagari to Roman Hinglish?",
    "What is the Hormozi subtitle preset?",
    "Why is my download missing sound?",
    "How to use CapCut-style video editor?"
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load backend history and starter questions
  useEffect(() => {
    api.get('/chat/history')
      .then((res) => {
        if (res.data?.starters && res.data.starters.length > 0) {
          setStarters(res.data.starters);
        }
        if (res.data?.history && res.data.history.length > 0) {
          const loaded: ChatMessage[] = [];
          res.data.history.forEach((h: any) => {
            loaded.push({
              id: `u-${h.id}`,
              sender: 'user',
              text: h.user_message,
              time: h.created_at ? new Date(h.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Earlier'
            });
            loaded.push({
              id: `ai-${h.id}`,
              sender: 'ai',
              text: h.reply,
              time: h.created_at ? new Date(h.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Earlier'
            });
          });
          if (loaded.length > 0) {
            setMessages((prev) => [...prev.slice(0, 1), ...loaded]);
          }
        }
      })
      .catch(() => {
        // Chat continues smoothly even if history is not available
      });
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputValue('');
    setIsLoading(true);

    try {
      const resp = await api.post('/chat/message', { message: text });
      const replyText = resp.data?.reply || resp.data?.text || "No response received from AI Assistant.";
      const aiMsg: ChatMessage = {
        id: resp.data?.id || `ai-${Date.now()}`,
        sender: 'ai',
        text: replyText,
        suggestions: resp.data?.suggestions || [],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      const fallbackMsg: ChatMessage = {
        id: `fb-${Date.now()}`,
        sender: 'ai',
        text: "Tip: For maximum short-form retention, use a curiosity hook in the first 3 seconds, select the 'Hormozi' kinetic subtitle preset with Auto-Emojis, and ensure your video is in 9:16 vertical aspect ratio!",
        time: 'Just now',
        suggestions: [
          "How to boost Viral Score to 95+?",
          "What is the Hormozi subtitle preset?"
        ]
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: `init-${Date.now()}`,
        sender: 'ai',
        text: "Chat cleared! How can I help you create viral short-form videos today?",
        time: 'Just now',
        suggestions: starters.slice(0, 4)
      }
    ]);
  };

  // Helper to format bot text (bold markdown and bullet points)
  const renderFormattedText = (content?: string) => {
    const safeContent = typeof content === 'string' ? content : '';
    return safeContent.split('\n').map((line, lineIdx) => {
      // Split on bold markdown **bold**
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <span key={lineIdx} className="block min-h-[1.15rem]">
          {parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={pIdx} className="font-semibold text-white">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            return <span key={pIdx}>{part}</span>;
          })}
        </span>
      );
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          suppressHydrationWarning
          onClick={() => setIsOpen(true)}
          className="relative group p-3.5 rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-2xl shadow-indigo-500/40 hover:scale-105 active:scale-95 transition-all flex items-center justify-center border border-white/20"
          title="Open AI Creator Coach"
        >
          <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-slate-950 animate-pulse" />
          <Bot className="w-6 h-6 group-hover:rotate-6 transition-transform" />
          <span className="sr-only">Open Creator Chat</span>
        </button>
      )}

      {/* Floating Glassmorphic Chat Window */}
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] sm:w-[420px] h-[550px] rounded-3xl bg-slate-950/95 border border-slate-800 shadow-2xl flex flex-col overflow-hidden backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-5 duration-200">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-pink-500 flex items-center justify-center text-white shadow-md">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <span>ClipForge AI Coach</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </h3>
                <p className="text-[11px] text-slate-400">Viral Hooks & Video Repurposing Support</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleClearChat}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Clear Chat"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Close Chat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Prompts Starters */}
          <div className="px-4 py-2 border-b border-slate-800/60 bg-slate-900/30 flex gap-1.5 overflow-x-auto text-[11px] no-scrollbar">
            {starters.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(s)}
                className="whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-slate-300 hover:text-white hover:border-indigo-500 transition shrink-0"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs leading-relaxed">
            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                <div
                  className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.sender === 'ai' && (
                    <div className="w-6 h-6 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 ${
                      m.sender === 'user'
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-br-none shadow-md shadow-indigo-600/10'
                        : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none shadow-sm'
                    }`}
                  >
                    <div>{renderFormattedText(m.text)}</div>
                    <span className="block text-[9px] text-slate-400/80 mt-1.5 text-right">{m.time}</span>
                  </div>
                </div>

                {/* Follow-up question chips */}
                {m.sender === 'ai' && m.suggestions && m.suggestions.length > 0 && (
                  <div className="pl-8 flex flex-wrap gap-1.5 pt-1">
                    {m.suggestions.map((sug, sIdx) => (
                      <button
                        key={sIdx}
                        onClick={() => handleSendMessage(sug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 hover:bg-indigo-500/20 hover:border-indigo-500/40 text-[11px] transition text-left"
                      >
                        <Zap className="w-3 h-3 text-indigo-400 shrink-0" />
                        <span>{sug}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-2 items-center text-slate-400 text-xs pl-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                <span>AI Coach is thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t border-slate-800/80 bg-slate-900/60 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about virality, subtitles, split screen, download..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="p-2.5 rounded-xl bg-indigo-600 text-white disabled:opacity-40 hover:bg-indigo-500 transition shadow-md shadow-indigo-600/20"
              title="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
