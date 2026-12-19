import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  AUDIENCE_IDS,
  CATEGORY_IDS,
  PRIORITY_IDS,
} from "../shared/constants.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSessionToken,
  parseCookies,
  readSessionToken,
  setSessionCookie,
  verifyPassword,
  hashPassword,
} from "./auth.js";
import {
  DEMO_MODE,
  db,
  findUserByEmail,
  findUserById,
  publicUser,
  saveDatabase,
} from "./store.js";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST_DIR = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.use(express.json({ limit: "100kb" }));

app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

app.use((req, _res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (token) {
    const session = readSessionToken(token);
    if (session) {
      const user = findUserById(session.uid);
      if (user && user.status === "active") {
        req.user = user;
      }
    }
  }
  next();
});

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Please sign in to continue." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: "You do not have permission to perform this action.",
      });
    }
    next();
  };
}

/* ------------------------------------------------------------------ */
/* Live connections (Server-Sent Events)                               */
/* ------------------------------------------------------------------ */

const liveClients = new Set();

function writeEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // The connection has gone away; the close handler cleans it up.
  }
}

function broadcast(event, data) {
  for (const client of liveClients) {
    writeEvent(client.res, event, data);
  }
}

function notifyAdmins(event = "refresh", data = {}) {
  for (const client of liveClients) {
    if (client.user.role === "admin") {
      writeEvent(client.res, event, data);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Notification helpers                                                */
/* ------------------------------------------------------------------ */

function canViewNotification(user, notification) {
  if (!user) return false;
  if (user.role !== "student") return true;
  return (
    notification.audience === "students" ||
    notification.audience === "everyone" ||
    notification.authorId === user.id ||
    (notification.audience === "specific" &&
      Array.isArray(notification.selectedStudents) &&
      notification.selectedStudents.includes(user.id))
  );
}

function serializeNotification(notification, viewer) {
  const author = findUserById(notification.authorId);
  const readBy = Array.isArray(notification.readBy)
    ? notification.readBy
    : [];
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    category: notification.category,
    priority: notification.priority,
    audience: notification.audience,
    pinned: Boolean(notification.pinned),
    pinnedAt: notification.pinnedAt || null,
    createdAt: notification.createdAt,
    author: author
      ? {
          id: author.id,
          name: author.name,
          role: author.role,
          department: author.department,
        }
      : {
          id: "unknown",
          name: "Former staff member",
          role: "faculty",
          department: "",
        },
    read: readBy.includes(viewer.id),
    readCount: readBy.length,
    canDelete:
      viewer.role === "admin" || notification.authorId === viewer.id,
  };
}

function audienceMatches(user, audience) {
  if (audience === "everyone") return true;
  if (audience === "students") return user.role === "student";
  if (audience === "faculty") {
    return user.role === "faculty" || user.role === "admin";
  }
  return false;
}

function countRecipients(audience) {
  return db.users.filter(
    (user) => user.status === "active" && audienceMatches(user, audience),
  ).length;
}

/* ------------------------------------------------------------------ */
/* Auth routes                                                         */
/* ------------------------------------------------------------------ */

const loginAttempts = new Map();

function throttleLogin(req, res, next) {
  const key = req.ip || "unknown";
  const current = loginAttempts.get(key);
  const now = Date.now();
  if (!current || now - current.since > 10 * 60 * 1000) {
    loginAttempts.set(key, { since: now, count: 0 });
    return next();
  }
  if (current.count >= 25) {
    return res.status(429).json({
      error: "Too many sign-in attempts. Please wait a few minutes and try again.",
    });
  }
  next();
}

function recordFailedLogin(req) {
  const key = req.ip || "unknown";
  const current = loginAttempts.get(key) || { since: Date.now(), count: 0 };
  current.count += 1;
  loginAttempts.set(key, current);
}

function clearLoginAttempts(req) {
  loginAttempts.delete(req.ip || "unknown");
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function recipientIdsForAudience(audience, authorId, selectedStudents) {
  if (audience === "specific") {
    return selectedStudents || [];
  }
  const ids = new Set();
  for (const user of db.users) {
    if (user.status !== "active") continue;
    if (audience === "everyone") {
      ids.add(user.id);
    } else if (audience === "students") {
      if (user.role === "student") ids.add(user.id);
    } else if (audience === "faculty") {
      if (user.role === "faculty" || user.role === "admin") ids.add(user.id);
    }
  }
  return Array.from(ids);
}

app.get("/api/auth/config", (_req, res) => {
  res.json({ demoMode: DEMO_MODE });
});

app.post("/api/auth/login", throttleLogin, (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ error: "Enter your email and password." });
  }

  const user = findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    recordFailedLogin(req);
    return res.status(401).json({ error: "Incorrect email or password." });
  }

  if (user.status === "pending") {
    return res.status(403).json({
      error:
        "Your faculty access request is still waiting for administrator approval.",
      code: "PENDING_APPROVAL",
    });
  }

  if (user.status === "removed") {
    return res.status(403).json({
      error:
        "Your access to NOTIFIER has been removed. Please contact the administrator.",
      code: "ACCESS_REMOVED",
    });
  }

  clearLoginAttempts(req);
  const token = createSessionToken(user.id);
  setSessionCookie(req, res, token);
  res.json({ user: publicUser(user) });
});

