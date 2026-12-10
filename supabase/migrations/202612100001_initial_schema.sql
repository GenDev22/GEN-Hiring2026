-- ClassPing relational schema for Supabase/Postgres.
-- Every tenant-owned row includes institution_id and is protected by RLS.
create extension if not exists pgcrypto;

do $$ begin
  create type public.institution_role as enum ('owner', 'admin', 'teacher', 'accountant', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.student_status as enum ('active', 'on_leave', 'inactive');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attendance_status as enum ('present', 'absent', 'late', 'leave');
exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;

create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 140),
  slug text not null unique,
  city text,
  timezone text not null default 'Asia/Kolkata',
  currency char(3) not null default 'INR',
  academic_year text,
  phone text,
  email text,
  address text,
  notification_settings jsonb not null default '{"attendanceAlerts":true,"feeReminders":true,"testResults":true,"announcements":true,"weeklySummary":false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.institution_members (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.institution_role not null default 'staff',
  full_name text,
  email text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (institution_id, user_id),
  unique (institution_id, id)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  code text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, name),
  unique (institution_id, id)
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  member_id uuid,
  full_name text not null,
  email text,
  phone text,
  primary_subject_id uuid,
  status text not null default 'active' check (status in ('active','inactive')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, member_id) references public.institution_members(institution_id, id) on delete restrict,
  foreign key (institution_id, primary_subject_id) references public.subjects(institution_id, id) on delete restrict
);

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  course text not null,
  subject_id uuid,
  teacher_id uuid,
  schedule jsonb not null default '{}'::jsonb,
  capacity integer not null default 20 check (capacity between 1 and 300),
  status text not null default 'active' check (status in ('active','archived')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, subject_id) references public.subjects(institution_id, id) on delete restrict,
  foreign key (institution_id, teacher_id) references public.teachers(institution_id, id) on delete restrict
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  admission_no text not null,
  full_name text not null,
  grade text not null,
  batch_id uuid,
  primary_guardian_name text,
  primary_guardian_phone text,
  primary_guardian_email text,
  email text,
  status public.student_status not null default 'active',
  joined_on date not null default current_date,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, admission_no),
  unique (institution_id, id),
  foreign key (institution_id, batch_id) references public.batches(institution_id, id) on delete restrict
);

create table if not exists public.guardian_contacts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  relationship text,
  preferred_channel text not null default 'whatsapp' check (preferred_channel in ('whatsapp','sms','email','phone')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id)
);

create table if not exists public.student_guardians (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null,
  guardian_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (institution_id, student_id, guardian_id),
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade,
  foreign key (institution_id, guardian_id) references public.guardian_contacts(institution_id, id) on delete cascade
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null,
  batch_id uuid not null,
  starts_on date not null default current_date,
  ends_on date,
  status text not null default 'active' check (status in ('active','completed','withdrawn')),
  fee_plan_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade,
  foreign key (institution_id, batch_id) references public.batches(institution_id, id) on delete restrict
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null,
  batch_id uuid not null,
  attendance_date date not null,
  status public.attendance_status not null,
  marked_by uuid references auth.users(id) on delete set null,
  notes text,
  marked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, batch_id, student_id, attendance_date),
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade,
  foreign key (institution_id, batch_id) references public.batches(institution_id, id) on delete cascade
);

create table if not exists public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'INR',
  frequency text not null default 'monthly' check (frequency in ('monthly','quarterly','term','annual','one_time','custom')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id)
);

create table if not exists public.fee_installments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  fee_plan_id uuid,
  student_id uuid not null,
  label text not null,
  amount_minor bigint not null check (amount_minor > 0),
  paid_minor bigint not null default 0 check (paid_minor >= 0),
  due_on date not null,
  status text not null default 'due' check (status in ('paid','partial','due','overdue')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, fee_plan_id) references public.fee_plans(institution_id, id) on delete restrict,
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade,
  check (paid_minor <= amount_minor)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  fee_installment_id uuid,
  student_id uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'INR',
  paid_at timestamptz,
  method text not null,
  provider text,
  provider_payment_id text,
  receipt_no text not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  recorded_by uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  unique (institution_id, receipt_no),
  foreign key (institution_id, fee_installment_id) references public.fee_installments(institution_id, id) on delete restrict,
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade
);
create unique index if not exists payments_provider_payment_unique on public.payments(provider, provider_payment_id) where provider_payment_id is not null;

