DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE profile (
  id INTEGER PRIMARY KEY,
  nickname TEXT NOT NULL DEFAULT '',
  char_name TEXT NOT NULL DEFAULT '小暖',
  tone TEXT NOT NULL DEFAULT 'gentle',
  tts_enabled INTEGER NOT NULL DEFAULT 1,
  tts_rate REAL NOT NULL DEFAULT 1,
  tts_pitch REAL NOT NULL DEFAULT 1.1,
  outfit TEXT NOT NULL DEFAULT 'pink',
  hair TEXT NOT NULL DEFAULT 'brown',
  affinity INTEGER NOT NULL DEFAULT 0,
  poke_count INTEGER NOT NULL DEFAULT 0,
  onboarded INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  expression TEXT NOT NULL DEFAULT 'smile',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE practice_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sentence_key TEXT NOT NULL UNIQUE,
  done_count INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_status TEXT NOT NULL DEFAULT 'done',
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE custom_sentences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'zh',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
