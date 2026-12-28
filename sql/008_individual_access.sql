CREATE TABLE IF NOT EXISTS lm_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 username text NOT NULL UNIQUE CHECK(username ~ '^[a-z0-9][a-z0-9._-]{2,63}$'),
 display_name text NOT NULL CHECK(length(display_name) BETWEEN 1 AND 120),
 role text NOT NULL CHECK(role IN ('director','advisor')),
 password_hash text NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lm_sessions (
 token_hash text PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES lm_users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS lm_sessions_user ON lm_sessions(user_id);
CREATE TABLE IF NOT EXISTS lm_login_limits (
 bucket text PRIMARY KEY,
 attempts int NOT NULL DEFAULT 0,
 window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES lm_users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS contacts_owner ON contacts(owner_user_id);
