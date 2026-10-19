-- Every token carries the version of its account's password ("ver" claim). Changing or resetting
-- the password adds 1, so every token issued before stops working at once.
alter table app_users add column token_version integer default 0 not null;
