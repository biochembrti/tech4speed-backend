CREATE TABLE `webUsers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`email` varchar(320) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`role` enum('admin','gerente','consultor') NOT NULL DEFAULT 'consultor',
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `webUsers_id` PRIMARY KEY(`id`),
	CONSTRAINT `webUsers_email_unique` UNIQUE(`email`)
);