app.post("/api/auth/register", throttleLogin, (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  let department =
    typeof req.body?.department === "string" ? req.body.department.trim() : "";
  const role = req.body?.role;

  if (role !== "student" && role !== "faculty" && role !== "admin") {
    return res.status(400).json({ error: "Choose a valid account type." });
  }
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ error: "Enter your full name." });
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  const minPassword = role === "admin" ? 8 : 6;
  if (password.length < minPassword || password.length > 128) {
    return res.status(400).json({
      error: `Use a password with at least ${minPassword} characters.`,
    });
  }
  if (role === "admin") {
    const activeAdminExists = db.users.some(
      (user) => user.role === "admin" && user.status === "active",
    );
    if (activeAdminExists) {
      const expected = String(process.env.ADMIN_SIGNUP_CODE || "").trim();
      const given =
        typeof req.body?.adminCode === "string"
          ? req.body.adminCode.trim()
          : "";
      const expectedBuffer = Buffer.from(expected);
      const givenBuffer = Buffer.from(given);
      const codeMatches =
        expected.length > 0 &&
        expectedBuffer.length === givenBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, givenBuffer);
      if (!codeMatches) {
        return res.status(403).json({
          error:
            expected.length > 0
              ? "Enter the correct admin sign-up code."
              : "Admin sign-up is closed. Ask an existing admin for access.",
          code: "ADMIN_CODE_REQUIRED",
        });
      }
    }
    if (department.length === 0) department = "Administration";
  }
  if (department.length < 2 || department.length > 100) {
    return res
      .status(400)
      .json({ error: "Enter your department or programme." });
  }

  const existing = findUserByEmail(email);
  if (existing && existing.status !== "removed") {
    return res.status(409).json({
      error:
        existing.status === "pending"
          ? "This email already has a faculty request awaiting approval."
          : "An account with this email already exists. Try signing in instead.",
      code:
        existing.status === "pending" ? "PENDING_APPROVAL" : "EMAIL_TAKEN",
    });
  }

  const now = new Date().toISOString();
  const status = role === "faculty" ? "pending" : "active";
  const needsApproval = role === "faculty";

  if (existing) {
    // A previously removed member may request access again.
    existing.name = name;
    existing.email = email.toLowerCase();
    existing.passwordHash = hashPassword(password);
    existing.role = role;
    existing.status = status;
    existing.department = department;
    existing.createdAt = now;
    existing.approvedAt = needsApproval ? null : now;
    existing.removedAt = null;
    existing.readBy = [];
    saveDatabase();

    if (needsApproval) {
      notifyAdmins();
      return res.status(201).json({
        requiresApproval: true,
        message:
          "Your faculty access request has been sent to the administrator.",
      });
    }

    setSessionCookie(req, res, createSessionToken(existing.id));
    return res.status(201).json({
      requiresApproval: false,
      user: publicUser(existing),
    });
  }

  const user = {
    id: crypto.randomUUID(),
    name,
    email: email.toLowerCase(),
    passwordHash: hashPassword(password),
    role,
    status,
    department,
    createdAt: now,
    approvedAt: needsApproval ? null : now,
    removedAt: null,
    readBy: [],
  };
  db.users.push(user);
  saveDatabase();

  if (needsApproval) {
    notifyAdmins();
    return res.status(201).json({
      requiresApproval: true,
      message:
        "Your faculty access request has been sent to the administrator for approval.",
    });
  }

  setSessionCookie(req, res, createSessionToken(user.id));
  res.status(201).json({ requiresApproval: false, user: publicUser(user) });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.post("/api/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

app.get("/api/notifications", requireAuth, (req, res) => {
  const notifications = db.notifications
    .filter((notification) => canViewNotification(req.user, notification))
    .sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    })
    .map((notification) => serializeNotification(notification, req.user));

  res.json({ notifications });
});

