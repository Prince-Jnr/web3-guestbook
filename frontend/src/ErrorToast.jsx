import React, { useEffect } from "react";

export default function ErrorToast({ message, onClose, duration = 5000 }) {
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => onClose && onClose(), duration);
    return () => clearTimeout(id);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div role="alert" aria-live="assertive" className="fixed right-4 top-4 z-50 max-w-sm w-full">
      <div className="toast">
        <div className="p-3 flex items-start gap-3">
          <div className="flex-1 text-sm">{message}</div>
          <button onClick={onClose} aria-label="Dismiss error" className="ml-2 text-white/90 hover:text-white focus:outline-none">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
