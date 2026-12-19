-- Run this once in Supabase: SQL Editor > New query > paste > Run

create table if not exists invoice_counter (
  id      int primary key default 1 check (id = 1),
  next_no int not null default 1          -- change to start from another number
);
insert into invoice_counter (id, next_no) values (1, 1) on conflict do nothing;

create table if not exists tickets (
  id               bigint generated always as identity primary key,
  invoice_no       text not null,          -- shared by the 3 tickets of one purchase
  date_of_sale     text not null,          -- DD/MM/YYYY, exactly as printed on the ticket
  ticket_type      text not null,
  gst              boolean not null,
  price            numeric not null,
  discounted_price numeric not null,
  day              text not null,          -- ONE / TWO
  event_date       date not null,
  event_time       text not null,          -- HH:MM (24h)
  row_no           text not null,
  seat_no          text not null,
  generated_at     timestamptz not null default now()
);
-- QR / entry check (safe to re-run; also upgrades a table made by an earlier version of this file)
alter table tickets add column if not exists token text unique;   -- random, printed in the QR
alter table tickets add column if not exists status text not null default 'pending'
  check (status in ('pending', 'accepted', 'rejected'));
alter table tickets add column if not exists scanned_at timestamptz;
alter table tickets drop constraint if exists tickets_invoice_no_key;   -- one invoice number now covers 3 tickets
create index if not exists tickets_invoice_idx on tickets (invoice_no);
create index if not exists tickets_seat_idx on tickets (day, row_no, seat_no);

-- Only the server (service role key) may touch these tables.
alter table invoice_counter enable row level security;
alter table tickets enable row level security;

-- Issues one ticket atomically: checks the seat, takes the next invoice number, saves the row.
-- If anything fails the whole thing rolls back, so invoice numbers never skip or repeat.
drop function if exists issue_ticket(text,int,text,boolean,numeric,numeric,text,date,text,text,text,text,boolean);

create or replace function issue_ticket(
  p_prefix text, p_digits int,
  p_type text, p_gst boolean, p_price numeric, p_discounted numeric,
  p_day text, p_event_date date, p_event_time text,
  p_row text, p_seat text, p_sale_date text, p_allow_dup boolean, p_token text
) returns tickets
language plpgsql as $$
declare
  n int;
  taken text;
  rec tickets;
begin
  perform pg_advisory_xact_lock(hashtext(p_day || '|' || p_row || '|' || p_seat));

  if not p_allow_dup then
    select invoice_no into taken from tickets
     where day = p_day and upper(row_no) = upper(p_row) and upper(seat_no) = upper(p_seat)
     limit 1;
    if taken is not null then
      raise exception 'SEAT_TAKEN:%', taken;
    end if;
  end if;

  update invoice_counter set next_no = next_no + 1 where id = 1 returning next_no - 1 into n;

  insert into tickets (invoice_no, date_of_sale, ticket_type, gst, price, discounted_price,
                       day, event_date, event_time, row_no, seat_no, token)
  values (p_prefix || lpad(n::text, p_digits, '0'), p_sale_date, p_type, p_gst, p_price, p_discounted,
          p_day, p_event_date, p_event_time, p_row, p_seat, p_token)
  returning * into rec;

  return rec;
end $$;

revoke execute on function issue_ticket(text,int,text,boolean,numeric,numeric,text,date,text,text,text,text,boolean,text)
  from public, anon, authenticated;

grant usage on schema public to service_role;
grant all on table public.tickets, public.invoice_counter to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function issue_ticket(text,int,text,boolean,numeric,numeric,text,date,text,text,text,text,boolean,text) to service_role;

-- Venue plan + seat status. Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.
-- Also makes every ticket take its own invoice number, and stops a marked seat being sold by accident.

-- Venue plan + seat status. Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.
-- Also makes every ticket take its own invoice number, and stops a marked seat being sold by accident.

-- One key per physical seat: row + seat without spaces, upper case.  "Sofa 18" / "1"  ->  SOFA18-1,   "c" / "12" -> C-12
create or replace function venue_seat_key(p_row text, p_seat text) returns text
language sql immutable as $$
  select upper(regexp_replace(p_row, '\s+', '', 'g')) || '-' || upper(regexp_replace(p_seat, '\s+', '', 'g'))
