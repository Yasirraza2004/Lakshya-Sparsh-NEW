import { useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api";
const IDLE_MS = 15 * 60 * 1000;
const PING_EVERY_MS = 4 * 60 * 1000;
const CHECK_EVERY_MS = 5000;
const LAST_ACTIVITY_KEY = "lakshya:session:lastActivity";
const LAST_PING_KEY = "lakshya:session:lastPing";
const SESSION_EXPIRED_KEY = "lakshya:session:expiredAt";

// Called only after the server confirms a successful login/signup.
export function markPortalLogin() {
  const now = String(Date.now());
  localStorage.setItem(LAST_ACTIVITY_KEY, now);
  localStorage.setItem(LAST_PING_KEY, now);
}

export default function SessionIdleGuard({ children }) {
  const navigate = useNavigate();
  const expiring = useRef(false);
  const lastLocalActivity = useRef(Date.now());
  const lastPing = useRef(Date.now());

  useEffect(() => {
    const getTimestamp = (key, fallback) => {
      const stored = Number(localStorage.getItem(key));
      return Number.isFinite(stored) && stored > 0 ? stored : fallback;
    };

    const initialTime = Date.now();
    if (!localStorage.getItem(LAST_ACTIVITY_KEY)) {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(initialTime));
    }
    lastLocalActivity.current = getTimestamp(LAST_ACTIVITY_KEY, initialTime);
    lastPing.current = getTimestamp(LAST_PING_KEY, initialTime);

    const expire = async () => {
      if (expiring.current) return;
      expiring.current = true;
      // Mark all open tabs expired, without storing any credentials in localStorage.
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      localStorage.removeItem(LAST_PING_KEY);
      localStorage.setItem(SESSION_EXPIRED_KEY, String(Date.now()));
      try {
        await axios.post(`${API_BASE}/auth/logout`, {}, { withCredentials: true });
      } catch {
        // Cookie may have already expired; returning to login is still required.
      } finally {
        navigate("/login", { replace: true, state: { sessionExpired: true } });
      }
    };

    const check = () => {
      if (expiring.current) return;
      const lastActivity = getTimestamp(LAST_ACTIVITY_KEY, lastLocalActivity.current);
      if (Date.now() - lastActivity >= IDLE_MS) void expire();
    };

    const recordActivity = () => {
      if (expiring.current) return;
      const now = Date.now();
      const lastActivity = getTimestamp(LAST_ACTIVITY_KEY, lastLocalActivity.current);
      // An interaction after the deadline must NOT revive an expired session.
      if (now - lastActivity >= IDLE_MS) {
        void expire();
        return;
      }

      // Throttle high-frequency scroll/key events to avoid excessive storage writes.
      if (now - lastLocalActivity.current < 2000) return;
      lastLocalActivity.current = now;
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));

      const previousPing = getTimestamp(LAST_PING_KEY, lastPing.current);
      if (now - previousPing < PING_EVERY_MS) return;

      lastPing.current = now;
      localStorage.setItem(LAST_PING_KEY, String(now));
      // Only genuine user interactions trigger this request, never background polling.
      void axios.post(`${API_BASE}/auth/activity`, {}, { withCredentials: true })
        .catch((error) => {
          if (error.response?.status === 401) void expire();
        });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") check();
    };
    const onStorage = (event) => {
      if (event.key === SESSION_EXPIRED_KEY && event.newValue) {
        void expire(); // Immediately close other tabs for the same login.
      } else if (event.key === LAST_ACTIVITY_KEY || event.key === LAST_PING_KEY) {
        check();
      }
    };

    const events = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"];
    events.forEach((event) => window.addEventListener(event, recordActivity, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onStorage);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    check();

    return () => {
      window.clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, recordActivity, { capture: true }));
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [navigate]);

  return children;
}
