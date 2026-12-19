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