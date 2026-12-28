ALTER TABLE contacts DROP CONSTRAINT IF EXISTS lm_contacts_categories_allowed;
ALTER TABLE contacts ADD CONSTRAINT lm_contacts_categories_allowed CHECK(categories <@ ARRAY['propietario','captacion','comprador','vendedor','arrendador','arrendatario','mejoravit','credito_infonavit','remodelacion_reparacion','construccion','cotizacion','gestoria','avaluo','traspaso_escritura','venta','renta','otro']::text[]);
CREATE TABLE IF NOT EXISTS lm_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text NOT NULL,description text NOT NULL DEFAULT '',property_id uuid REFERENCES properties(id) ON DELETE RESTRICT,contact_id uuid REFERENCES contacts(id) ON DELETE RESTRICT,
 owner_user_id uuid REFERENCES lm_users(id) ON DELETE RESTRICT,status text NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','paused','complete')),due_at timestamptz,created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lm_project_tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),project_id uuid NOT NULL REFERENCES lm_projects(id) ON DELETE CASCADE,title text NOT NULL,description text NOT NULL DEFAULT '',assignee_id uuid REFERENCES lm_users(id) ON DELETE RESTRICT,
 status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','blocked','done')),priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),due_at timestamptz,revision int NOT NULL DEFAULT 1,created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,
 CHECK((status='done' AND completed_at IS NOT NULL) OR (status<>'done' AND completed_at IS NULL))
);
CREATE INDEX IF NOT EXISTS lm_project_tasks_assignment ON lm_project_tasks(assignee_id,status,due_at);
CREATE INDEX IF NOT EXISTS lm_project_tasks_project ON lm_project_tasks(project_id,status);
CREATE TABLE IF NOT EXISTS lm_project_task_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,task_id uuid NOT NULL REFERENCES lm_project_tasks(id) ON DELETE CASCADE,actor text NOT NULL,
 action text NOT NULL,details jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