$$;

-- Seats the admin has marked by hand. A seat with no row here and no ticket is available.
create table if not exists seat_marks (
  seat_key   text primary key,
  state      text not null check (state in ('booked', 'reserved', 'blocked')),
  note       text,
  updated_at timestamptz not null default now(),
  expires_at timestamptz                      -- only for 'blocked': the hold lapses by itself after 48 hours
);
-- (for databases that ran an earlier version of this file)
alter table seat_marks add column if not exists expires_at timestamptz;
alter table seat_marks drop constraint if exists seat_marks_state_check;
alter table seat_marks add constraint seat_marks_state_check check (state in ('booked', 'reserved', 'blocked'));
alter table seat_marks enable row level security;
grant all on table seat_marks to service_role;

-- What the public website may see: seat key + state only (no names, invoices or tokens). Called by the server (/api/public/venue).
-- A seat with an issued ticket is always 'booked'; otherwise the admin's mark applies. A block (48 h hold) counts only until it expires,
-- after which the seat is simply available again.
create or replace function venue_seats() returns table (seat_key text, state text)
language sql stable security definer set search_path = public as $$
  select venue_seat_key(t.row_no, t.seat_no), 'booked'::text from tickets t group by 1
  union all
  select m.seat_key, m.state from seat_marks m
   where (m.state <> 'blocked' or m.expires_at > now())
     and not exists (select 1 from tickets t where venue_seat_key(t.row_no, t.seat_no) = m.seat_key)
$$;
revoke all on function venue_seats() from public, anon, authenticated;
grant execute on function venue_seats() to service_role;

-- Issues the 3 tickets of one purchase atomically, each with its own consecutive invoice number.
create or replace function issue_tickets(
  p_prefix text, p_digits int,
  p_type text, p_gst boolean, p_price numeric, p_discounted numeric,
  p_sessions jsonb, p_row text, p_seat text, p_sale_date text, p_allow_dup boolean, p_tokens text[]
) returns setof tickets
language plpgsql as $$
declare
  n int;
  taken text;
  inv text;
  s jsonb;
  marked text;
  i int := 0;
  rec tickets;
begin
  perform pg_advisory_xact_lock(hashtext(p_row || '|' || p_seat));

  if not p_allow_dup then
    select invoice_no into taken from tickets
     where day in (select x->>'day' from jsonb_array_elements(p_sessions) x)
       and venue_seat_key(row_no, seat_no) = venue_seat_key(p_row, p_seat)
     limit 1;
    if taken is not null then
      raise exception 'SEAT_TAKEN:%', taken;
    end if;
    select state into marked from seat_marks where seat_key = venue_seat_key(p_row, p_seat) and state in ('booked', 'reserved');
    if marked is not null then  -- a block is a hold for the buyer, so issuing the ticket is allowed
      raise exception 'SEAT_MARKED:%', marked;
    end if;
  end if;

  for s in select * from jsonb_array_elements(p_sessions) loop
    i := i + 1;
    -- every ticket takes its own serial, so one purchase gets consecutive invoices (0001, 0002, 0003)
    update invoice_counter set next_no = next_no + 1 where id = 1 returning next_no - 1 into n;
    inv := p_prefix || lpad(n::text, p_digits, '0');
    insert into tickets (invoice_no, date_of_sale, ticket_type, gst, price, discounted_price,
                         day, event_date, event_time, row_no, seat_no, token)
    values (inv, p_sale_date, p_type, p_gst, p_price, p_discounted,
            s->>'day', (s->>'date')::date, s->>'time', p_row, p_seat, p_tokens[i])
    returning * into rec;
    return next rec;
  end loop;
  delete from seat_marks where seat_key = venue_seat_key(p_row, p_seat);  -- the ticket itself now books the seat
end $$;

revoke execute on function issue_tickets(text,int,text,boolean,numeric,numeric,jsonb,text,text,text,boolean,text[])
  from public, anon, authenticated;
grant execute on function issue_tickets(text,int,text,boolean,numeric,numeric,jsonb,text,text,text,boolean,text[]) to service_role;