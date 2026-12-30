-- Scheduling metadata only; does not authorize or trigger external messages.
ALTER TABLE lm_dossier_items ADD COLUMN IF NOT EXISTS due_at timestamptz;
ALTER TABLE lm_dossier_items ADD COLUMN IF NOT EXISTS responsible_party text NOT NULL DEFAULT 'unassigned' CHECK (responsible_party IN ('agency','client','third_party','unassigned'));
CREATE INDEX IF NOT EXISTS lm_dossier_items_due_idx ON lm_dossier_items(due_at,responsible_party) WHERE status IN ('pending','in_review') AND due_at IS NOT NULL;