app.post(
  "/api/notifications",
  requireRole("faculty", "admin"),
  (req, res) => {
    const title =
      typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    const category = req.body?.category;
    const priority = req.body?.priority;
    const audience = req.body?.audience;
    const pinned = Boolean(req.body?.pinned);
    const selectedStudents = Array.isArray(req.body?.selectedStudents)
      ? req.body.selectedStudents
      : null;

    if (title.length < 3 || title.length > 120) {
      return res
        .status(400)
        .json({ error: "Add a title between 3 and 120 characters." });
    }
    if (body.length < 5 || body.length > 2000) {
      return res
        .status(400)
        .json({ error: "Write a message between 5 and 2,000 characters." });
    }
    if (!CATEGORY_IDS.includes(category)) {
      return res.status(400).json({ error: "Choose a valid category." });
    }
    if (!PRIORITY_IDS.includes(priority)) {
      return res.status(400).json({ error: "Choose a valid priority." });
    }
    if (!AUDIENCE_IDS.includes(audience)) {
      return res.status(400).json({ error: "Choose a valid audience." });
    }

    const allowedAudiences =
      req.user.role === "admin"
        ? ["everyone", "students", "faculty", "specific"]
        : ["everyone", "students", "specific"];
    if (!allowedAudiences.includes(audience)) {
      return res.status(403).json({
        error:
          req.user.role === "admin"
            ? "You can only send to these audience types."
            : "Faculty can send notifications to students, specific students or everyone.",
      });
    }

    if (audience === "specific") {
      const ids = (selectedStudents || []).map(String);
      const uniq = new Set(ids);
      if (uniq.size !== ids.length) {
        return res.status(400).json({
          error: "Each student can only be selected once.",
        });
      }
      const targets = ids
        .map((id) => findUserById(id))
        .filter(
          (u) => u && u.status === "active" && u.role === "student",
        );
      if (targets.length === 0) {
        return res.status(400).json({
          error: "Choose at least one student to send to.",
        });
      }
    }

    const notification = {
      id: crypto.randomUUID(),
      title,
      body,
      category,
      priority,
      audience,
      pinned: Boolean(pinned),
      pinnedAt: pinned ? new Date().toISOString() : null,
      selectedStudents:
        audience === "specific" ? selectedStudents : undefined,
      authorId: req.user.id,
      createdAt: new Date().toISOString(),
      readBy: [],
    };

    db.notifications.push(notification);
    saveDatabase();

    const recipientIds = recipientIdsForAudience(audience, req.user.id, audience === "specific" ? selectedStudents : null);
    const recipientCount = recipientIds.length;

    for (const client of liveClients) {
      if (recipientIds.includes(client.user.id)) {
        writeEvent(
          client.res,
          "notification",
          serializeNotification(notification, client.user),
        );
      }
    }

    res.status(201).json({
      notification: serializeNotification(notification, req.user),
      recipientCount,
      recipientIds,
    });
  },
);

