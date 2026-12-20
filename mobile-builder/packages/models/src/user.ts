import { z } from "zod";
import { Id, Iso } from "./common";

export const UserRole = z.enum(["admin", "editor", "viewer"]);

export const User = z.object({
  id: Id,
  email: z.email(),
  role: UserRole,
  createdAt: Iso,
});

export const Credentials = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});

export type UserRole = z.infer<typeof UserRole>;
export type User = z.infer<typeof User>;
export type Credentials = z.infer<typeof Credentials>;
