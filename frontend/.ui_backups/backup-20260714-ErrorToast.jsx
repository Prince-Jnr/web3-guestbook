import React from "react";

export default function ErrorToast({ message, onClose }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed right-4 top-4 z-50 max-w-sm w-full"
    >
      <div className="rounded-lg shadow-lg overflow-hidden">
        <div className="p-3 bg-red-600 text-white flex items-start gap-3">
          <div className="flex-1 text-sm">{message}</div>
          <button
            onClick={onClose}
            aria-label="Dismiss error"
            className="ml-2 text-white/90 hover:text-white focus:outline-none"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
