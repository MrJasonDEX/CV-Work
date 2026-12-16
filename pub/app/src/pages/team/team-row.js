const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);

const roleLabels = { owner: "Owner", admin: "Administrator", manager: "Manager", staff: "Staff" };

export function renderTeamRow(member, profile, currentUserId, currentRole) {
  const display = profile.display_name || profile.email || "Team member";
  const initials = display.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  const isSelf = member.user_id === currentUserId;
  const canManage = ["owner", "admin"].includes(currentRole)
    && !isSelf
    && member.role !== "owner"
    && !(currentRole === "admin" && member.role === "admin");
  let actions = "—";
  if (canManage && member.status === "active") {
    const roles = currentRole === "owner" ? ["admin", "manager", "staff"] : ["manager", "staff"];
    actions = '<div class="team-row-actions"><select aria-label="Access for ' + escapeHtml(display) + '" data-role-select="' + member.user_id + '">' +
      roles.map(role => '<option value="' + role + '" ' + (member.role === role ? "selected" : "") + '>' + roleLabels[role] + '</option>').join("") +
      '</select><button type="button" class="team-action-button" data-save-role="' + member.user_id + '">Save</button>' +
      '<button type="button" class="team-action-button team-action-button--muted" data-member-status="' + member.user_id + '" data-next-status="suspended">Suspend</button></div>';
  } else if (canManage && member.status === "suspended") {
    actions = '<button type="button" class="team-action-button" data-member-status="' + member.user_id + '" data-next-status="active">Restore access</button>';
  }
  const status = member.status === "active" ? "Active" : "Suspended";
  return '<tr><td><div class="team-person"><span class="team-person__avatar">' + escapeHtml(initials || "T") + '</span><span><strong>' + escapeHtml(display) + '</strong><small>' + escapeHtml(profile.email || "Email unavailable") + (isSelf ? " · You" : "") + '</small></span></div></td>' +
    '<td><span class="role-pill">' + (roleLabels[member.role] || escapeHtml(member.role)) + '</span></td>' +
    '<td><span class="member-status member-status--' + member.status + '">' + status + '</span></td>' +
    '<td>' + new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(member.joined_at)) + '</td>' +
    '<td>' + actions + '</td></tr>';
}