app.post("/api/notifications/read-all", requireAuth, (req, res) => {
  let changed = 0;
  for (const notification of db.notifications) {
    if (!canViewNotification(req.user, notification)) continue;
    if (!Array.isArray(notification.readBy)) notification.readBy = [];
    if (!notification.readBy.includes(req.user.id)) {
      notification.readBy.push(req.user.id);
      changed += 1;
    }
  }
  if (changed > 0) saveDatabase();
  res.json({ ok: true, marked: changed });
});

app.post("/api/notifications/:id/read", requireAuth, (req, res) => {
  const notification = db.notifications.find(
    (item) => item.id === req.params.id,
  );
  if (!notification || !canViewNotification(req.user, notification)) {
    return res.status(404).json({ error: "Notification not found." });
  }
  if (!Array.isArray(notification.readBy)) notification.readBy = [];
  if (!notification.readBy.includes(req.user.id)) {
    notification.readBy.push(req.user.id);
    saveDatabase();
  }
  res.json({ ok: true });
});

app.delete("/api/notifications/:id", requireAuth, (req, res) => {
  const notification = db.notifications.find(
    (item) => item.id === req.params.id,
  );
  if (!notification) {
    return res.status(404).json({ error: "Notification not found." });
  }
  if (req.user.role !== "admin" && notification.authorId !== req.user.id) {
    return res.status(403).json({
      error: "You can only delete notifications that you sent.",
    });
  }

  db.notifications = db.notifications.filter(
    (item) => item.id !== notification.id,
  );
  saveDatabase();
  broadcast("notification-deleted", { id: notification.id });
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

app.get(
  "/api/admin/requests",
  requireRole("admin"),
  (_req, res) => {
    const requests = db.users
      .filter((user) => user.role === "faculty" && user.status === "pending")
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((user) => ({
        ...publicUser(user),
        requestedAt: user.createdAt,
      }));
    res.json({ requests });
  },
);

app.post(
  "/api/admin/requests/:id/approve",
  requireRole("admin"),
  (req, res) => {
    const user = findUserById(req.params.id);
    if (!user || user.role !== "faculty" || user.status !== "pending") {
      return res.status(404).json({ error: "Request not found." });
    }
    user.status = "active";
    user.approvedAt = new Date().toISOString();
    delete user.removedAt;
    saveDatabase();
    notifyAdmins();
    res.json({ user: publicUser(user) });
  },
);

app.post(
  "/api/admin/requests/:id/reject",
  requireRole("admin"),
  (req, res) => {
    const user = findUserById(req.params.id);
    if (!user || user.role !== "faculty" || user.status !== "pending") {
      return res.status(404).json({ error: "Request not found." });
    }
    user.status = "removed";
    user.removedAt = new Date().toISOString();
    saveDatabase();
    notifyAdmins();
    res.json({ ok: true });
  },
);

app.get("/api/admin/members", requireRole("admin"), (_req, res) => {
  const members = db.users
    .filter((user) => user.role !== "admin" && user.status === "active")
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "faculty" ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .map((user) => ({
      ...publicUser(user),
        notificationsSent: db.notifications.filter(
        (notification) => notification.authorId === user.id,
      ).length,
      notificationsPinned: db.notifications.filter(
        (notification) => notification.authorId === user.id && notification.pinned,
      ).length,
    }));

  res.json({
    members,
    counts: {
      faculty: members.filter((member) => member.role === "faculty").length,
      students: members.filter((member) => member.role === "student").length,
    },
  });
});

app.delete(
  "/api/admin/members/:id",
  requireRole("admin"),
  (req, res) => {
    const user = findUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "Member not found." });
    }
    if (user.role === "admin" || user.id === req.user.id) {
      return res
        .status(400)
        .json({ error: "Administrator accounts cannot be removed." });
    }
    if (user.status !== "active") {
      return res.status(400).json({ error: "This member is not active." });
    }

    user.status = "removed";
    user.removedAt = new Date().toISOString();
    saveDatabase();
    notifyAdmins();
    broadcast("refresh", { reason: "members-changed" });
    res.json({ ok: true });
  },
);

app.get("/api/members/staff", requireAuth, (_req, res) => {
  const members = db.users
    .filter(
      (u) =>
        u.status === "active" &&
        (u.role === "admin" || u.role === "faculty"),
    )
    .map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      department: u.department,
    }));
  res.json({ members });
});

