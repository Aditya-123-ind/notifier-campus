import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "./auth.js";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DATA_DIR = process.env.CAMPUS_DATA_DIR || path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const now = Date.now();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function readDemoMode(value) {
  if (value === undefined || String(value).trim() === "") return true;
  return !["off", "false", "0", "no", "disabled"].includes(
    String(value).trim().toLowerCase(),
  );
}

/**
 * Demo mode is on by default. Set DEMO_MODE=off to start with only the first
 * admin (from ADMIN_EMAIL / ADMIN_PASSWORD) and hide the demo login panel.
 */
export const DEMO_MODE = readDemoMode(process.env.DEMO_MODE);

function ago(ms) {
  return new Date(now - ms).toISOString();
}

function seedProductionDatabase() {
  const email = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "");
  const name = String(process.env.ADMIN_NAME || "Administrator").trim();
  const problems = [];

  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    problems.push("ADMIN_EMAIL must be a valid email address");
  }
  if (password.length < 8 || password.length > 128) {
    problems.push("ADMIN_PASSWORD must be 8 to 128 characters");
  }
  if (name.length < 2 || name.length > 80) {
    problems.push("ADMIN_NAME must be 2 to 80 characters");
  }

  if (problems.length > 0) {
    throw new Error(
      `DEMO_MODE is off, so the first admin must come from environment variables. ` +
        `${problems.join("; ")}. ` +
        "Set ADMIN_EMAIL and ADMIN_PASSWORD, then start again.",
    );
  }

  return {
    meta: { version: 1, seededAt: new Date().toISOString(), demoMode: false },
    users: [
      {
        id: "u-admin",
        name,
        email,
        passwordHash: hashPassword(password),
        role: "admin",
        status: "active",
        department: "Administration",
        createdAt: new Date(now).toISOString(),
        approvedAt: new Date(now).toISOString(),
        removedAt: null,
        readBy: [],
      },
    ],
    notifications: [],
  };
}

