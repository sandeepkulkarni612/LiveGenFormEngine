BEGIN;

ALTER TABLE livegen.client
    ADD COLUMN IF NOT EXISTS tutorial_video_path TEXT;

ALTER TABLE livegen.client
    ALTER COLUMN tutorial_video_path
    SET DEFAULT '/mnt/db_files/video_tutorial/';

UPDATE livegen.client
SET tutorial_video_path = '/mnt/db_files/video_tutorial/'
WHERE tutorial_video_path IS DISTINCT FROM '/mnt/db_files/video_tutorial/';

ALTER TABLE livegen.client
    ALTER COLUMN tutorial_video_path SET NOT NULL;

COMMIT;
