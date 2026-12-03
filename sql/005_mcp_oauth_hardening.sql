-- LM OAuth: preserve scopes and rotate long-lived refresh credentials.
ALTER TABLE lm_mcp_codes ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'lm:operations';
ALTER TABLE lm_mcp_tokens ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'lm:operations';
ALTER TABLE lm_mcp_tokens ADD COLUMN IF NOT EXISTS token_type text NOT NULL DEFAULT 'access';
ALTER TABLE lm_mcp_tokens ADD COLUMN IF NOT EXISTS token_family uuid;
CREATE INDEX IF NOT EXISTS lm_mcp_tokens_family_idx ON lm_mcp_tokens(token_family);
CREATE INDEX IF NOT EXISTS lm_mcp_tokens_expiry_idx ON lm_mcp_tokens(expires_at);