create table if not exists public.payment_links (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null,
  fee_installment_id uuid,
  provider text not null check (provider in ('razorpay','upi')),
  provider_link_id text,
  url text,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'INR',
  status text not null default 'pending' check (status in ('pending','paid','failed','expired')),
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade,
foreign key (institution_id, fee_installment_id) references public.fee_installments(institution_id, id) on delete restrict
);
create unique index if not exists payment_links_provider_id_unique on public.payment_links(provider, provider_link_id) where provider_link_id is not null;

create table if not exists public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  category text not null check (category in ('attendance','fees','academics','announcement')),
  body text not null,
  is_active boolean not null default true,
  meta_template_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id)
);

create table if not exists public.notification_queue (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid,
  guardian_id uuid,
  channel text not null default 'whatsapp' check (channel in ('whatsapp','email','sms')),
  template_id uuid,
  destination text not null,
  rendered_body text not null,
  status text not null default 'previewed' check (status in ('previewed','queued','sending','sent','delivered','failed','cancelled','unknown')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  error_message text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete restrict,
  foreign key (institution_id, guardian_id) references public.guardian_contacts(institution_id, id) on delete restrict,
  foreign key (institution_id, template_id) references public.notification_templates(institution_id, id) on delete restrict
);

create table if not exists public.communication_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid,
  channel text not null,
  direction text not null check (direction in ('outbound','inbound')),
  body text not null,
  status text not null,
  provider_message_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
foreign key (institution_id, student_id) references public.students(institution_id, id) on delete restrict
);

create table if not exists public.syllabus_topics (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id uuid not null,
  batch_id uuid,
  title text not null,
  position integer not null default 0,
  progress integer not null default 0 check (progress between 0 and 100),
  status text not null default 'not_started' check (status in ('not_started','in_progress','complete')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, subject_id) references public.subjects(institution_id, id) on delete cascade,
  foreign key (institution_id, batch_id) references public.batches(institution_id, id) on delete cascade
);

create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  subject_id uuid,
  batch_id uuid not null,
  test_date date not null,
  total_marks numeric(8,2) not null check (total_marks > 0),
  status text not null default 'upcoming' check (status in ('upcoming','marks_due','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id),
  foreign key (institution_id, subject_id) references public.subjects(institution_id, id) on delete restrict,
  foreign key (institution_id, batch_id) references public.batches(institution_id, id) on delete cascade
);

create table if not exists public.marks (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  test_id uuid not null,
  student_id uuid not null,
  score numeric(8,2),
  feedback text,
  entered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, test_id, student_id),
  foreign key (institution_id, test_id) references public.tests(institution_id, id) on delete cascade,
  foreign key (institution_id, student_id) references public.students(institution_id, id) on delete cascade
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  title text not null,
  body text not null,
  audience text not null,
  status text not null default 'draft' check (status in ('draft','queued','sent')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, id)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.webhook_event_receipts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

-- Tenant helpers are SECURITY DEFINER so RLS does not recurse through membership lookups.
create or replace function public.user_has_institution_access(p_institution_id uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.institution_members m
    where m.institution_id = p_institution_id and m.user_id = auth.uid() and m.is_active = true
  );
$$;

create or replace function public.user_has_role(p_institution_id uuid, p_roles public.institution_role[])
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.institution_members m
    where m.institution_id = p_institution_id and m.user_id = auth.uid() and m.is_active = true and m.role = any(p_roles)
  );
$$;

create or replace function public.user_can_teach_batch(p_institution_id uuid, p_batch_id uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.institution_members m
    join public.teachers t on t.institution_id = m.institution_id and t.member_id = m.id
    join public.batches b on b.institution_id = t.institution_id and b.teacher_id = t.id
    where m.institution_id = p_institution_id and m.user_id = auth.uid() and m.is_active = true and m.role = 'teacher' and b.id = p_batch_id and b.status = 'active'
  );
$$;

