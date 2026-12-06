import { useEffect, useState } from "react";

// Saving needs the server, so say plainly when there is no connection instead
// of letting buttons appear to do nothing.
export function OfflineNotice() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  if (online) return null;
  return (
    <div role="status" className="border-b border-line bg-notice px-4 py-2 text-center text-sm text-notice-ink">
      You&rsquo;re offline. You can look around, but changes can&rsquo;t be saved until you reconnect.
    </div>
  );
}
