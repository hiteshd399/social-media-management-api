const state = {
  user: null,
  page: "dashboard",
  roles: [],
  permissions: [],
};

const $ = (selector) => document.querySelector(selector);
const content = $("#page-content");
const dialog = $("#editor-dialog");
const editor_form = $("#editor-form");

const escape_html = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const cookie = (name) => {
  const item = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
};

const notify = (message, error = false) => {
  const toast = $("#toast");
  toast.textContent = message;
  toast.className = `toast visible${error ? " error" : ""}`;
  window.setTimeout(() => {
    toast.className = "toast";
  }, 3000);
};

const refresh_session = async () => {
  const response = await fetch("/bff/auth/refresh", {
    method: "POST",
    credentials: "same-origin",
    headers: { "x-csrf-token": cookie("bedrock_admin_csrf") },
  });
  return response.ok;
};

const api = async (url, options = {}, retry = true) => {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("content-type", "application/json");
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers.set("x-csrf-token", cookie("bedrock_admin_csrf"));
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
    body:
      options.body && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });

  if (response.status === 401 && retry && (await refresh_session())) {
    return api(url, options, false);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = payload.details?.map((item) => item.message).join(". ");
    const error = new Error(details || payload.message || "Request failed");
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload.data;
};

const show_view = (name) => {
  $("#login-view").classList.toggle("hidden", name !== "login");
  $("#password-view").classList.toggle("hidden", name !== "password");
  $("#app-shell").classList.toggle("hidden", name !== "app");
};

const has = (permission) => state.user?.permissions.includes(permission);
const badges = (items) =>
  items.length
    ? items
        .map((item) => `<span class="badge">${escape_html(item)}</span>`)
        .join("")
    : '<span class="muted">None</span>';

const format_date = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "Never";

const loading = () => {
  content.innerHTML = '<div class="loading">Loading...</div>';
};

