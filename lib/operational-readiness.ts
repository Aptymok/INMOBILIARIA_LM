import {db} from './db';
import {intakeConfig} from './intake';
/** Registered operational gaps, not a model-generated business score. No identity or contact fields. */
export async function operationalReadiness(){
 const {rows}=await db().query(`SELECT
  (SELECT count(*)::int FROM contacts WHERE status<>'discarded' AND owner_user_id IS NULL) AS contacts_unassigned,
  (SELECT count(*)::int FROM contacts WHERE status<>'discarded' AND COALESCE(email,'')='' AND COALESCE(phone,'')='') AS contacts_no_channel,
  (SELECT count(*)::int FROM lm_projects WHERE status='planned') AS projects_planned,
  (SELECT count(*)::int FROM lm_projects WHERE status<>'complete' AND owner_user_id IS NULL) AS projects_unassigned,
  (SELECT count(*)::int FROM lm_projects p WHERE p.status<>'complete' AND NOT EXISTS(SELECT 1 FROM lm_project_tasks t WHERE t.project_id=p.id)) AS projects_without_tasks,
  (SELECT count(*)::int FROM lm_projects WHERE status<>'complete' AND due_at IS NULL) AS projects_no_due,
  (SELECT count(*)::int FROM lm_users WHERE active AND role='advisor') AS advisors_active,
  (SELECT count(*)::int FROM properties) AS properties_registered,
  (SELECT count(*)::int FROM lm_live_listings) AS published_listings,
  (SELECT count(*)::int FROM lm_captures) AS capture_files,
  (SELECT count(*)::int FROM lm_deals) AS deals_registered`);
 const l=intakeConfig();return {...rows[0],legal_ready:l.approved,intake_enabled:l.enabled,metrics_enabled:process.env.LM_SITE_METRICS_ENABLED==='1'} as {contacts_unassigned:number;contacts_no_channel:number;projects_planned:number;projects_unassigned:number;projects_without_tasks:number;projects_no_due:number;advisors_active:number;properties_registered:number;published_listings:number;capture_files:number;deals_registered:number;legal_ready:boolean;intake_enabled:boolean;metrics_enabled:boolean};
}
