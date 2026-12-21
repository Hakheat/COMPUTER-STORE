import React from 'react';
import { ChevronUp } from 'lucide-react';

export function FloatingSocialBar() {
  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="fixed right-4 bottom-5 z-40 flex flex-col gap-2.5">
      {/* Facebook */}
      <a
        href="https://facebook.com"
        target="_blank"
        rel="noopener noreferrer"
        title="Facebook"
        aria-label="Facebook"
        className="h-11 w-11 rounded-full bg-[#1877F2] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4z" />
        </svg>
      </a>

      {/* Telegram */}
      <a
        href="https://t.me/computer01_bot"
        target="_blank"
        rel="noopener noreferrer"
        title="Telegram Shop Bot"
        aria-label="Telegram"
        className="h-11 w-11 rounded-full bg-[#26A5E4] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current -ml-0.5">
          <path d="M21.9 4.6a1 1 0 0 0-1.1-.2L2.9 11.3a1 1 0 0 0 .1 1.9l4.5 1.4 1.7 5.3a.8.8 0 0 0 1.3.3l2.6-2.5 4.4 3.2a1 1 0 0 0 1.6-.6l3-14.6a1 1 0 0 0-.2-1.1zm-4.4 3.3-7.6 6.8-.3 3.2-1.1-3.4 9-6.6z" />
        </svg>
      </a>

      {/* WhatsApp */}
      <a
        href="https://wa.me/85523888999"
        target="_blank"
        rel="noopener noreferrer"
        title="WhatsApp"
        aria-label="WhatsApp"
        className="h-11 w-11 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1a16 16 0 0 1-1.6-.6c-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6-.1.2-.2.3-.3.4l-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.1.5.1.6-.1l.9-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.4.1.2.1.9-.1 1.5z" />
        </svg>
      </a>

      {/* WeChat */}
      <a
        href="https://weixin.qq.com"
        target="_blank"
        rel="noopener noreferrer"
        title="WeChat"
        aria-label="WeChat"
        className="h-11 w-11 rounded-full bg-[#2DC100] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <path d="M9.5 4C5.4 4 2 6.8 2 10.2c0 1.9 1 3.6 2.7 4.8L4 17.5l2.8-1.4c.8.2 1.7.4 2.7.4h.5a5.2 5.2 0 0 1-.2-1.5c0-3.2 3-5.8 6.7-5.8h.4C16.1 6.2 13.1 4 9.5 4zm-2.3 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4.6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM22 15c0-2.8-2.6-5-5.8-5s-5.8 2.2-5.8 5 2.6 5 5.8 5c.7 0 1.4-.1 2-.3l2.2 1.1-.6-2A4.8 4.8 0 0 0 22 15zm-7.5-.7a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6zm3.5 0a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6z" />
        </svg>
      </a>

      {/* Scroll to Top */}
      <button
        type="button"
        onClick={scrollToTop}
        title="Back to top"
        aria-label="Scroll to top"
        className="h-11 w-11 rounded-full bg-slate-900 dark:bg-slate-800 border border-slate-700/60 text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95"
      >
        <ChevronUp className="h-5 w-5" />
      </button>
    </div>
  );
}
