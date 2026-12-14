-- CreateTable
CREATE TABLE `RewardClaim` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `source` ENUM('VIDEO', 'INSTAGRAM', 'PREMIUM') NOT NULL,
    `claimDay` DATE NOT NULL,
    `premiumStatus` ENUM('PENDING') NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `RewardClaim_userId_source_claimDay_key`(`userId`, `source`, `claimDay`),
    INDEX `RewardClaim_userId_claimDay_idx`(`userId`, `claimDay`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RewardClaim` ADD CONSTRAINT `RewardClaim_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
