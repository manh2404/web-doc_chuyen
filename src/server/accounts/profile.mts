import { Schema, type Model } from "mongoose";
import { z } from "zod";
import { getMongoConnection } from "../db/mongodb.mts";

const roles = ["member", "editor", "admin"] as const;
const preferences = z.object({
  theme: z.enum(["light", "dark", "paper"]),
  fontSize: z.number().int().min(14).max(32),
  lineHeight: z.number().min(1.2).max(2.5),
}).strict();

const defaultPreferences = { theme: "light", fontSize: 18, lineHeight: 1.6 } as const;

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  readingPreferences: preferences.optional(),
}).strict().refine((data) => Object.keys(data).length > 0);

type Profile = {
  authUserId: string;
  displayName: string;
  readingPreferences: z.infer<typeof preferences>;
  role: typeof roles[number];
  adminGrantedAt?: Date;
  adminGrantedBy?: "bootstrap";
};

const profileSchema = new Schema<Profile>({
  authUserId: { type: String, required: true, immutable: true },
  displayName: { type: String, required: true, maxlength: 100 },
  readingPreferences: {
    theme: { type: String, enum: ["light", "dark", "paper"], default: "light" },
    fontSize: { type: Number, min: 14, max: 32, default: 18 },
    lineHeight: { type: Number, min: 1.2, max: 2.5, default: 1.6 },
  },
  role: { type: String, required: true, enum: roles, default: "member" },
  adminGrantedAt: Date,
  adminGrantedBy: { type: String, enum: ["bootstrap"] },
}, { collection: "profiles", timestamps: true, versionKey: false });

profileSchema.index({ authUserId: 1 }, { unique: true, name: "profiles_authUserId_uidx" });

export async function getProfileModel() {
  const connection = await getMongoConnection();
  return (connection.models.Profile as Model<Profile> | undefined)
    ?? connection.model<Profile>("Profile", profileSchema);
}

export async function ensureProfile(authUserId: string, name: string) {
  const model = await getProfileModel();
  const existing = await model.findOne({ authUserId }).lean().exec();
  if (existing) return existing;

  const profile = await model.findOneAndUpdate(
    { authUserId },
    { $setOnInsert: { displayName: name.trim().slice(0, 100) || "Thành viên", readingPreferences: defaultPreferences, role: "member" } },
    { upsert: true, returnDocument: "after", runValidators: true },
  ).lean().exec();

  if (!profile) throw new Error("Không tạo được hồ sơ.");
  return profile;
}

export function toProfileDto(profile: Profile, email: string) {
  return {
    id: profile.authUserId,
    email,
    displayName: profile.displayName,
    readingPreferences: profile.readingPreferences,
    role: profile.role,
  };
}

export async function updateProfile(authUserId: string, changes: z.infer<typeof profileUpdateSchema>) {
  const model = await getProfileModel();
  const profile = await model.findOneAndUpdate(
    { authUserId }, { $set: changes }, { returnDocument: "after", runValidators: true },
  ).lean().exec();

  if (!profile) throw new Error("Không tìm thấy hồ sơ.");
  return profile;
}
