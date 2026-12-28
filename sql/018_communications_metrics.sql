CREATE TABLE IF NOT EXISTS lm_communications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 actor text NOT NULL,actor_user_id uuid REFERENCES lm_users(id) ON DELETE RESTRICT,
 channel text NOT NULL CHECK(channel IN ('phone','email','whatsapp','visit','other')),
 direction text NOT NULL CHECK(direction IN ('incoming','outgoing')),
 outcome text NOT NULL CHECK(outcome IN ('connected','no_answer','pending','declined')),
 summary text NOT NULL,occurred_at timestamptz NOT NULL,followup_id uuid REFERENCES followups(id) ON DELETE RESTRICT,recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lm_communications_contact ON lm_communications(contact_id,occurred_at DESC);
CREATE TABLE IF NOT EXISTS lm_site_metrics (
 day date NOT NULL,event text NOT NULL CHECK(event IN ('page_view','service_click','catalogue_click','phone_click','login_click')),
 dimension text NOT NULL DEFAULT '',count bigint NOT NULL CHECK(count>=0),PRIMARY KEY(day,event,dimension)
);