create or replace function public.user_can_access_student(p_institution_id uuid, p_student_id uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select public.user_has_role(p_institution_id, array['owner','admin','staff','accountant']::public.institution_role[])
    or exists (
      select 1 from public.students s
      where s.institution_id = p_institution_id and s.id = p_student_id and s.batch_id is not null
        and public.user_can_teach_batch(p_institution_id, s.batch_id)
    );
$$;

-- A single authenticated user becomes the owner through this guarded bootstrap function.
create or replace function public.bootstrap_institution(p_name text, p_timezone text default 'Asia/Kolkata', p_currency text default 'INR', p_city text default null)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_slug text;
  v_email text;
  v_full_name text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'Institution name is required'; end if;
  if p_currency !~ '^[A-Z]{3}$' then raise exception 'Currency must be a three-letter ISO code'; end if;
  v_slug := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug) || '-' || substr(v_id::text, 1, 8);
  v_email := auth.jwt() ->> 'email';
  v_full_name := coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() -> 'user_metadata' ->> 'name');
  insert into public.institutions(id, name, slug, city, timezone, currency) values (v_id, trim(p_name), v_slug, nullif(trim(p_city),''), p_timezone, p_currency);
  insert into public.institution_members(institution_id, user_id, role, full_name, email) values (v_id, v_user, 'owner', v_full_name, v_email);
  insert into public.audit_logs(institution_id, actor_id, action, entity_type, entity_id, metadata) values (v_id, v_user, 'institution.created', 'institution', v_id, jsonb_build_object('source','onboarding'));
  return v_id;
end;
$$;

-- Explicitly scope student-entered payments. The DB locks and caps the ledger balance atomically.
create or replace function public.record_manual_payment(
  p_institution_id uuid,
  p_student_id uuid,
  p_installment_id uuid,
  p_amount_minor bigint,
  p_method text,
  p_reference text default null
) returns uuid language plpgsql security definer set search_path = public, auth as $$
declare
  v_user uuid := auth.uid();
  v_installment public.fee_installments%rowtype;
  v_payment_id uuid := gen_random_uuid();
  v_receipt text;
  v_new_paid bigint;
  v_status text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not public.user_has_role(p_institution_id, array['owner','admin','accountant','staff']::public.institution_role[]) then raise exception 'Insufficient role'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 then raise exception 'Payment amount must be positive'; end if;
  if p_method not in ('UPI','Cash','Bank transfer','Card') then raise exception 'Unsupported payment method'; end if;
  select * into v_installment from public.fee_installments
    where institution_id = p_institution_id and id = p_installment_id and student_id = p_student_id for update;
  if not found then raise exception 'Fee installment not found for this student'; end if;
  if p_amount_minor > v_installment.amount_minor - v_installment.paid_minor then raise exception 'Payment exceeds the remaining balance'; end if;
  v_new_paid := v_installment.paid_minor + p_amount_minor;
  v_status := case when v_new_paid = v_installment.amount_minor then 'paid' else 'partial' end;
  v_receipt := coalesce(nullif(trim(p_reference),''), 'CP-' || upper(substr(replace(v_payment_id::text,'-',''), 1, 10)));
  insert into public.payments(id, institution_id, fee_installment_id, student_id, amount_minor, currency, paid_at, method, provider, receipt_no, status, recorded_by, notes)
  values (v_payment_id, p_institution_id, p_installment_id, p_student_id, p_amount_minor, 'INR', now(), p_method, 'manual', v_receipt, 'paid', v_user, nullif(trim(p_reference),''));
  update public.fee_installments set paid_minor = v_new_paid, status = v_status, updated_at = now() where institution_id = p_institution_id and id = p_installment_id;
  insert into public.audit_logs(institution_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_institution_id, v_user, 'payment.recorded', 'payment', v_payment_id, jsonb_build_object('student_id',p_student_id,'installment_id',p_installment_id,'amount_minor',p_amount_minor,'method',p_method));
  return v_payment_id;
end;
$$;

