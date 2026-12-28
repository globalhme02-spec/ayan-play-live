CREATE TABLE `wallet_ledger` (
`id` int AUTO_INCREMENT NOT NULL,
`userId` int NOT NULL,
`entryType` enum('DEBIT','CREDIT','BONUS','ADJUSTMENT','LOCK','UNLOCK') NOT NULL,
`amountPoints` int NOT NULL,
`balanceAfter` int NOT NULL,
`reference` varchar(96) NOT NULL,
`note` varchar(240),
`createdAt` timestamp NOT NULL DEFAULT (now()),
CONSTRAINT `wallet_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `game_rounds` ADD `roundKey` varchar(128);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_rounds_roundKey_unique` ON `game_rounds` (`roundKey`);
--> statement-breakpoint
ALTER TABLE `payment_requests` ADD `fundsLocked` int NOT NULL DEFAULT 0;
