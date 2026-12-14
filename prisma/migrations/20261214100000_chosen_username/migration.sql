-- Preserve existing accounts by turning their generated public names into handles.
ALTER TABLE `User` ADD COLUMN `username` VARCHAR(20) NULL;

UPDATE `User`
SET `username` = LOWER(REPLACE(`displayName`, ' ', '_'));

ALTER TABLE `User` MODIFY `username` VARCHAR(20) NOT NULL;
CREATE UNIQUE INDEX `User_username_key` ON `User`(`username`);
ALTER TABLE `User` DROP COLUMN `displayName`;
