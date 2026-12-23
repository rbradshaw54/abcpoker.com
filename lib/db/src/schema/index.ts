// abcPoker's tables. The API server also creates them on first start
// (artifacts/api-server/src/routes/abcpoker.js), so keep the two in step.
import { boolean, customType, date, numeric, foreignKey, index, integer, jsonb, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const expiresAt = () => timestamp("expires_at", { withTimezone: true }).notNull();

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  password: text("password").notNull(),
  progress: jsonb("progress").notNull().default({ passed: {}, stories: {}, tests: [] }),
  createdAt: createdAt(),
  owner: boolean("owner").notNull().default(false), // true = admin
  status: text("status").notNull().default("active"), // active, disabled or banned
  plan: text("plan").notNull().default("free"), // free, monthly or annual
  mustChange: boolean("must_change").notNull().default(false),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
}, (t) => [unique("users_email_key").on(t.email)]);

export const sessionsTable = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: expiresAt(),
}, (t) => [foreignKey({ name: "sessions_user_id_fkey", columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade")]);

export const resetsTable = pgTable("resets", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: expiresAt(),
}, (t) => [foreignKey({ name: "resets_user_id_fkey", columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade")]);

export const notesTable = pgTable("notes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  data: jsonb("data").notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("notes_user").on(t.userId),
  foreignKey({ name: "notes_user_id_fkey", columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
]);

export const extrasTable = pgTable("extras", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  data: jsonb("data").notNull(),
  live: boolean("live").notNull().default(false),
  photo: bytea("photo"),
  createdAt: createdAt(),
});

export const auditLogTable = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorId: integer("actor_id"),
  actor: text("actor").notNull().default(""),
  action: text("action").notNull(),
  targetId: integer("target_id"),
  target: text("target").notNull().default(""),
  detail: text("detail").notNull().default(""),
});

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id"),
  email: text("email").notNull().default(""),
  page: text("page").notNull().default(""),
  context: text("context").notNull().default(""),
  note: text("note").notNull(),
  status: text("status").notNull().default("open"),
});

export const resultsTable = pgTable("results", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  playedOn: date("played_on").notNull(),
  kind: text("kind").notNull(),
  place: text("place").notNull().default(""),
  stakes: text("stakes").notNull().default(""),
  hours: numeric("hours", { precision: 5, scale: 2 }).notNull().default("0"),
  buyIn: numeric("buy_in", { precision: 12, scale: 2 }).notNull(),
  cashOut: numeric("cash_out", { precision: 12, scale: 2 }).notNull(),
  finish: integer("finish"),
  entrants: integer("entrants"),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [
  index("results_user").on(t.userId),
  foreignKey({ name: "results_user_id_fkey", columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
]);
