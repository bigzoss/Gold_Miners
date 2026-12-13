CREATE TABLE scores (
  player TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  wave INTEGER NOT NULL,
  achieved INTEGER NOT NULL,
  proof TEXT UNIQUE NOT NULL
);
--> statement-breakpoint
CREATE INDEX ranked ON scores(score DESC, wave DESC, achieved, player);