function seedDemoDatabase() {
  const users = [
    {
      id: "u-admin",
      name: "Dr. Meera Iyer",
      email: "admin@northgate.edu",
      passwordHash: hashPassword("admin123"),
      role: "admin",
      status: "active",
      department: "Office of the Registrar",
      createdAt: ago(120 * DAY),
      approvedAt: ago(120 * DAY),
      readBy: [],
    },
    {
      id: "u-faculty",
      name: "Dr. Ananya Rao",
      email: "faculty@northgate.edu",
      passwordHash: hashPassword("faculty123"),
      role: "faculty",
      status: "active",
      department: "Computer Science & Engineering",
      createdAt: ago(90 * DAY),
      approvedAt: ago(89 * DAY),
      readBy: [],
    },
    {
      id: "u-faculty-2",
      name: "Prof. David Fernandes",
      email: "david@northgate.edu",
      passwordHash: hashPassword("faculty123"),
      role: "faculty",
      status: "active",
      department: "Physics & Astronomy",
      createdAt: ago(75 * DAY),
      approvedAt: ago(74 * DAY),
      readBy: [],
    },
    {
      id: "u-student",
      name: "Aarav Sharma",
      email: "student@northgate.edu",
      passwordHash: hashPassword("student123"),
      role: "student",
      status: "active",
      department: "B.Tech · Computer Science",
      createdAt: ago(60 * DAY),
      approvedAt: ago(60 * DAY),
      readBy: [],
    },
    {
      id: "u-student-2",
      name: "Isha Nair",
      email: "isha@northgate.edu",
      passwordHash: hashPassword("student123"),
      role: "student",
      status: "active",
      department: "B.Des · Communication Design",
      createdAt: ago(45 * DAY),
      approvedAt: ago(45 * DAY),
      readBy: [],
    },
    {
      id: "u-pending",
      name: "Prof. Rohan Mehta",
      email: "rohan@northgate.edu",
      passwordHash: hashPassword("faculty123"),
      role: "faculty",
      status: "pending",
      department: "Mechanical Engineering",
      createdAt: ago(3 * HOUR),
      approvedAt: null,
      removedAt: null,
      readBy: [],
    },
    {
      id: "u-pending-2",
      name: "Dr. Kavya Menon",
      email: "kavya@northgate.edu",
      passwordHash: hashPassword("faculty123"),
      role: "faculty",
      status: "pending",
      department: "Mathematics & Statistics",
      createdAt: ago(22 * HOUR),
      approvedAt: null,
      removedAt: null,
      readBy: [],
    },
  ];

  const notifications = [
    {
      id: "n-1",
      title: "Mid-semester examination schedule is now live",
      body:
        "The complete mid-semester timetable for all undergraduate programmes has been published.\n\nPlease check your programme sheet for room allocations and reporting times. Carry your university ID and a transparent stationery pouch. Students with approved accessibility accommodations should contact the examination cell by Friday to confirm arrangements.",
      category: "exams",
      priority: "urgent",
      audience: "students",
      authorId: "u-admin",
      createdAt: ago(38 * MINUTE),
      readBy: [],
    },
    {
      id: "n-2",
      title: "Scheduled water supply interruption in Block C",
      body:
        "Maintenance teams will replace a main valve in Block C today between 4:00 PM and 7:00 PM. Water supply to the labs and washrooms on floors 2–5 will be temporarily unavailable.\n\nDrinking water stations have been set up near the Block C atrium. We apologise for the short notice.",
      category: "general",
      priority: "urgent",
      audience: "everyone",
      authorId: "u-admin",
      createdAt: ago(2 * HOUR + 12 * MINUTE),
      readBy: [],
    },
    {
      id: "n-3",
      title: "Merit scholarship applications close this Friday",
      body:
        "Applications for the 2026–27 merit scholarship close at 11:59 PM on Friday. Eligible students must submit the online form, a copy of their latest transcript, and one faculty recommendation.\n\nThe financial aid desk is open from 10 AM to 4 PM in the Student Services Centre for document verification.",
      category: "academic",
      priority: "important",
      audience: "students",
      authorId: "u-admin",
      createdAt: ago(5 * HOUR + 20 * MINUTE),
      readBy: ["u-student"],
    },
    {
      id: "n-4",
      title: "Campus placement drive: Infosys & Deloitte",
      body:
        "Final-year students can register for the combined placement drive scheduled for 12 November in the Convention Centre.\n\nRoles include software engineering, data analytics and technology consulting. Registration closes on 6 November. Bring three printed resumes and your updated academic record to the pre-placement talk on Monday.",
      category: "placements",
      priority: "important",
      audience: "students",
      authorId: "u-faculty",
      createdAt: ago(1 * DAY + 3 * HOUR),
      readBy: ["u-student"],
    },
    {
      id: "n-5",
      title: "Central library extends hours for exam week",
      body:
        "From Monday, the central library will remain open until 11:00 PM on weekdays and until 8:00 PM on weekends.\n\nQuiet-study zones on the third floor can be booked in two-hour slots through the library portal. Group discussion rooms will be available on a first-come basis.",
      category: "academic",
      priority: "normal",
      audience: "everyone",
      authorId: "u-admin",
      createdAt: ago(1 * DAY + 9 * HOUR),
      readBy: ["u-student", "u-faculty"],
    },
    {
      id: "n-6",
      title: "Volunteers needed for Ignite 2026",
      body:
        "The annual cultural festival returns on 21–23 November and we are looking for student volunteers across hospitality, stage management, media and logistics.\n\nSign up at the student activities desk or through the volunteer form shared on the department noticeboard. Volunteering counts toward your co-curricular record.",
      category: "events",
      priority: "normal",
      audience: "students",
      authorId: "u-faculty-2",
      createdAt: ago(2 * DAY + 4 * HOUR),
      readBy: ["u-student"],
    },
    {
      id: "n-7",
      title: "Faculty senate meeting — agenda circulated",
      body:
        "The monthly faculty senate meeting will be held on Thursday at 3:00 PM in the Council Room.\n\nAgenda items include the revised internal assessment policy, new research seed grants, and the 2027 academic calendar. Department representatives should submit their discussion points to the registrar by Wednesday noon.",
      category: "general",
      priority: "important",
      audience: "faculty",
      authorId: "u-admin",
      createdAt: ago(3 * DAY + 1 * HOUR),
      readBy: ["u-faculty"],
    },
    {
      id: "n-8",
      title: "Open house: new materials research lab",
      body:
        "The Department of Physics invites faculty and students to the inauguration of the Advanced Materials Research Lab in Science Block B on Friday at 11:00 AM.\n\nThe open house will include lab tours, a short talk on ongoing projects, and an opportunity to meet the research team over refreshments.",
      category: "events",
      priority: "normal",
      audience: "everyone",
      authorId: "u-faculty-2",
      createdAt: ago(4 * DAY + 5 * HOUR),
      readBy: ["u-student", "u-faculty"],
    },
  ];

  return {
    meta: { version: 1, seededAt: new Date().toISOString(), demoMode: true },
    users,
    notifications,
  };
}

function seedDatabase() {
  return DEMO_MODE ? seedDemoDatabase() : seedProductionDatabase();
}

function loadDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seeded = seedDatabase();
    writeDatabase(seeded);
    return seeded;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.notifications)) {
      throw new Error("Unexpected database shape");
    }
    return parsed;
  } catch (error) {
    const backup = `${DB_FILE}.corrupt-${Date.now()}`;
    fs.renameSync(DB_FILE, backup);
    console.warn(
      `[store] Could not read database (${error.message}). Previous file moved to ${path.basename(backup)}; reseeding.`,
    );
    const seeded = seedDatabase();
    writeDatabase(seeded);
    return seeded;
  }
}

function writeDatabase(value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(tempFile, DB_FILE);
}

function loadDatabaseOrExit() {
  try {
    return loadDatabase();
  } catch (error) {
    console.error(`[store] ${error.message}`);
    process.exit(1);
  }
}

export const db = loadDatabaseOrExit();

export function saveDatabase() {
  writeDatabase(db);
}

export function findUserByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return db.users.find((user) => user.email.toLowerCase() === normalized);
}

export function findUserById(id) {
  return db.users.find((user) => user.id === id);
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    department: user.department,
    createdAt: user.createdAt,
    approvedAt: user.approvedAt ?? null,
  };
}

export { DATA_DIR };
