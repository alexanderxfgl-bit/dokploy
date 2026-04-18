import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema";
import { PenBoxIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AlertBlock } from "@/components/shared/alert-block";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { api } from "@/utils/api";
import { DESTINATION_TYPES, S3_PROVIDERS } from "./constants";

const addDestination = z.object({
	name: z.string().min(1, "Name is required"),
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
	serverId: z.string().optional(),
});

type AddDestination = z.infer<typeof addDestination>;

interface Props {
	destinationId?: string;
}

export const HandleDestinations = ({ destinationId }: Props) => {
	const [open, setOpen] = useState(false);
	const utils = api.useUtils();
	const { data: servers } = api.server.withSSHKey.useQuery();
	const { data: isCloud } = api.settings.isCloud.useQuery();

	const { mutateAsync, isError, error, isPending } = destinationId
		? api.destination.update.useMutation()
		: api.destination.create.useMutation();

	const { data: destination } = api.destination.one.useQuery(
		{
			destinationId: destinationId || "",
		},
		{
			enabled: !!destinationId,
			refetchOnWindowFocus: false,
		},
	);
	const {
		mutateAsync: testConnection,
		isPending: isPendingConnection,
		error: connectionError,
		isError: isErrorConnection,
	} = api.destination.testConnection.useMutation();

	const form = useForm<AddDestination>({
		defaultValues: {
			destinationType: "s3",
			provider: "",
			accessKey: "",
			bucket: "",
			name: "",
			region: "",
			secretAccessKey: "",
			endpoint: "",
			host: "",
			port: "",
			username: "",
			password: "",
			token: "",
		},
		resolver: zodResolver(addDestination),
	});

	const selectedType = form.watch("destinationType");

	useEffect(() => {
		if (destination) {
			form.reset({
				name: destination.name,
				destinationType: (destination as any).destinationType || "s3",
				provider: destination.provider || "",
				accessKey: destination.accessKey || "",
				secretAccessKey: destination.secretAccessKey || "",
				bucket: destination.bucket || "",
				region: destination.region || "",
				endpoint: destination.endpoint || "",
				host: (destination as any).host || "",
				port: (destination as any).port || "",
				username: (destination as any).username || "",
				password: (destination as any).password || "",
				token: (destination as any).token || "",
			});
		} else {
			form.reset();
		}
	}, [form, form.reset, form.formState.isSubmitSuccessful, destination]);

	const onSubmit = async (data: AddDestination) => {
		await mutateAsync({
			destinationType: data.destinationType,
			provider: data.provider || "",
			accessKey: data.accessKey || "",
			bucket: data.bucket || "",
			endpoint: data.endpoint || "",
			name: data.name,
			region: data.region || "",
			secretAccessKey: data.secretAccessKey || "",
			destinationId: destinationId || "",
			host: data.host || "",
			port: data.port || "",
			username: data.username || "",
			password: data.password || "",
			token: data.token || "",
		} as any)
			.then(async () => {
				toast.success(`Destination ${destinationId ? "Updated" : "Created"}`);
				await utils.destination.all.invalidate();
				if (destinationId) {
					await utils.destination.one.invalidate({ destinationId });
				}
				setOpen(false);
			})
			.catch(() => {
				toast.error(
					`Error ${destinationId ? "Updating" : "Creating"} the Destination`,
				);
			});
	};

	const handleTestConnection = async (serverId?: string) => {
		const fieldsToValidate = getRequiredFields(selectedType);
		const result = await form.trigger(fieldsToValidate as any);

		if (!result) {
			const errors = form.formState.errors;
			const errorFields = Object.entries(errors)
				.map(([field, error]) => `${field}: ${error?.message}`)
				.filter(Boolean)
				.join("\n");

			toast.error("Please fill all required fields", {
				description: errorFields,
			});
			return;
		}

		if (isCloud && !serverId) {
			toast.error("Please select a server");
			return;
		}

		await testConnection({
			destinationType: selectedType,
			provider: form.getValues("provider") || "",
			accessKey: form.getValues("accessKey") || "",
			bucket: form.getValues("bucket") || "",
			endpoint: form.getValues("endpoint") || "",
			name: "Test",
			region: form.getValues("region") || "",
			secretAccessKey: form.getValues("secretAccessKey") || "",
			host: form.getValues("host") || "",
			port: form.getValues("port") || "",
			username: form.getValues("username") || "",
			password: form.getValues("password") || "",
			token: form.getValues("token") || "",
			serverId,
		} as any)
			.then(() => {
				toast.success("Connection Success");
			})
			.catch((e) => {
				toast.error("Error connecting to provider", {
					description: e.message,
				});
			});
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger className="" asChild>
				{destinationId ? (
					<Button
						variant="ghost"
						size="icon"
						className="group hover:bg-blue-500/10 "
					>
						<PenBoxIcon className="size-3.5  text-primary group-hover:text-blue-500" />
					</Button>
				) : (
					<Button className="cursor-pointer space-x-3">
						<PlusIcon className="h-4 w-4" />
						Add Destination
					</Button>
				)}
			</DialogTrigger>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>
						{destinationId ? "Update" : "Add"} Destination
					</DialogTitle>
					<DialogDescription>
						Configure a backup destination. Select the type and provide the
						required credentials.
					</DialogDescription>
				</DialogHeader>
				{(isError || isErrorConnection) && (
					<AlertBlock type="error" className="w-full">
						{connectionError?.message || error?.message}
					</AlertBlock>
				)}

				<Form {...form}>
					<form
						id="hook-form-destination-add"
						onSubmit={form.handleSubmit(onSubmit)}
						className="grid w-full gap-4 "
					>
						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Name</FormLabel>
									<FormControl>
										<Input placeholder={"My Backup Destination"} {...field} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="destinationType"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Destination Type</FormLabel>
									<FormControl>
										<Select
											onValueChange={(val) => {
												field.onChange(val);
											}}
											defaultValue={field.value}
											value={field.value}
										>
											<FormControl>
												<SelectTrigger>
													<SelectValue placeholder="Select destination type" />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												{DESTINATION_TYPES.map((dt) => (
													<SelectItem key={dt.key} value={dt.key}>
														{dt.name}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						{selectedType === "s3" && <S3Fields form={form} />}
						{(selectedType === "ftp" || selectedType === "sftp") && (
							<FTPFields form={form} type={selectedType} />
						)}
						{selectedType === "google-drive" && (
							<OAuthFields form={form} label="Google Drive" />
						)}
						{selectedType === "onedrive" && (
							<OAuthFields form={form} label="OneDrive" />
						)}
						{selectedType === "azure-blob" && (
							<AzureFields form={form} />
						)}
						{selectedType === "backblaze-b2" && (
							<B2Fields form={form} />
						)}
						{selectedType === "webdav" && (
							<WebDAVFields form={form} />
						)}
					</form>

					<DialogFooter
						className={cn(
							isCloud ? "!flex-col" : "flex-row",
							"flex w-full  !justify-between gap-4",
						)}
					>
						{isCloud ? (
							<div className="flex flex-col gap-4 border p-2 rounded-lg">
								<span className="text-sm text-muted-foreground">
									Select a server to test the destination.
								</span>
								<FormField
									control={form.control}
									name="serverId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Server (Optional)</FormLabel>
											<FormControl>
												<Select
													onValueChange={field.onChange}
													defaultValue={field.value}
												>
													<SelectTrigger className="w-full">
														<SelectValue placeholder="Select a server" />
													</SelectTrigger>
													<SelectContent>
														<SelectGroup>
															<SelectLabel>Servers</SelectLabel>
															{servers?.map((server) => (
																<SelectItem
																	key={server.serverId}
																	value={server.serverId}
																>
																	{server.name}
																</SelectItem>
															))}
															<SelectItem value={"none"}>None</SelectItem>
														</SelectGroup>
													</SelectContent>
												</Select>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<Button
									type="button"
									variant={"secondary"}
									isLoading={isPendingConnection}
									onClick={async () => {
										await handleTestConnection(form.getValues("serverId"));
									}}
								>
									Test Connection
								</Button>
							</div>
						) : (
							<Button
								isLoading={isPendingConnection}
								type="button"
								variant="secondary"
								onClick={async () => {
									await handleTestConnection();
								}}
							>
								Test connection
							</Button>
						)}

						<Button
							isLoading={isPending}
							form="hook-form-destination-add"
							type="submit"
						>
							{destinationId ? "Update" : "Create"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};

function getRequiredFields(type: string): string[] {
	switch (type) {
		case "s3":
			return ["provider", "accessKey", "secretAccessKey", "bucket", "endpoint"];
		case "ftp":
		case "sftp":
			return ["host", "username", "password"];
		case "google-drive":
		case "onedrive":
			return ["accessKey", "secretAccessKey", "token"];
		case "azure-blob":
			return ["accessKey", "secretAccessKey", "bucket"];
		case "backblaze-b2":
			return ["accessKey", "secretAccessKey", "bucket"];
		case "webdav":
			return ["endpoint", "username", "password"];
		default:
			return [];
	}
}

import type { UseFormReturn } from "react-hook-form";

function S3Fields({ form }: { form: UseFormReturn<AddDestination> }) {
	return (
		<>
			<FormField
				control={form.control}
				name="provider"
				render={({ field }) => (
					<FormItem>
						<FormLabel>S3 Provider</FormLabel>
						<FormControl>
							<Select
								onValueChange={field.onChange}
								defaultValue={field.value}
								value={field.value}
							>
								<FormControl>
									<SelectTrigger>
										<SelectValue placeholder="Select a S3 Provider" />
									</SelectTrigger>
								</FormControl>
								<SelectContent>
									{S3_PROVIDERS.map((s3Provider) => (
										<SelectItem key={s3Provider.key} value={s3Provider.key}>
											{s3Provider.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="accessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Access Key Id</FormLabel>
						<FormControl>
							<Input placeholder={"xcas41dasde"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="secretAccessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Secret Access Key</FormLabel>
						<FormControl>
							<Input placeholder={"asd123asdasw"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="bucket"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Bucket</FormLabel>
						<FormControl>
							<Input placeholder={"dokploy-bucket"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="region"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Region</FormLabel>
						<FormControl>
							<Input placeholder={"us-east-1"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="endpoint"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Endpoint</FormLabel>
						<FormControl>
							<Input placeholder={"https://us.bucket.aws/s3"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}

function FTPFields({
	form,
	type,
}: {
	form: UseFormReturn<AddDestination>;
	type: string;
}) {
	return (
		<>
			<FormField
				control={form.control}
				name="host"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Host</FormLabel>
						<FormControl>
							<Input placeholder={"ftp.example.com"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="port"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Port</FormLabel>
						<FormControl>
							<Input placeholder={type === "sftp" ? "22" : "21"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="username"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Username</FormLabel>
						<FormControl>
							<Input placeholder={"user"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="password"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Password</FormLabel>
						<FormControl>
							<Input type="password" placeholder={"••••••••"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}

function OAuthFields({
	form,
	label,
}: {
	form: UseFormReturn<AddDestination>;
	label: string;
}) {
	return (
		<>
			<FormField
				control={form.control}
				name="accessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Client ID</FormLabel>
						<FormControl>
							<Input placeholder={`${label} Client ID`} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="secretAccessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Client Secret</FormLabel>
						<FormControl>
							<Input placeholder={`${label} Client Secret`} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="token"
				render={({ field }) => (
					<FormItem>
						<FormLabel>OAuth Token</FormLabel>
						<FormControl>
							<Input
								type="password"
								placeholder={"Paste OAuth access token JSON"}
								{...field}
							/>
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}

function AzureFields({ form }: { form: UseFormReturn<AddDestination> }) {
	return (
		<>
			<FormField
				control={form.control}
				name="accessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Account Name</FormLabel>
						<FormControl>
							<Input placeholder={"myazureaccount"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="secretAccessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Access Key</FormLabel>
						<FormControl>
							<Input type="password" placeholder={"••••••••"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="bucket"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Container Name</FormLabel>
						<FormControl>
							<Input placeholder={"my-container"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}

function B2Fields({ form }: { form: UseFormReturn<AddDestination> }) {
	return (
		<>
			<FormField
				control={form.control}
				name="accessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Account ID</FormLabel>
						<FormControl>
							<Input placeholder={"B2 Account ID"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="secretAccessKey"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Application Key</FormLabel>
						<FormControl>
							<Input type="password" placeholder={"••••••••"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="bucket"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Bucket Name</FormLabel>
						<FormControl>
							<Input placeholder={"my-b2-bucket"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}

function WebDAVFields({ form }: { form: UseFormReturn<AddDestination> }) {
	return (
		<>
			<FormField
				control={form.control}
				name="endpoint"
				render={({ field }) => (
					<FormItem>
						<FormLabel>WebDAV URL</FormLabel>
						<FormControl>
							<Input placeholder={"https://dav.example.com"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="username"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Username</FormLabel>
						<FormControl>
							<Input placeholder={"user"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name="password"
				render={({ field }) => (
					<FormItem>
						<FormLabel>Password</FormLabel>
						<FormControl>
							<Input type="password" placeholder={"••••••••"} {...field} />
						</FormControl>
						<FormMessage />
					</FormItem>
				)}
			/>
		</>
	);
}
