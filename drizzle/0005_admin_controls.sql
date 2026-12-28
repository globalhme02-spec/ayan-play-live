CREATE TABLE `admin_audit_log` (
`id` int AUTO_INCREMENT NOT NULL,
`actorUserId` int NOT NULL,
`targetUserId` int NOT NULL,
`action` enum('USER_SUSPENDED','USER_UNSUSPENDED','BALANCE_ADJUSTED','ACCOUNT_RESET') NOT NULL,
`amountPoints` int NOT NULL DEFAULT 0,
`balanceAfter` int,
`note` varchar(240),
`createdAt` timestamp NOT NULL DEFAULT (now()),
CONSTRAINT `admin_audit_log_id` PRIMARY KEY(`id`)
);