-- Only the server-side, signature-verified Razorpay webhook calls this idempotent function.
create or replace function public.process_razorpay_webhook(
  p_event_id text,
  p_event_type text,
  p_provider_link_id text,
  p_provider_payment_id text,
  p_amount_minor bigint,
  p_currency text,
  p_paid_at timestamptz,
  p_payload jsonb
) returns boolean language plpgsql security definer set search_path = public, auth as $$
declare
  v_link public.payment_links%rowtype;
  v_receipt_id uuid;
  v_payment_id uuid := gen_random_uuid();
  v_receipt text;
  v_inserted integer := 0;
  v_paid bigint;
  v_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_event_id is null or p_provider_link_id is null then raise exception 'Missing provider identifiers'; end if;
  select * into v_link from public.payment_links where provider = 'razorpay' and provider_link_id = p_provider_link_id for update;
  if not found then return false; end if;
  insert into public.webhook_event_receipts(institution_id, provider, provider_event_id, event_type, payload, processed_at)
  values (v_link.institution_id, 'razorpay', p_event_id, p_event_type, coalesce(p_payload,'{}'::jsonb), now())
  on conflict (provider, provider_event_id) do nothing returning id into v_receipt_id;
  if v_receipt_id is null then return true; end if;

  if p_event_type in ('payment_link.paid','payment.captured') and p_provider_payment_id is not null and p_amount_minor > 0 then
    v_receipt := 'RZ-' || upper(substr(regexp_replace(p_provider_payment_id,'[^A-Za-z0-9]','','g'), greatest(length(regexp_replace(p_provider_payment_id,'[^A-Za-z0-9]','','g')) - 9,1), 10));
    insert into public.payments(id, institution_id, fee_installment_id, student_id, amount_minor, currency, paid_at, method, provider, provider_payment_id, receipt_no, status, notes)
    values (v_payment_id, v_link.institution_id, v_link.fee_installment_id, v_link.student_id, p_amount_minor, coalesce(p_currency,'INR'), coalesce(p_paid_at,now()), 'Razorpay', 'razorpay', p_provider_payment_id, v_receipt, 'paid', 'Verified Razorpay webhook')
    on conflict (provider, provider_payment_id) where provider_payment_id is not null do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted > 0 and v_link.fee_installment_id is not null then
      select paid_minor + p_amount_minor, case when paid_minor + p_amount_minor >= amount_minor then 'paid' else 'partial' end
        into v_paid, v_status from public.fee_installments
        where institution_id = v_link.institution_id and id = v_link.fee_installment_id for update;
      update public.fee_installments set paid_minor = least(amount_minor, v_paid), status = v_status, updated_at = now()
        where institution_id = v_link.institution_id and id = v_link.fee_installment_id;
    end if;
    update public.payment_links set status = 'paid', updated_at = now() where id = v_link.id;
    insert into public.audit_logs(institution_id, action, entity_type, entity_id, metadata)
      values (v_link.institution_id, 'payment.webhook_verified', 'payment_link', v_link.id, jsonb_build_object('provider_payment_id',p_provider_payment_id,'amount_minor',p_amount_minor));
  end if;
  return true;
end;
$$;

-- Every tenant table has RLS turned on. Policies below are deliberately role-scoped.
do $$ declare t text; begin
  foreach t in array array['institution_members','subjects','teachers','batches','students','guardian_contacts','student_guardians','enrollments','attendance','fee_plans','fee_installments','payments','payment_links','notification_templates','notification_queue','communication_logs','syllabus_topics','tests','marks','announcements','audit_logs','webhook_event_receipts'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  alter table public.institutions enable row level security;
end $$;

create policy institutions_read_member on public.institutions for select to authenticated using (public.user_has_institution_access(id));
create policy institutions_update_managers on public.institutions for update to authenticated using (public.user_has_role(id, array['owner','admin']::public.institution_role[])) with check (public.user_has_role(id, array['owner','admin']::public.institution_role[]));

create policy members_read_self_or_manager on public.institution_members for select to authenticated using (user_id = auth.uid() or public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));
create policy members_insert_manager on public.institution_members for insert to authenticated with check (
  public.user_has_role(institution_id, array['owner']::public.institution_role[])
  or (public.user_has_role(institution_id, array['admin']::public.institution_role[]) and role in ('teacher','accountant','staff'))
);
create policy members_update_manager on public.institution_members for update to authenticated
  using (
    public.user_has_role(institution_id, array['owner']::public.institution_role[])
    or (public.user_has_role(institution_id, array['admin']::public.institution_role[]) and role in ('teacher','accountant','staff'))
  )
  with check (
    public.user_has_role(institution_id, array['owner']::public.institution_role[])
    or (public.user_has_role(institution_id, array['admin']::public.institution_role[]) and role in ('teacher','accountant','staff'))
  );
