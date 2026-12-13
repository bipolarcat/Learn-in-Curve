"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AvatarImage } from "@/components/AvatarImage";
import { AVATARS, resolveAvatarId, type AvatarId } from "@/lib/avatars";
import {
  PROFILE_AGE_MAX,
  PROFILE_AGE_MIN,
  PROFILE_LIMITS,
} from "@/lib/profile-limits";
import { saveUserProfile } from "@/lib/profile-actions";
import { deleteOwnAccount } from "@/lib/account/delete-account";
import { DELETE_CONFIRMATION_PHRASE } from "@/lib/account/deletion-scope";
import { createClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/types/profile";
import { v4BtnPrimary, v4BtnSecondary, v4Card, v4Muted } from "@/lib/v4/ui";
import { v4Toast } from "@/lib/v4/toast";

const fieldClass =
  "min-h-11 w-full rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-3 text-sm text-[color:var(--v4-ink)]";

export function EditProfileForm({
  initial,
  email,
}: {
  initial: UserProfile;
  email: string;
}) {
  const router = useRouter();
  const [avatarId, setAvatarId] = useState<AvatarId>(
    resolveAvatarId(initial.avatar_id),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteReady =
    deleteConfirm.trim().toUpperCase() === DELETE_CONFIRMATION_PHRASE;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("avatar_id", avatarId);
    setSaving(true);
    setError(null);
    try {
      const result = await saveUserProfile(formData);
      if (!result.ok) {
        setError(result.error);
        setSaving(false);
        return;
      }
      v4Toast("Profile saved");
      router.refresh();
      router.push("/dashboard/you");
    } catch (err) {
      console.error("[EditProfileForm] saveUserProfile threw:", err);
      setError("Could not save your profile. Try again.");
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteReady || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    const result = await deleteOwnAccount(deleteConfirm);
    if (!result.ok) {
      setDeleteError(result.error);
      setDeleteBusy(false);
      return;
    }
    await createClient().auth.signOut().catch(() => {});
    router.push("/?deleted=1");
    router.refresh();
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
      <section className={v4Card}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Avatar
        </h2>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {AVATARS.map((avatar) => {
            const on = avatar.id === avatarId;
            return (
              <button
                key={avatar.id}
                type="button"
                aria-pressed={on}
                aria-label={avatar.label}
                onClick={() => setAvatarId(avatar.id)}
                className={`flex size-12 items-center justify-center overflow-hidden rounded-full ${
                  on
                    ? "ring-2 ring-[color:var(--v4-orange)] ring-offset-2 ring-offset-[color:var(--v4-sage)]"
                    : "ring-1 ring-[color:var(--v4-sage-line)]"
                }`}
              >
                <AvatarImage avatarId={avatar.id} size={48} />
              </button>
            );
          })}
        </div>
      </section>

      <section className={v4Card}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
            First name
            <input
              name="first_name"
              maxLength={PROFILE_LIMITS.first_name}
              defaultValue={initial.first_name ?? ""}
              autoComplete="given-name"
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
            Last name
            <input
              name="last_name"
              maxLength={PROFILE_LIMITS.last_name}
              defaultValue={initial.last_name ?? ""}
              autoComplete="family-name"
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
            Age
            <input
              name="age"
              type="number"
              min={PROFILE_AGE_MIN}
              max={PROFILE_AGE_MAX}
              defaultValue={initial.age ?? ""}
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
            Profession
            <input
              name="profession"
              maxLength={PROFILE_LIMITS.profession}
              defaultValue={initial.profession ?? ""}
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)] sm:col-span-2">
            Company
            <input
              name="company"
              maxLength={PROFILE_LIMITS.company}
              defaultValue={initial.company ?? ""}
              className={`${fieldClass} mt-1`}
            />
          </label>
          <label className="block text-xs font-semibold text-[color:var(--v4-ink-secondary)] sm:col-span-2">
            Life achievement
            <textarea
              name="study_goal"
              maxLength={PROFILE_LIMITS.study_goal}
              defaultValue={initial.study_goal ?? ""}
              rows={3}
              className={`${fieldClass} mt-1 h-auto py-2`}
            />
          </label>
        </div>
        <p className={`${v4Muted} mt-3`}>Signed in as {email}</p>
        {error ? (
          <p className="mt-2 text-sm text-[color:var(--v4-orange)]" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={saving} className={`${v4BtnPrimary} mt-4`}>
          {saving ? "Saving" : "Save profile"}
        </button>
      </section>

      <section className={v4Card}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Delete account
        </h2>
        {!deleteOpen ? (
          <button
            type="button"
            className={`${v4BtnSecondary} mt-3`}
            onClick={() => setDeleteOpen(true)}
          >
            Delete account
          </button>
        ) : (
          <div className="mt-3 grid gap-2">
            <p className={v4Muted}>
              This permanently deletes your account, progress and purchases.
              Type {DELETE_CONFIRMATION_PHRASE} to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirm}
              autoComplete="off"
              disabled={deleteBusy}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              className={fieldClass}
            />
            {deleteError ? (
              <p className="text-sm text-[color:var(--v4-orange)]" role="alert">
                {deleteError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!deleteReady || deleteBusy}
                onClick={() => void handleDelete()}
                className={`${v4BtnPrimary} !bg-[color:var(--v4-orange)]`}
              >
                {deleteBusy ? "Deleting" : "Delete permanently"}
              </button>
              <button
                type="button"
                className={v4BtnSecondary}
                disabled={deleteBusy}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteConfirm("");
                  setDeleteError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </form>
  );
}
