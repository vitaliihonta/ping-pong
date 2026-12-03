ALTER TABLE competitions ADD COLUMN name TEXT NOT NULL DEFAULT '';

UPDATE competitions SET name = 'Competition ' || id;

CREATE TRIGGER competitions_require_name_on_insert
BEFORE INSERT ON competitions
WHEN trim(NEW.name, char(9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288, 65279)) = ''
BEGIN
  SELECT RAISE(ABORT, 'Competition name is required');
END;

CREATE TRIGGER competitions_require_name_on_update
BEFORE UPDATE OF name ON competitions
WHEN trim(NEW.name, char(9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288, 65279)) = ''
BEGIN
  SELECT RAISE(ABORT, 'Competition name is required');
END;

DROP TABLE games;