app.get("/api/members/students", requireAuth, (_req, res) => {
  const students = db.users
    .filter((u) => u.status === "active" && u.role === "student")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      department: u.department,
      enrolledAt: u.createdAt,
    }));
  res.json({ students });
});

app.get(
  "/api/members/:id",
  requireAuth,
  (req, res) => {
    const user = findUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "Member not found." });
    }
    res.json({ user: publicUser(user) });
  },
);

app.get("/api/notifications/:id/recipients", requireAuth, (req, res) => {
  const notification = db.notifications.find(
    (n) => n.id === req.params.id,
  );
  if (!notification) {
    return res.status(404).json({ error: "Notification not found." });
  }
  if (!canViewNotification(req.user, notification)) {
    return res.status(403).json({
      error: "You cannot view who received this notice.",
    });
  }
  const recipientIds =
    notification.audience === "specific"
      ? notification.selectedStudents ||
        (db.notifications
          .find((n) => n.id === notification.id)
          ?.selectedStudents ||
        [])
      : recipientIdsForAudience(
          notification.audience,
          req.user.id,
          null,
        );
  const recipients = recipientIds
    .map((id) => findUserById(id))
    .filter(Boolean);
  res.json({
    recipientCount: recipients.length,
    recipients: recipients.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      department: u.department,
      read: notification.readBy?.includes(u.id) ?? false,
    })),
  });
});

app.post("/api/notifications/:id/pin", requireAuth, (req, res) => {
  const notification = db.notifications.find(
    (n) => n.id === req.params.id,
  );
  if (!notification) {
    return res.status(404).json({ error: "Notification not found." });
  }
  if (req.user.role !== "admin" && notification.authorId !== req.user.id) {
    return res.status(403).json({
      error: "You can only pin your own notifications.",
    });
  }
  notification.pinned = Boolean(req.body?.pinned);
  notification.pinnedAt = notification.pinned
    ? new Date().toISOString()
    : null;
  saveDatabase();
  broadcast("refresh", { reason: "notification-updated", id: notification.id });
  res.json({ ok: true, pinned: notification.pinned });
});

/* ------------------------------------------------------------------ */
/* Live stream                                                         */
/* ------------------------------------------------------------------ */

app.get("/api/events", requireAuth, (req, res) => {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  req.socket?.setNoDelay?.(true);

  const client = { id: crypto.randomUUID(), user: req.user, res };
  liveClients.add(client);

  res.write("retry: 3000\n\n");
  writeEvent(res, "ready", { connectedAt: new Date().toISOString() });

  const heartbeat = setInterval(() => {
    try {
      res.write(": heartbeat\n\n");
    } catch {
      // Ignore; the connection close event will handle cleanup.
    }
  }, 20_000);

  const cleanup = () => {
    clearInterval(heartbeat);
    liveClients.delete(client);
  };

  req.on("close", cleanup);
  req.on("aborted", cleanup);
  res.on("close", cleanup);
});

/* ------------------------------------------------------------------ */
/* Health, API fallback, static frontend                               */
/* ------------------------------------------------------------------ */

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found." });
});

if (fs.existsSync(DIST_DIR)) {
  app.get("/favicon.ico", (_req, res) => {
  if (fs.existsSync(path.join(ROOT, "public", "favicon.svg"))) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.type("image/svg+xml").sendFile(
      path.join(ROOT, "public", "favicon.svg"),
    );
  } else {
    res.status(404).end();
  }
});app.use(
  express.static(DIST_DIR, {
    index: false,
      maxAge: "1h",
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );

  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res
      .status(503)
      .type("text")
      .send("Frontend has not been built yet. Run `npm run build` first.");
  });
}

app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body." });
  }
  console.error("[server]", error);
  res.status(500).json({ error: "Something went wrong on our end." });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`NOTIFIER running at http://0.0.0.0:${PORT}`);
});

function shutdown() {
  for (const client of liveClients) {
    client.res.end();
  }
  liveClients.clear();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
