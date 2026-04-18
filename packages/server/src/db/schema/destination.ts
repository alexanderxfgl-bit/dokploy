import { relations } from "drizzle-orm";
import { pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { nanoid } from "nanoid";
import { z } from "zod";
import { organization } from "./account";
import { backups } from "./backups";

export const destinationType = pgEnum("destinationType", [
	"s3",
	"ftp",
	"sftp",
	"google-drive",
	"onedrive",
	"azure-blob",
	"backblaze-b2",
	"webdav",
]);

export const destinations = pgTable("destination", {
	destinationId: text("destinationId")
		.notNull()
		.primaryKey()
		.$defaultFn(() => nanoid()),
	name: text("name").notNull(),
	destinationType: destinationType("destinationType")
		.notNull()
		.default("s3"),
	provider: text("provider"),
	accessKey: text("accessKey"),
	secretAccessKey: text("secretAccessKey"),
	bucket: text("bucket"),
	region: text("region"),
	endpoint: text("endpoint"),
	host: text("host"),
	port: text("port"),
	username: text("username"),
	password: text("password"),
	token: text("token"),
	organizationId: text("organizationId")
		.notNull()
		.references(() => organization.id, { onDelete: "cascade" }),
	createdAt: timestamp("createdAt").notNull().defaultNow(),
});

export const destinationsRelations = relations(
	destinations,
	({ many, one }) => ({
		backups: many(backups),
		organization: one(organization, {
			fields: [destinations.organizationId],
			references: [organization.id],
		}),
	}),
);

const createSchema = createInsertSchema(destinations, {
	destinationId: z.string(),
	name: z.string().min(1),
	destinationType: z.enum([
		"s3",
		"ftp",
		"sftp",
		"google-drive",
		"onedrive",
		"azure-blob",
		"backblaze-b2",
		"webdav",
	]),
	provider: z.string().optional(),
	accessKey: z.string().optional(),
	secretAccessKey: z.string().optional(),
	bucket: z.string().optional(),
	region: z.string().optional(),
	endpoint: z.string().optional(),
	host: z.string().optional(),
	port: z.string().optional(),
	username: z.string().optional(),
	password: z.string().optional(),
	token: z.string().optional(),
});

export const apiCreateDestination = createSchema
	.pick({
		name: true,
		destinationType: true,
		provider: true,
		accessKey: true,
		bucket: true,
		region: true,
		endpoint: true,
		secretAccessKey: true,
		host: true,
		port: true,
		username: true,
		password: true,
		token: true,
	})
	.extend({
		serverId: z.string().optional(),
	});

export const apiFindOneDestination = z.object({
	destinationId: z.string().min(1),
});

export const apiRemoveDestination = createSchema
	.pick({
		destinationId: true,
	})
	.required();

export const apiUpdateDestination = createSchema
	.pick({
		name: true,
		destinationType: true,
		accessKey: true,
		bucket: true,
		region: true,
		endpoint: true,
		secretAccessKey: true,
		destinationId: true,
		provider: true,
		host: true,
		port: true,
		username: true,
		password: true,
		token: true,
	})
	.extend({
		serverId: z.string().optional(),
	});
