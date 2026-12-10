-- Runs once, when the database volume is first initialised (the image's
-- docker-entrypoint-initdb.d/init-scripts). The supabase/postgres image
-- creates these service roles with no usable password; give each the
-- POSTGRES_PASSWORD from selfhost/.env so auth and storage can log in.
\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';
