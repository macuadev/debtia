import { readFileSync, writeFileSync } from "fs";
import path from "path";

const USER = process.env.SUPABASE_USER_ID || "98f9e050-725f-4e4e-b6f7-740ca02860ea";
const EMAIL = process.env.SUPABASE_USER_EMAIL || "mauriacevedo.ma14@gmail.com";
const db = JSON.parse(readFileSync(path.join(process.cwd(), "data", "db.json"), "utf8"));

const remap = (o) => ({ ...o, user_id: USER });
const payload = {
  prefs: remap({ ...db.notification_prefs[0], user_id: USER }),
  debts: db.debts.map(remap),
  months: db.months.map(remap),
  month_items: db.month_items.map(remap),
  payments: db.payments.map(remap),
};

const json = JSON.stringify(payload).replace(/\$/g, "");

const sql = `DO $outer$
DECLARE
  payload jsonb := $j$${json}$j$::jsonb;
  uid uuid := '${USER}';
BEGIN
  DELETE FROM public.payments WHERE user_id = uid;
  DELETE FROM public.month_items WHERE user_id = uid;
  DELETE FROM public.months WHERE user_id = uid;
  DELETE FROM public.debts WHERE user_id = uid;
  DELETE FROM public.notification_log WHERE user_id = uid;
  DELETE FROM public.push_subscriptions WHERE user_id = uid;
  DELETE FROM public.notification_prefs WHERE user_id = uid;

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (uid, '${EMAIL}', 'Mauri')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, display_name = EXCLUDED.display_name;

  INSERT INTO public.notification_prefs (user_id, email_enabled, push_enabled, remind_days, weekly_unpaid_reminder, updated_at)
  SELECT uid,
    COALESCE((payload->'prefs'->>'email_enabled')::boolean, true),
    COALESCE((payload->'prefs'->>'push_enabled')::boolean, true),
    COALESCE(
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(payload->'prefs'->'remind_days', '[3,1,0]'::jsonb))::int),
      ARRAY[3,1,0]
    ),
    COALESCE((payload->'prefs'->>'weekly_unpaid_reminder')::boolean, true),
    now()
  ON CONFLICT (user_id) DO UPDATE SET
    email_enabled = EXCLUDED.email_enabled,
    push_enabled = EXCLUDED.push_enabled,
    remind_days = EXCLUDED.remind_days,
    weekly_unpaid_reminder = EXCLUDED.weekly_unpaid_reminder,
    updated_at = now();

  INSERT INTO public.debts (
    id, user_id, name, kind, is_subscription, total_amount, monthly_amount,
    due_day, next_due_date, months_remaining, active, created_at, updated_at
  )
  SELECT
    (e->>'id')::uuid, uid, e->>'name', e->>'kind', COALESCE((e->>'is_subscription')::boolean,false),
    COALESCE((e->>'total_amount')::numeric,0), COALESCE((e->>'monthly_amount')::numeric,0),
    NULLIF(e->>'due_day','')::int, NULLIF(e->>'next_due_date','')::date,
    NULLIF(e->>'months_remaining','')::numeric, COALESCE((e->>'active')::boolean,true),
    now(), now()
  FROM jsonb_array_elements(payload->'debts') e;

  INSERT INTO public.months (
    id, user_id, year, month, salary, spent, still_to_pay, net_total, notes, created_at
  )
  SELECT
    (e->>'id')::uuid, uid, (e->>'year')::int, (e->>'month')::int,
    COALESCE((e->>'salary')::numeric,0), COALESCE((e->>'spent')::numeric,0),
    COALESCE((e->>'still_to_pay')::numeric,0), COALESCE((e->>'net_total')::numeric,0),
    e->>'notes', now()
  FROM jsonb_array_elements(payload->'months') e;

  INSERT INTO public.month_items (
    id, user_id, month_id, debt_id, name, kind, is_subscription,
    total_amount, monthly_amount, paid_amount, remaining_amount, next_month_balance,
    months_remaining, emission_date, due_date, next_due_date, created_at, updated_at
  )
  SELECT
    (e->>'id')::uuid, uid, (e->>'month_id')::uuid, NULLIF(e->>'debt_id','')::uuid,
    e->>'name', e->>'kind', COALESCE((e->>'is_subscription')::boolean,false),
    COALESCE((e->>'total_amount')::numeric,0), COALESCE((e->>'monthly_amount')::numeric,0),
    COALESCE((e->>'paid_amount')::numeric,0), COALESCE((e->>'remaining_amount')::numeric,0),
    COALESCE((e->>'next_month_balance')::numeric,0), NULLIF(e->>'months_remaining','')::numeric,
    NULLIF(e->>'emission_date','')::date, NULLIF(e->>'due_date','')::date, NULLIF(e->>'next_due_date','')::date,
    now(), now()
  FROM jsonb_array_elements(payload->'month_items') e;

  INSERT INTO public.payments (
    id, user_id, month_item_id, amount, paid_at, note, created_at
  )
  SELECT
    (e->>'id')::uuid, uid, (e->>'month_item_id')::uuid,
    COALESCE((e->>'amount')::numeric,0), COALESCE(NULLIF(e->>'paid_at','')::date, current_date),
    e->>'note', now()
  FROM jsonb_array_elements(payload->'payments') e;
END $outer$;
`;

const out = path.join(process.cwd(), "data", "seed-supabase.sql");
writeFileSync(out, sql);
console.log(`Wrote ${out} (${sql.length} bytes) for ${EMAIL}`);
