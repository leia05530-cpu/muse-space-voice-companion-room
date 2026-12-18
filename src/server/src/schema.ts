import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Singleton row (id = 1): who the user is, who the companion is, voice prefs.
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  charName: text("char_name").notNull().default("小暖"),
  tone: text("tone", { enum: ["gentle", "energetic", "quiet"] })
    .notNull()
    .default("gentle"),
  ttsEnabled: integer("tts_enabled").notNull().default(1),
  ttsRate: real("tts_rate").notNull().default(1),
  ttsPitch: real("tts_pitch").notNull().default(1.1),
  outfit: text("outfit").notNull().default("pink"),
  hair: text("hair").notNull().default("brown"),
  affinity: integer("affinity").notNull().default(0),
  pokeCount: integer("poke_count").notNull().default(0),
  onboarded: integer("onboarded").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  role: text("role", { enum: ["user", "char"] }).notNull(),
  text: text("text").notNull(),
  expression: text("expression").notNull().default("smile"),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const practiceProgress = sqliteTable("practice_progress", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sentenceKey: text("sentence_key").notNull().unique(),
  doneCount: integer("done_count").notNull().default(0),
  retryCount: integer("retry_count").notNull().default(0),
  lastStatus: text("last_status", { enum: ["done", "retry"] })
    .notNull()
    .default("done"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const customSentences = sqliteTable("custom_sentences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  lang: text("lang", { enum: ["zh", "en"] }).notNull().default("zh"),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
