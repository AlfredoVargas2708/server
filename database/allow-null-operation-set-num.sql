-- Apply before deploying the application change.
ALTER TABLE operations ALTER COLUMN set_num DROP NOT NULL;