const open_editor = ({ title, fields, submit }) => {
  $("#dialog-title").textContent = title;
  $("#dialog-fields").innerHTML = fields;
  $("#dialog-error").textContent = "";
  editor_form.onsubmit = async (event) => {
    event.preventDefault();
    const button = editor_form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await submit(new FormData(editor_form));
      dialog.close();
    } catch (error) {
      $("#dialog-error").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
  dialog.showModal();
};

const load_reference_data = async () => {
  const [role_data, permission_data] = await Promise.all([
    api("/bff/roles?limit=100&order=asc"),
    api("/bff/permissions?limit=100&order=asc"),
  ]);
  state.roles = role_data.items;
  state.permissions = permission_data.items;
};

const check_fields = (name, items, selected = []) => `
  <div class="checks">
    ${items.map((item) => `<label><input type="checkbox" name="${name}" value="${item.id}" ${selected.includes(item.id) ? "checked" : ""} />${escape_html(item.name)}</label>`).join("")}
  </div>`;

const render_dashboard = async () => {
  const data = await api("/bff/dashboard");
  const cards = [
    ["Users", data.counts.users],
    ["Active users", data.counts.activeUsers],
    ["Suspended users", data.counts.suspendedUsers],
    ["Roles", data.counts.roles],
    ["Permissions", data.counts.permissions],
    ["Active sessions", data.counts.activeSessions],
  ];
  content.innerHTML = `
    <div class="cards">${cards.map(([label, count]) => `<article class="card"><span class="muted">${label}</span><strong>${count}</strong></article>`).join("")}</div>
    <section class="panel"><div class="panel-header"><h2>Recent activity</h2></div>
      <div class="table-wrap"><table><thead><tr><th>Action</th><th>Actor</th><th>Resource</th><th>Time</th></tr></thead>
      <tbody>${data.recentAudit.map((item) => `<tr><td>${escape_html(item.action)}</td><td>${escape_html(item.actor?.email || "System")}</td><td>${escape_html(item.entityType)}</td><td>${format_date(item.createdAt)}</td></tr>`).join("") || '<tr><td class="empty" colspan="4">No activity yet</td></tr>'}</tbody></table></div>
    </section>`;
};

const user_editor = async (user = null) => {
  if (!state.roles.length) await load_reference_data();
  const selected = user
    ? state.roles
        .filter((role) => user.roles.includes(role.name))
        .map((role) => role.id)
    : [];
  open_editor({
    title: user ? "Edit user" : "Create user",
    fields: `
      <label>Name<input name="name" value="${escape_html(user?.name || "")}" required /></label>
      <label>Email<input name="email" type="email" value="${escape_html(user?.email || "")}" required /></label>
      ${user ? "" : '<label>Temporary password<input name="password" type="password" minlength="8" required /></label>'}
      ${user ? "" : `<label>Initial status<select name="status"><option>ACTIVE</option><option>SUSPENDED</option></select></label><label>Roles${check_fields("roleIds", state.roles, selected)}</label>`}
    `,
    submit: async (form) => {
      if (user) {
        await api(`/bff/users/${user.id}`, {
          method: "PATCH",
          body: { name: form.get("name"), email: form.get("email") },
        });
      } else {
        await api("/bff/users", {
          method: "POST",
          body: {
            name: form.get("name"),
            email: form.get("email"),
            password: form.get("password"),
            roleIds: form.getAll("roleIds"),
            status: form.get("status"),
            mustChangePassword: true,
          },
        });
      }
      notify(user ? "User updated" : "User created");
      await render_users();
    },
  });
};

const user_roles_editor = async (user) => {
  if (!state.roles.length) await load_reference_data();
  const selected = state.roles
    .filter((role) => user.roles.includes(role.name))
    .map((role) => role.id);
  open_editor({
    title: `Roles for ${user.name}`,
    fields: `<label>Assigned roles${check_fields("roleIds", state.roles, selected)}</label>`,
    submit: async (form) => {
      await api(`/bff/users/${user.id}/roles`, {
        method: "PUT",
        body: { roleIds: form.getAll("roleIds") },
      });
      notify("User roles updated");
      await render_users();
    },
  });
};

const reset_password_editor = (user) =>
  open_editor({
    title: `Reset password for ${user.name}`,
    fields:
      '<label>Temporary password<input name="newPassword" type="password" minlength="8" required /></label><label>Confirm password<input name="confirmPassword" type="password" minlength="8" required /></label>',
    submit: async (form) => {
      await api(`/bff/users/${user.id}/reset-password`, {
        method: "POST",
        body: {
          newPassword: form.get("newPassword"),
          confirmPassword: form.get("confirmPassword"),
        },
      });
      notify("Temporary password set and sessions revoked");
    },
  });

const render_users = async () => {
  const data = await api("/bff/users?limit=100&order=desc");
  content.innerHTML = `
    <section class="panel"><div class="panel-header"><h2>User directory</h2>${has("user:create") ? '<button id="add-user">Create user</button>' : ""}</div>
    <div class="table-wrap"><table><thead><tr><th>User</th><th>Status</th><th>Roles</th><th>Last login</th><th>Actions</th></tr></thead><tbody>
    ${data.items.map((user) => `<tr><td><strong>${escape_html(user.name)}</strong><br><span class="muted">${escape_html(user.email)}</span></td><td><span class="badge ${user.status}">${user.status}</span></td><td>${badges(user.roles)}</td><td>${format_date(user.lastLoginAt)}</td><td class="actions" data-user="${user.id}">${has("user:update") ? '<button data-action="edit">Edit</button>' : ""}${has("user:roles:update") ? '<button data-action="roles">Roles</button>' : ""}${has("user:status:update") ? '<button data-action="status">Status</button>' : ""}${has("user:password:reset") ? '<button data-action="password">Reset password</button>' : ""}${has("user:sessions:revoke") ? '<button data-action="sessions">Revoke sessions</button>' : ""}</td></tr>`).join("") || '<tr><td class="empty" colspan="5">No users found</td></tr>'}
    </tbody></table></div></section>`;
  $("#add-user")?.addEventListener("click", () => user_editor());
  content.querySelectorAll("[data-user]").forEach((cell) =>
    cell.addEventListener("click", async (event) => {
      const action = event.target.dataset.action;
      if (!action) return;
      const user = data.items.find((item) => item.id === cell.dataset.user);
      if (action === "edit") return user_editor(user);
      if (action === "roles") return user_roles_editor(user);
      if (action === "password") return reset_password_editor(user);
      if (action === "status") {
        open_editor({
          title: `Status for ${user.name}`,
          fields: `<label>Status<select name="status">${["ACTIVE", "SUSPENDED", "ARCHIVED"].map((status) => `<option ${status === user.status ? "selected" : ""}>${status}</option>`).join("")}</select></label>`,
          submit: async (form) => {
            await api(`/bff/users/${user.id}/status`, {
              method: "PATCH",
              body: { status: form.get("status") },
            });
            notify("User status updated");
            await render_users();
          },
        });
      }
      if (
        action === "sessions" &&
        window.confirm(`Revoke every active session for ${user.email}?`)
      ) {
        await api(`/bff/users/${user.id}/sessions`, { method: "DELETE" });
        notify("User sessions revoked");
      }
    }),
  );
};

const role_editor = async (role = null) => {
  if (!state.permissions.length) await load_reference_data();
  const selected = role?.permissions.map((permission) => permission.id) || [];
  open_editor({
    title: role ? "Edit role" : "Create role",
    fields: `<label>Name<input name="name" value="${escape_html(role?.name || "")}" required /></label><label>Description<textarea name="description">${escape_html(role?.description || "")}</textarea></label><label><span><input name="isDefault" type="checkbox" ${role?.isDefault ? "checked" : ""} /> Default registration role</span></label>${role ? "" : `<label>Permissions${check_fields("permissionIds", state.permissions, selected)}</label>`}`,
    submit: async (form) => {
      const body = {
        name: form.get("name"),
        description: form.get("description") || null,
        isDefault: form.get("isDefault") === "on",
      };
      if (role) await api(`/bff/roles/${role.id}`, { method: "PATCH", body });
      else
        await api("/bff/roles", {
          method: "POST",
          body: { ...body, permissionIds: form.getAll("permissionIds") },
        });
      state.roles = [];
      notify(role ? "Role updated" : "Role created");
      await render_roles();
    },
  });
};

const role_permissions_editor = async (role) => {
  if (!state.permissions.length) await load_reference_data();
  const selected = role.permissions.map((permission) => permission.id);
  open_editor({
    title: `Permissions for ${role.name}`,
    fields: `<label>Granted permissions${check_fields("permissionIds", state.permissions, selected)}</label>`,
    submit: async (form) => {
      await api(`/bff/roles/${role.id}/permissions`, {
        method: "PUT",
        body: { permissionIds: form.getAll("permissionIds") },
      });
      state.roles = [];
      notify("Role permissions updated");
      await render_roles();
    },
  });
};

const render_roles = async () => {
  const data = await api("/bff/roles?limit=100&order=asc");
  state.roles = data.items;
  content.innerHTML = `<section class="panel"><div class="panel-header"><h2>Roles</h2>${has("role:create") ? '<button id="add-role">Create role</button>' : ""}</div><div class="table-wrap"><table><thead><tr><th>Name</th><th>Users</th><th>Permissions</th><th>Type</th><th>Actions</th></tr></thead><tbody>${data.items.map((role) => `<tr><td><strong>${escape_html(role.name)}</strong><br><span class="muted">${escape_html(role.description || "")}</span></td><td>${role.userCount}</td><td>${badges(role.permissions.map((item) => item.name))}</td><td>${role.isSystem ? '<span class="badge">System</span>' : "Custom"}${role.isDefault ? '<span class="badge">Default</span>' : ""}</td><td class="actions" data-role="${role.id}">${has("role:update") ? '<button data-action="edit">Edit</button>' : ""}${has("role:permissions:update") ? '<button data-action="permissions">Permissions</button>' : ""}${has("role:delete") && !role.isSystem ? '<button class="danger" data-action="delete">Delete</button>' : ""}</td></tr>`).join("")}</tbody></table></div></section>`;
  $("#add-role")?.addEventListener("click", () => role_editor());
  content.querySelectorAll("[data-role]").forEach((cell) =>
    cell.addEventListener("click", async (event) => {
      const role = data.items.find((item) => item.id === cell.dataset.role);
      if (event.target.dataset.action === "edit") role_editor(role);
      if (event.target.dataset.action === "permissions")
        role_permissions_editor(role);
      if (
        event.target.dataset.action === "delete" &&
        window.confirm(`Delete role ${role.name}?`)
      ) {
        await api(`/bff/roles/${role.id}`, { method: "DELETE" });
        state.roles = [];
        notify("Role deleted");
        await render_roles();
      }
    }),
  );
};

const permission_editor = (permission = null) =>
  open_editor({
    title: permission ? "Edit permission" : "Create permission",
    fields: `<label>Name<input name="name" value="${escape_html(permission?.name || "")}" placeholder="resource:action" required /></label><label>Description<textarea name="description">${escape_html(permission?.description || "")}</textarea></label>`,
    submit: async (form) => {
      const body = {
        name: form.get("name"),
        description: form.get("description") || null,
      };
      await api(
        permission ? `/bff/permissions/${permission.id}` : "/bff/permissions",
        { method: permission ? "PATCH" : "POST", body },
      );
      state.permissions = [];
      notify(permission ? "Permission updated" : "Permission created");
      await render_permissions();
    },
  });

const render_permissions = async () => {
  const data = await api("/bff/permissions?limit=100&order=asc");
  state.permissions = data.items;
  content.innerHTML = `<section class="panel"><div class="panel-header"><h2>Permissions</h2>${has("permission:create") ? '<button id="add-permission">Create permission</button>' : ""}</div><div class="table-wrap"><table><thead><tr><th>Name</th><th>Description</th><th>Roles</th><th>Type</th><th>Actions</th></tr></thead><tbody>${data.items.map((permission) => `<tr><td><strong>${escape_html(permission.name)}</strong></td><td>${escape_html(permission.description || "")}</td><td>${permission.roleCount}</td><td>${permission.isSystem ? '<span class="badge">System</span>' : "Custom"}</td><td class="actions" data-permission="${permission.id}">${has("permission:update") ? '<button data-action="edit">Edit</button>' : ""}${has("permission:delete") && !permission.isSystem ? '<button class="danger" data-action="delete">Delete</button>' : ""}</td></tr>`).join("")}</tbody></table></div></section>`;
  $("#add-permission")?.addEventListener("click", () => permission_editor());
  content.querySelectorAll("[data-permission]").forEach((cell) =>
    cell.addEventListener("click", async (event) => {
      const permission = data.items.find(
        (item) => item.id === cell.dataset.permission,
      );
      if (event.target.dataset.action === "edit") permission_editor(permission);
      if (
        event.target.dataset.action === "delete" &&
        window.confirm(`Delete permission ${permission.name}?`)
      ) {
        await api(`/bff/permissions/${permission.id}`, { method: "DELETE" });
        state.permissions = [];
        notify("Permission deleted");
        await render_permissions();
      }
    }),
  );
};

const render_audit = async () => {
  const data = await api("/bff/audit-logs?limit=100&order=desc");
  content.innerHTML = `<section class="panel"><div class="panel-header"><h2>Audit logs</h2><span class="muted">Latest ${data.items.length} records</span></div><div class="table-wrap"><table><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Entity</th><th>Request</th></tr></thead><tbody>${data.items.map((item) => `<tr><td>${format_date(item.createdAt)}</td><td>${escape_html(item.action)}</td><td>${escape_html(item.actor?.email || "System")}</td><td>${escape_html(item.entityType)}<br><span class="muted">${escape_html(item.entityId || "")}</span></td><td><span class="muted">${escape_html(item.metadata?.requestId || "")}</span></td></tr>`).join("") || '<tr><td class="empty" colspan="5">No audit records</td></tr>'}</tbody></table></div></section>`;
};

const render_profile = async () => {
  const sessions = await api("/bff/auth/sessions");
  content.innerHTML = `<div class="cards"><article class="card"><span class="muted">Signed in as</span><strong>${escape_html(state.user.name)}</strong><p>${escape_html(state.user.email)}</p>${badges(state.user.roles)}</article></div><section class="panel"><div class="panel-header"><h2>Active sessions</h2></div><div class="table-wrap"><table><thead><tr><th>Device</th><th>IP address</th><th>Last used</th><th>Expires</th><th>Action</th></tr></thead><tbody>${sessions.map((session) => `<tr><td>${escape_html(session.userAgent || "Unknown")}${session.current ? '<span class="badge">Current</span>' : ""}</td><td>${escape_html(session.ipAddress || "Unknown")}</td><td>${format_date(session.lastUsedAt)}</td><td>${format_date(session.expiresAt)}</td><td class="actions"><button class="danger" data-session="${session.id}">Revoke</button></td></tr>`).join("")}</tbody></table></div></section>`;
  content.querySelectorAll("[data-session]").forEach((button) =>
    button.addEventListener("click", async () => {
      if (!window.confirm("Revoke this session?")) return;
      await api(`/bff/auth/sessions/${button.dataset.session}`, {
        method: "DELETE",
      });
      if (sessions.find((item) => item.id === button.dataset.session)?.current)
        return signed_out();
      notify("Session revoked");
      await render_profile();
    }),
  );
};

const page_config = {
  dashboard: ["Dashboard", "dashboard:read", render_dashboard],
  users: ["Users", "user:read", render_users],
  roles: ["Roles", "role:read", render_roles],
  permissions: ["Permissions", "permission:read", render_permissions],
  audit: ["Audit logs", "audit:read", render_audit],
  profile: ["Profile and sessions", null, render_profile],
};

const navigate = async (page) => {
  const [title, permission, render] =
    page_config[page] || page_config.dashboard;
  if (permission && !has(permission)) return;
  state.page = page;
  $("#page-title").textContent = title;
  document
    .querySelectorAll("[data-page]")
    .forEach((button) =>
      button.classList.toggle("active", button.dataset.page === page),
    );
  $(".sidebar").classList.remove("open");
  loading();
  try {
    await render();
  } catch (error) {
    content.innerHTML = `<div class="panel form-error">${escape_html(error.message)}</div>`;
  }
};

const configure_navigation = () => {
  Object.entries(page_config).forEach(([page, [, permission]]) => {
    const button = document.querySelector(`[data-page="${page}"]`);
    if (button)
      button.classList.toggle(
        "hidden",
        Boolean(permission && !has(permission)),
      );
  });
};

const signed_out = () => {
  state.user = null;
  show_view("login");
  $("#login-form").reset();
};

const enter_session = async (user) => {
  state.user = user;
  if (user.mustChangePassword) return show_view("password");
  show_view("app");
  $("#current-user").textContent = user.email;
  configure_navigation();
  const first_page =
    Object.entries(page_config).find(
      ([, [, permission]]) => !permission || has(permission),
    )?.[0] || "profile";
  await navigate(first_page);
};

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  $("#login-error").textContent = "";
  try {
    const data = await api(
      "/bff/auth/login",
      {
        method: "POST",
        body: { email: form.get("email"), password: form.get("password") },
      },
      false,
    );
    await enter_session(data.user);
  } catch (error) {
    $("#login-error").textContent = error.message;
  }
});

$("#password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  $("#password-error").textContent = "";
  try {
    await api("/bff/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: form.get("currentPassword"),
        newPassword: form.get("newPassword"),
        confirmPassword: form.get("confirmPassword"),
      },
    });
    const data = await api("/bff/auth/session");
    notify("Password changed");
    await enter_session(data.user);
  } catch (error) {
    $("#password-error").textContent = error.message;
  }
});

$("#navigation").addEventListener("click", (event) => {
  if (event.target.dataset.page) navigate(event.target.dataset.page);
});
$("#menu-button").addEventListener("click", () =>
  $(".sidebar").classList.toggle("open"),
);
$("#logout-button").addEventListener("click", async () => {
  try {
    await api("/bff/auth/logout", { method: "POST" });
  } finally {
    signed_out();
  }
});
$("#dialog-close").addEventListener("click", () => dialog.close());
$("#dialog-cancel").addEventListener("click", () => dialog.close());

const bootstrap = async () => {
  try {
    const data = await api("/bff/auth/session");
    await enter_session(data.user);
  } catch {
    signed_out();
  }
};

bootstrap();
