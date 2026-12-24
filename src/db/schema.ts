import {
  boolean,
  date,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["citizen", "institution", "admin"]);
export const docCategoryEnum = pgEnum("doc_category", [
  "identity",
  "certificate",
  "medical",
  "contract",
  "vehicle",
  "invoice",
  "administrative",
  "other",
]);
export const instKindEnum = pgEnum("inst_kind", ["private", "public"]);
export const instStatusEnum = pgEnum("inst_status", ["pending", "approved", "rejected"]);
export const requestStatusEnum = pgEnum("request_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);
export const appointmentStatusEnum = pgEnum("appointment_status", [
  "booked",
  "cancelled",
  "attended",
]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  role: roleEnum("role").notNull().default("citizen"),
  phone: text("phone").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  dob: date("dob"),
  idNumber: text("id_number"),
  cardNumber: text("card_number").unique(),
  frozen: boolean("frozen").notNull().default(false),
  cardFrozen: boolean("card_frozen").notNull().default(false),
  premium: boolean("premium").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const institutions = pgTable("institutions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  kind: instKindEnum("kind").notNull().default("private"),
  name: text("name").notNull(),
  type: text("type").notNull(),
  wilaya: text("wilaya").notNull(),
  address: text("address"),
  proPhone: text("pro_phone").notNull(),
  managerName: text("manager_name").notNull(),
  rc: text("rc"),
  nif: text("nif"),
  chamberNo: text("chamber_no"),
  attachmentName: text("attachment_name"),
  attachmentData: text("attachment_data"),
  status: instStatusEnum("status").notNull().default("pending"),
  plan: text("plan").notNull().default("free"),
  monthlyFee: integer("monthly_fee").notNull().default(0),
  creditBalance: integer("credit_balance").notNull().default(0),
  rejectReason: text("reject_reason"),
  frozen: boolean("frozen").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  citizenId: integer("citizen_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: docCategoryEnum("category").notNull(),
  title: text("title").notNull(),
  number: text("number"),
  issuedAt: date("issued_at"),
  expiresAt: date("expires_at"),
  authority: text("authority"),
  paperPlace: text("paper_place"),
  notes: text("notes"),
  fileData: text("file_data"),
  fileName: text("file_name"),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verifyRequests = pgTable("verify_requests", {
  id: serial("id").primaryKey(),
  institutionId: integer("institution_id")
    .notNull()
    .references(() => institutions.id, { onDelete: "cascade" }),
  citizenId: integer("citizen_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: docCategoryEnum("category").notNull(),
  reason: text("reason"),
  channel: text("channel").notNull().default("qr"),
  status: requestStatusEnum("status").notNull().default("pending"),
  documentId: integer("document_id").references(() => documents.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  stampedAt: timestamp("stamped_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const slots = pgTable("slots", {
  id: serial("id").primaryKey(),
  institutionId: integer("institution_id")
    .notNull()
    .references(() => institutions.id, { onDelete: "cascade" }),
  service: text("service").notNull(),
  day: date("day").notNull(),
  time: text("time").notNull(),
  capacity: integer("capacity").notNull().default(10),
  closed: boolean("closed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  slotId: integer("slot_id")
    .notNull()
    .references(() => slots.id, { onDelete: "cascade" }),
  citizenId: integer("citizen_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  ticket: text("ticket").notNull(),
  status: appointmentStatusEnum("status").notNull().default("booked"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("info"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verificationLogs = pgTable("verification_logs", {
  id: serial("id").primaryKey(),
  institutionId: integer("institution_id")
    .notNull()
    .references(() => institutions.id, { onDelete: "cascade" }),
  citizenName: text("citizen_name").notNull(),
  category: docCategoryEnum("category").notNull(),
  action: text("action").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
