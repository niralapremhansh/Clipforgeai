"use client";

import React, { useState, useEffect } from "react";
import { Mic, X, CircleDot } from "lucide-react";

interface VoiceSearchProps {
  onClose: () => void;
  onResult: (text: string) => void;
}

export default function VoiceSearch({ onClose, onResult }: VoiceSearchProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    // Check Web Speech API availability
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setErrorMsg("Voice search is not supported in this browser. Try Chrome/Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setTranscript("Listening...");
    };

    recognition.onerror = (event: any) => {
      console.error("Speech error:", event.error);
      if (event.error === "not-allowed") {
        setErrorMsg("Microphone permission denied.");
      } else {
        setErrorMsg("Failed to capture speech. Please try again.");
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onresult = (event: any) => {
      const speechToText = event.results[0][0].transcript;
      setTranscript(speechToText);
      // Wait briefly to show the transcript to the user before submitting
      setTimeout(() => {
        onResult(speechToText);
      }, 1000);
    };

    recognition.start();

    return () => {
      recognition.abort();
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-80 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
        >
          <X size={18} />
        </button>

        <h3 className="font-outfit text-lg font-bold text-zinc-900 dark:text-zinc-200">
          Voice AI Search
        </h3>
        
        <div className="my-8 flex justify-center">
          {isListening ? (
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-purple-500/10 text-purple-500 pulse-glow">
              <CircleDot size={40} className="animate-spin" />
            </div>
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400">
              <Mic size={32} />
            </div>
          )}
        </div>

        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {transcript || "Preparing microphone..."}
        </p>

        {errorMsg && (
          <p className="mt-2 text-xs font-semibold text-red-500">
            {errorMsg}
          </p>
        )}

        <div className="mt-6 flex justify-center space-x-2">
          {errorMsg && (
            <button
              onClick={onClose}
              className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-4 py-2 text-xs font-semibold hover:bg-zinc-200"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
