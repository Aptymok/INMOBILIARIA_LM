-- LM only: append-only revisions of commercial test cases.
CREATE TABLE IF NOT EXISTS commercial_cases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0)
);
CREATE TABLE IF NOT EXISTS commercial_case_revisions (
 case_id uuid NOT NULL REFERENCES commercial_cases(id) ON DELETE RESTRICT,
 revision integer NOT NULL CHECK(revision>0),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 actor text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(case_id,revision)
);
CREATE INDEX IF NOT EXISTS commercial_cases_updated_idx ON commercial_cases(updated_at DESC);
