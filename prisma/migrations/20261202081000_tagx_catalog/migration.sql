CREATE FUNCTION pg_temp.tagx_category(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE $1 WHEN 'Photography' THEN 'Photographer' WHEN 'Videography' THEN 'Videographer'
    WHEN 'Editing' THEN 'Video Editor' WHEN 'Design' THEN 'Graphic / UI Designer'
    WHEN 'Reels' THEN 'Content Creator' ELSE $1 END
$$;
UPDATE "Service" SET category = pg_temp.tagx_category(category);
UPDATE "CreatorProfile" SET categories = ARRAY(SELECT pg_temp.tagx_category(x) FROM unnest(categories) x);
UPDATE "ClientProfile" SET interests = ARRAY(SELECT pg_temp.tagx_category(x) FROM unnest(interests) x);
INSERT INTO "PlatformSetting" ("key","value","updatedAt") VALUES
('categories','["Photographer","Videographer","Cinematographer","Video Editor","Artist / Illustrator","Makeup Artist","Graphic / UI Designer","Musician","DJ","Drone Operator","Event Host / Anchor","Content Creator"]',CURRENT_TIMESTAMP),
('eventTypes','["Wedding","Pre-wedding","Birthday","Corporate Event","College Fest","Product Shoot","Brand Campaign","Concert / Live Show","Real Estate","Portrait / Personal","Social Media Content","Other"]',CURRENT_TIMESTAMP),
('styleTags','["Candid","Traditional","Cinematic","Documentary","Minimal","Editorial","Vintage","Bold / Colourful","Fine Art","Drone Aerial"]',CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value","updatedAt"=CURRENT_TIMESTAMP;
