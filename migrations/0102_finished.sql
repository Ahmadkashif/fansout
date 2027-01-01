-- When a record was first finished: a room signed as dry, a report sent or shared by link, a job closed.
-- The mark covers what the record held at that moment, and it stays when somebody opens the record again. Only an owner can delete what has it.
-- An old log that somebody pastes in was not finished here, so a wrong import can still be taken out.
alter table job add column finished_at text;
alter table room add column finished_at text;
alter table spot add column finished_at text;
alter table reading add column finished_at text;
alter table air add column finished_at text;
alter table machine add column finished_at text;
alter table off_time add column finished_at text;
alter table report add column finished_at text;

-- what a finished room holds, and the job that holds it
create trigger room_finished after update of finished_at on room when new.finished_at is not null begin
  update job set finished_at = new.finished_at where id = new.job_id and finished_at is null;
  update spot set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where room_id = new.id and finished_at is null;
  update reading set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where finished_at is null and spot_id in (select id from spot where room_id = new.id);
  update air set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where room_id = new.id and finished_at is null;
  update machine set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where room_id = new.id and finished_at is null;
  update off_time set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where room_id = new.id and finished_at is null;
end;
create trigger room_signed after update of dry_at on room when new.dry_at is not null begin
  update room set finished_at = coalesce(finished_at, new.dry_at) where id = new.id;
end;
create trigger job_closed after update of closed on job when new.closed = 1 and (old.closed = 0 or new.imported = 0) begin
  update job set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
  update room set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where job_id = new.id;
end;
create trigger report_finished after update of finished_at on report when new.finished_at is not null begin
  update job set finished_at = coalesce(finished_at, new.finished_at) where id = new.job_id;
  update room set finished_at = coalesce(finished_at, new.finished_at) where job_id = new.job_id;
end;
create trigger report_sent after update of sent_at on report when new.sent_at is not null begin
  update report set finished_at = coalesce(finished_at, new.sent_at) where id = new.id;
end;
create trigger report_linked after insert on share when new.kind = 'report' begin
  update report set finished_at = coalesce(finished_at, new.created_at) where id = new.record_id;
end;

-- records from before this change
update room set dry_at = dry_at where dry_at is not null;
update report set sent_at = sent_at where sent_at is not null;
update report set finished_at = created_at where finished_at is null and id in (select record_id from share where kind = 'report');
update job set closed = 1 where closed = 1 and imported = 0;