create policy members_delete_owner on public.institution_members for delete to authenticated using (public.user_has_role(institution_id, array['owner']::public.institution_role[]));

create policy subjects_read_member on public.subjects for select to authenticated using (public.user_has_institution_access(institution_id));
create policy subjects_write_manager on public.subjects for all to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));

create policy teachers_read_member on public.teachers for select to authenticated using (public.user_has_institution_access(institution_id));
create policy teachers_write_manager on public.teachers for all to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));

create policy batches_read_member on public.batches for select to authenticated using (public.user_has_institution_access(institution_id));
create policy batches_insert_manager_staff on public.batches for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy batches_update_manager_staff on public.batches for update to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy batches_delete_manager on public.batches for delete to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));

create policy students_read_scoped on public.students for select to authenticated using (public.user_can_access_student(institution_id,id));
create policy students_insert_staff on public.students for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy students_update_staff on public.students for update to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy students_delete_manager on public.students for delete to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));

create policy guardians_read_scoped on public.guardian_contacts for select to authenticated using (
  public.user_has_role(institution_id, array['owner','admin','staff','accountant']::public.institution_role[])
  or exists (select 1 from public.student_guardians sg where sg.institution_id = guardian_contacts.institution_id and sg.guardian_id = guardian_contacts.id and public.user_can_access_student(sg.institution_id,sg.student_id))
);
create policy guardians_write_staff on public.guardian_contacts for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));

create policy student_guardians_read_scoped on public.student_guardians for select to authenticated using (public.user_can_access_student(institution_id,student_id));
create policy student_guardians_write_staff on public.student_guardians for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));

create policy enrollments_read_scoped on public.enrollments for select to authenticated using (public.user_can_access_student(institution_id,student_id));
create policy enrollments_write_staff on public.enrollments for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));

create policy attendance_read_scoped on public.attendance for select to authenticated using (
  public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id)
);
create policy attendance_insert_scoped on public.attendance for insert to authenticated with check (
  public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id)
);
create policy attendance_update_scoped on public.attendance for update to authenticated using (
  public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id)
) with check (
  public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id)
);
create policy attendance_delete_manager on public.attendance for delete to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));

create policy fee_plans_read_finance on public.fee_plans for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff','accountant']::public.institution_role[]));
create policy fee_plans_write_finance on public.fee_plans for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy installments_read_finance on public.fee_installments for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff','accountant']::public.institution_role[]));
create policy installments_insert_finance on public.fee_installments for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy installments_update_finance on public.fee_installments for update to authenticated using (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy payments_read_finance on public.payments for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff','accountant']::public.institution_role[]));
create policy payments_insert_finance on public.payments for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy payments_update_finance on public.payments for update to authenticated using (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy payment_links_read_finance on public.payment_links for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy payment_links_insert_finance on public.payment_links for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));
create policy payment_links_update_finance on public.payment_links for update to authenticated using (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','accountant']::public.institution_role[]));

create policy templates_read_ops on public.notification_templates for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy templates_write_ops on public.notification_templates for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy queue_read_ops on public.notification_queue for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy queue_write_ops on public.notification_queue for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy communication_read_ops on public.communication_logs for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy communication_insert_ops on public.communication_logs for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));

create policy syllabus_read_scoped on public.syllabus_topics for select to authenticated using (public.user_has_institution_access(institution_id));
create policy syllabus_insert_manager on public.syllabus_topics for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));
create policy syllabus_update_scoped on public.syllabus_topics for update to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or (batch_id is not null and public.user_can_teach_batch(institution_id,batch_id))) with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or (batch_id is not null and public.user_can_teach_batch(institution_id,batch_id)));

