CREATE TABLE IF NOT EXISTS lm_captures (
 property_id uuid PRIMARY KEY REFERENCES properties(id) ON DELETE RESTRICT,
 owner_contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
 address text NOT NULL CHECK(length(address) BETWEEN 1 AND 500),
 revision int NOT NULL CHECK(revision>0),
 value_mxn numeric(14,2) CHECK(value_mxn>=0),
 debt_mxn numeric(14,2) CHECK(debt_mxn>=0),
 water_mxn numeric(14,2) CHECK(water_mxn>=0),
 electricity_mxn numeric(14,2) CHECK(electricity_mxn>=0),
 property_tax_mxn numeric(14,2) CHECK(property_tax_mxn>=0),
 renovation_mxn numeric(14,2) CHECK(renovation_mxn>=0),
 reimbursement_mxn numeric(14,2) CHECK(reimbursement_mxn>=0),
 processing_mxn numeric(14,2) CHECK(processing_mxn>=0),
 arrears_mxn numeric(14,2) CHECK(arrears_mxn>=0),
 reimbursement_each_mxn numeric(14,2) CHECK(reimbursement_each_mxn>=0),
 reimbursement_rule text NOT NULL CHECK(reimbursement_rule IN ('unknown','include','exclude')),
 updated_by text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lm_capture_revisions (
 property_id uuid NOT NULL REFERENCES lm_captures(property_id) ON DELETE RESTRICT,
 revision int NOT NULL,
 snapshot jsonb NOT NULL,
 actor text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(property_id,revision)
);
CREATE OR REPLACE VIEW lm_capture_valuation AS SELECT c.*,
 ((value_mxn-debt_mxn-water_mxn-electricity_mxn-property_tax_mxn-renovation_mxn-reimbursement_mxn))::numeric(16,2) AS utility_before_processing_mxn,
 (CASE WHEN reimbursement_rule='unknown' THEN NULL ELSE (value_mxn-debt_mxn-water_mxn-electricity_mxn-property_tax_mxn-renovation_mxn-reimbursement_mxn-processing_mxn-arrears_mxn-CASE WHEN reimbursement_rule='include' THEN reimbursement_each_mxn ELSE 0 END) END)::numeric(16,2) AS utility_mxn
 FROM lm_captures c;
