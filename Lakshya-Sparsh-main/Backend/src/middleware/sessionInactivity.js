// Sessions expire after 15 minutes without deliberate client interaction.
// Other API requests (for example, background refreshes) must not extend this timer.
export const SESSION_IDLE_MS = 15 * 60 * 1000;

export const enforceSessionInactivity = (req, res, next) => {
  if (!req.session || !req.isAuthenticated?.()) return next();

  const now = Date.now();
  const lastActivityAt = Number(req.session.lastUserActivityAt);

  if (
    Number.isFinite(lastActivityAt) &&
    lastActivityAt > 0 &&
    now - lastActivityAt >= SESSION_IDLE_MS
  ) {
    return req.session.destroy((error) => {
      if (error) return next(error);

      res.clearCookie("connect.sid", {
        path: "/",
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        httpOnly: true,
      });
      return res.status(401).json({
        code: "SESSION_EXPIRED",
        message: "Your session expired after 15 minutes of inactivity. Please log in again.",
      });
    });
  }

  // Existing sessions created before this feature are initialized on first use.
  if (!Number.isFinite(lastActivityAt) || lastActivityAt <= 0) {
    req.session.lastUserActivityAt = now;
  }

  // Old 14-day sessions also receive the new 15-minute cookie lifetime.
  req.session.cookie.maxAge = SESSION_IDLE_MS;
  return next();
};
