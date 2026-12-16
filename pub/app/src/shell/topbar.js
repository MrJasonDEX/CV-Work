export function renderTopbar(config) {
  return `
    <header class="topbar">
      <div class="topbar-context"><span class="eyebrow">MANAGEMENT PANEL</span><strong>Good day</strong></div>
      <div class="topbar-actions">
        <button class="icon-button" type="button" aria-label="Help"><i class="bi bi-question-circle"></i></button>
        <button class="profile-button" type="button"><span class="profile-avatar">JG</span><span><strong>Account</strong><small>Workspace owner</small></span><i class="bi bi-chevron-down"></i></button>
      </div>
    </header>`;
}
