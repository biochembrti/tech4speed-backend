CREATE TABLE `timeEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`taskId` int,
	`userId` int NOT NULL,
	`description` text NOT NULL,
	`date` varchar(10) NOT NULL,
	`hours` int NOT NULL DEFAULT 0,
	`minutes` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `timeEntries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `projects` ADD `order` smallint DEFAULT 0;