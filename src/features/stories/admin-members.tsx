"use client";

import type { FormEvent } from "react";
import type { listMembers } from "@/server/stories/admin.mts";
import { AdminFeedback, useAdminMutation } from "./admin-controls";

type Member = Awaited<ReturnType<typeof listMembers>>["members"][number];

export function AdminMembers({ members, actorId }: { members: Member[]; actorId: string }) {
  const { send, busy, feedback } = useAdminMutation();

  async function submit(event: FormEvent<HTMLFormElement>, member: Member) {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get("role");
    if (role === member.role || !window.confirm(`Đổi quyền của ${member.email}?`)) return;
    await send(`/admin/members/${member.id}/role`, "PATCH", { role }, "Đã cập nhật quyền thành viên.");
  }

  return (
    <div className="grid gap-3">
      <AdminFeedback feedback={feedback} />
      {members.length ? <ul className="divide-y divide-line">
        {members.map((member) => <li key={member.id} className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="break-words font-semibold">{member.name}</p>
            <p className="break-words text-sm text-muted">{member.email}</p>
          </div>
          <form key={member.role} className="flex flex-wrap gap-2" onSubmit={(event) => void submit(event, member)}>
            <select name="role" aria-label={`Vai trò của ${member.name}`} defaultValue={member.role}
              className="story-input w-auto" disabled={busy || member.id === actorId}>
              <option value="member">Thành viên</option>
              <option value="editor">Biên tập viên</option>
              <option value="admin">Quản trị viên</option>
            </select>
            {member.id !== actorId && <button type="submit" className="story-outline" disabled={busy}>Lưu vai trò</button>}
          </form>
        </li>)}
      </ul> : <p className="text-sm text-muted">Chưa tìm thấy thành viên đã xác minh.</p>}
    </div>
  );
}
