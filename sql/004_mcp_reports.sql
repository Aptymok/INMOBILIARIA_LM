-- Independent LM connector: opaque OAuth credentials and append-only reports.
CREATE TABLE IF NOT EXISTS lm_mcp_clients (
 id text PRIMARY KEY, redirect_uri text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lm_mcp_codes (
 hash text PRIMARY KEY, client_id text NOT NULL REFERENCES lm_mcp_clients(id),
 redirect_uri text NOT NULL, challenge text NOT NULL, resource text NOT NULL,
 actor text NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS lm_mcp_tokens (
 hash text PRIMARY KEY, client_id text NOT NULL REFERENCES lm_mcp_clients(id),
 resource text NOT NULL, actor text NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS lm_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 operation_key uuid NOT NULL UNIQUE,
 kind text NOT NULL CHECK(kind IN ('casas','campanas','pendientes','estrategia','respuestas')),
 title text NOT NULL, body text NOT NULL, sources jsonb NOT NULL DEFAULT '[]'::jsonb,
 actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lm_reports_recent_idx ON lm_reports(created_at DESC);