create policy tests_read_scoped on public.tests for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id));
create policy tests_insert_scoped on public.tests for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id));
create policy tests_update_scoped on public.tests for update to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id)) with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or public.user_can_teach_batch(institution_id,batch_id));
create policy marks_read_scoped on public.marks for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]) or exists (select 1 from public.tests t where t.institution_id = marks.institution_id and t.id = marks.test_id and public.user_can_teach_batch(t.institution_id,t.batch_id)));
create policy marks_insert_scoped on public.marks for insert to authenticated with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or exists (select 1 from public.tests t where t.institution_id = marks.institution_id and t.id = marks.test_id and public.user_can_teach_batch(t.institution_id,t.batch_id)));
create policy marks_update_scoped on public.marks for update to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or exists (select 1 from public.tests t where t.institution_id = marks.institution_id and t.id = marks.test_id and public.user_can_teach_batch(t.institution_id,t.batch_id))) with check (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]) or exists (select 1 from public.tests t where t.institution_id = marks.institution_id and t.id = marks.test_id and public.user_can_teach_batch(t.institution_id,t.batch_id)));

create policy announcements_read_ops on public.announcements for select to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff','teacher']::public.institution_role[]));
create policy announcements_write_ops on public.announcements for all to authenticated using (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[])) with check (public.user_has_role(institution_id, array['owner','admin','staff']::public.institution_role[]));
create policy audit_read_admin on public.audit_logs for select to authenticated using (public.user_has_role(institution_id, array['owner','admin']::public.institution_role[]));
-- No authenticated policy on webhook_event_receipts. Only the server-side service role bypasses RLS.

-- Updated-at maintenance.
create trigger institutions_set_updated_at before update on public.institutions for each row execute function public.set_updated_at();
create trigger subjects_set_updated_at before update on public.subjects for each row execute function public.set_updated_at();
create trigger teachers_set_updated_at before update on public.teachers for each row execute function public.set_updated_at();
create trigger batches_set_updated_at before update on public.batches for each row execute function public.set_updated_at();
create trigger students_set_updated_at before update on public.students for each row execute function public.set_updated_at();
create trigger guardian_contacts_set_updated_at before update on public.guardian_contacts for each row execute function public.set_updated_at();
create trigger enrollments_set_updated_at before update on public.enrollments for each row execute function public.set_updated_at();
create trigger attendance_set_updated_at before update on public.attendance for each row execute function public.set_updated_at();
create trigger fee_plans_set_updated_at before update on public.fee_plans for each row execute function public.set_updated_at();
create trigger fee_installments_set_updated_at before update on public.fee_installments for each row execute function public.set_updated_at();
create trigger payments_set_updated_at before update on public.payments for each row execute function public.set_updated_at();
create trigger payment_links_set_updated_at before update on public.payment_links for each row execute function public.set_updated_at();
create trigger notification_templates_set_updated_at before update on public.notification_templates for each row execute function public.set_updated_at();
create trigger notification_queue_set_updated_at before update on public.notification_queue for each row execute function public.set_updated_at();
create trigger syllabus_topics_set_updated_at before update on public.syllabus_topics for each row execute function public.set_updated_at();
create trigger tests_set_updated_at before update on public.tests for each row execute function public.set_updated_at();
create trigger marks_set_updated_at before update on public.marks for each row execute function public.set_updated_at();
create trigger announcements_set_updated_at before update on public.announcements for each row execute function public.set_updated_at();

create index if not exists institution_members_user_active_idx on public.institution_members(user_id, is_active);
create index if not exists students_institution_name_idx on public.students(institution_id, full_name) where archived_at is null;
create index if not exists students_institution_batch_idx on public.students(institution_id, batch_id) where archived_at is null;
create index if not exists attendance_institution_date_idx on public.attendance(institution_id, attendance_date desc);
create index if not exists installments_institution_due_idx on public.fee_installments(institution_id, due_on);
create index if not exists payments_institution_paid_idx on public.payments(institution_id, paid_at desc);
create index if not exists notification_queue_institution_created_idx on public.notification_queue(institution_id, created_at desc);
create index if not exists tests_institution_date_idx on public.tests(institution_id, test_date);
create index if not exists marks_institution_test_idx on public.marks(institution_id, test_id);
create index if not exists audit_logs_institution_created_idx on public.audit_logs(institution_id, created_at desc);
