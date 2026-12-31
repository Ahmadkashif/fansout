-- Hours when the machines of a room were off. They don't count as drying time.
create table off_time (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  room_id text not null references room(id) on delete cascade,
  from_at text not null, to_at text not null,
  note text not null default '', by_name text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index off_time_room on off_time (room_id, from_at);
create index off_time_workspace on off_time (workspace_id, from_at);
-- The chance, as said that day, that the spot never gets there.
alter table said add column never real not null default 0;
-- 1: it stopped falling all at once, so ask whether the machines were off. 2: somebody answered that they ran.
alter table said add column ask integer not null default 0;
