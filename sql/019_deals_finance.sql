CREATE TABLE IF NOT EXISTS lm_deals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,property_id uuid NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
 stage text NOT NULL DEFAULT 'interested' CHECK(stage IN ('interested','visit','negotiating','formalized','contract','closed')),
 contract_document_id uuid REFERENCES documents(id) ON DELETE RESTRICT,contract_sha256 text,
 agreed_price_mxn numeric(14,2),agreed_commission_mxn numeric(14,2),
 created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(contact_id,property_id),CHECK(stage NOT IN ('contract','closed') OR contract_document_id IS NOT NULL AND contract_sha256 IS NOT NULL),
 CHECK(stage<>'closed' OR agreed_price_mxn IS NOT NULL AND agreed_commission_mxn IS NOT NULL AND agreed_price_mxn>=0 AND agreed_commission_mxn>=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS lm_deal_property_contract_unique ON lm_deals(property_id) WHERE stage IN ('contract','closed');
CREATE TABLE IF NOT EXISTS lm_financial_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),deal_id uuid NOT NULL REFERENCES lm_deals(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN ('cost','received')),amount_mxn numeric(14,2) NOT NULL CHECK(amount_mxn>0),
 description text NOT NULL,operation_id uuid NOT NULL UNIQUE,document_id uuid NOT NULL REFERENCES documents(id) ON DELETE RESTRICT,document_sha256 text NOT NULL,recorded_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
