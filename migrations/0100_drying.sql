-- The firm: what goes on a report, and how close to the dry standard counts as dry for it.
create table firm (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  timezone text not null default 'America/New_York',
  address text not null default '', phone text not null default '', email text not null default '',
  -- points over the dry standard, in the meter's own numbers; empty until the firm says
  wood real, other real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index firm_one on firm (workspace_id);
create table job (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null, address text not null default '', cause text not null default '',
  wet_on text not null,
  claim text not null default '', insurer text not null default '', adjuster text not null default '', adjuster_email text not null default '',
  note text not null default '', closed integer not null default 0,
  -- came in with an old log
  imported integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_workspace on job (workspace_id, closed, wet_on);
create table room (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  job_id text not null references job(id) on delete cascade,
  seq integer not null, name text not null,
  -- feet
  length real not null default 12, width real not null default 10,
  -- signed off by a person after the last readings
  dry_at text, dry_by text, dry_note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index room_job on room (job_id, seq);
create table spot (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  room_id text not null references room(id) on delete cascade,
  seq integer not null, label text not null, material text not null,
  dry real not null, goal real not null,
  -- where it is in the room, 0 to 1
  x real not null default 0.5, y real not null default 0.5,
  -- cut out or no longer measured, with the reason
  gone text, gone_by text, gone_at text,
  -- what its readings teach: the rate, how sure, hours until it read dry, and the last reading behind them
  rate_x real, rate_v real, took real, last_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index spot_room on spot (room_id, seq);
create index spot_workspace on spot (workspace_id, last_at);
create table reading (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  spot_id text not null references spot(id) on delete cascade,
  at text not null, value real not null, by_name text not null default '',
  -- made on the phone, so that a reading sent twice is kept once
  key text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, key)
);
create index reading_spot on reading (spot_id, at);
-- Air in the room. For the record only: no forecast reads it.
create table air (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  room_id text not null references room(id) on delete cascade,
  at text not null, temp real not null, rh real not null, by_name text not null default '',
  key text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, key)
);
create index air_room on air (room_id, at);
-- One machine's stay in one room.
create table machine (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  room_id text not null references room(id) on delete cascade,
  kind text not null, label text not null default '',
  in_at text not null, in_by text not null default '',
  out_at text, out_why text, out_note text not null default '', out_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index machine_room on machine (room_id, in_at);
create index machine_workspace on machine (workspace_id, out_at);
-- What was said on a day, after that day's reading.
create table said (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  spot_id text not null references spot(id) on delete cascade,
  on_day text not null, at text not null, n integer not null,
  -- moments; empty when it will probably not get there
  mid text, low text, high text,
  stalled integer not null default 0,
  -- the two simple guesses, for the score
  drop_ text, usual text,
  later integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (spot_id, on_day)
);
create index said_workspace on said (workspace_id, on_day);
create table report (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  job_id text not null references job(id) on delete cascade,
  number integer not null, state text not null default 'open',
  -- what the adjuster sees, frozen
  shown text not null,
  made_by text not null, sent_to text, sent_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, number)
);
create index report_job on report (job_id, number);
create table question (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  name text not null, text text not null,
  reply text, reply_by text, reply_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index question_report on question (report_id, created_at);
create index question_workspace on question (workspace_id, reply_at);
