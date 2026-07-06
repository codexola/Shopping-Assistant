"use client";

import { useState, useRef, useEffect } from "react";
import { ja } from "@/lib/i18n/ja";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }
  }, [input]);

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setInput("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="glass-panel border-t border-navy/8 px-3 py-3 sm:px-5 sm:py-4">
      <div className="mb-3 flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {ja.suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSend(s)}
            disabled={disabled}
            className="chip"
          >
            {s}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex items-end gap-2 sm:gap-3">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={ja.inputPlaceholder}
          disabled={disabled}
          rows={1}
          className="min-h-[44px] flex-1 resize-none rounded-2xl border border-navy/10 bg-white px-4 py-3 text-sm text-navy shadow-sm placeholder:text-navy/35 focus:border-navy-light focus:outline-none focus:ring-2 focus:ring-navy-light/15 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !input.trim()}
          className="btn-primary !min-w-[72px] shrink-0"
        >
          {ja.send}
        </button>
      </form>
    </div>
  );
}
