export const adminSession = {
  session: {
    id: "session-admin-1",
    userId: "user-admin-1",
    token: "test-session-token",
    expiresAt: new Date("2026-08-11T00:00:00.000Z"),
    createdAt: new Date("2026-08-10T00:00:00.000Z"),
    updatedAt: new Date("2026-08-10T00:00:00.000Z"),
    ipAddress: null,
    userAgent: null,
  },
  user: {
    id: "user-admin-1",
    name: "Admin",
    email: "admin@example.test",
    emailVerified: true,
    image: null,
    createdAt: new Date("2026-08-10T00:00:00.000Z"),
    updatedAt: new Date("2026-08-10T00:00:00.000Z"),
    role: "admin",
    banned: false,
    banReason: null,
    banExpires: null,
  },
};

export const userSession = {
  ...adminSession,
  user: {
    ...adminSession.user,
    id: "user-standard-1",
    email: "user@example.test",
    role: "user",
  },
};
