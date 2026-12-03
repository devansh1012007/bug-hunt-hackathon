import { useState } from 'react'
import { Panel, Button, Field, Chip, EmptyState, StatusChip } from '../../ui/components'
import { fmtDateTime } from '../../lib/format'
import { useAdmin } from '../../admin/store'
import { Modal, ConfirmDialog, useToast } from '../../admin/ui'
import { PlusIcon } from '../../admin/icons'
import { api, ApiRequestError } from '../../lib/api'
import { adminErrorText, needsStepUp, StepUpGateHint, StepUpPanel, useStepUpWindow } from '../../components/StepUp'
import type { AdminAccount, AdminRole, AdminStatus } from '../../admin/types'

const ROLES: AdminRole[] = ['super_admin', 'admin', 'organizer', 'viewer']
const STATUSES: AdminStatus[] = ['active', 'pending', 'suspended', 'revoked']

// F-020: server-backed account ids are UUIDs; the demo store's mock ids
// ("adm-1" and the generated "adm-<uuid>") are not, and the reset endpoint
// binds the path user_id through CAST(... AS uuid) server-side, so POSTing a
// mock id can only fail. Demo rows therefore keep the reset control disabled
// with honest copy and never fire the request; real UUID ids keep the live
// step-up flow unchanged.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function AdminAccounts() {
  const { state, addAdmin, updateAdmin, revokeAdmin, revokeSession } = useAdmin()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<AdminAccount | null>(null)
  const [revoking, setRevoking] = useState<AdminAccount | null>(null)
  const [resetFor, setResetFor] = useState<AdminAccount | null>(null)
  // A-2: the self-service reset-request route under /v1/auth/password does
  // not exist in the backend (routers/auth.py ships self-service reset
  // disabled). The real operation is the step-up-protected POST
  // /v1/admin/users/{user_id}/password-reset (routers/admin.py): body
  // { password } (12..200 chars), response { ok: true, email }. The backend
  // never returns a token, so nothing is rendered as one. The call is
  // contract-correct and fires only for server-backed UUID ids: demo-store
  // rows (non-UUID mock ids) keep the control disabled (F-020) until the
  // admin mock twin is wired to real user ids (AUD-003/DEC-1).
  const [stepUpUntil, setStepUpUntil] = useState<number | null>(null)
  const { nowMs, elevated } = useStepUpWindow(stepUpUntil)
  const [resetPassword, setResetPassword] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetDone, setResetDone] = useState<{ email: string } | null>(null)

  function openReset(acct: AdminAccount) {
    setResetPassword('')
    setResetError(null)
    // A fresh reset modal must not inherit a previous success banner (or a
    // stale error) from an earlier reset on the same page visit.
    setResetDone(null)
    setResetFor(acct)
  }

  function closeReset() {
    setResetFor(null)
    setResetPassword('')
    setResetError(null)
  }

  async function issueReset(acct: AdminAccount) {
    // F-020: never POST a demo-store mock id (it fails the backend CAST);
    // the row control is already disabled for those ids, this guard keeps
    // the contract even if a caller bypasses it.
    if (!elevated || resetPassword.length < 12 || !UUID_RE.test(acct.id)) return
    setResetBusy(true)
    setResetError(null)
    try {
      const result = await api<{ ok: boolean; email: string }>(`/v1/admin/users/${acct.id}/password-reset`, {
        method: 'POST',
        body: { password: resetPassword },
      })
      setResetFor(null)
      setResetPassword('')
      setResetDone({ email: result.email || acct.email })
      toast.push({
        kind: 'success',
        title: 'Password reset issued',
        body: `New password set for ${acct.email}; all sessions were revoked. Deliver it securely.`,
      })
    } catch (err) {
      // Step-up windows lapse server-side (ADMIN_STEP_UP_REQUIRED): reset the
      // confirmation so the panel re-asks, and surface the server's own message.
      if (needsStepUp(err)) setStepUpUntil(null)
      setResetError(
        err instanceof ApiRequestError
          ? adminErrorText(err)
          : 'The platform API could not be reached. No password was changed; try again.',
      )
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <div className="stack-lg">
      <div className="admin-page-head">
        <div>
          <span className="exhibit-num">ACCESS</span>
          <h1 className="display admin-page-title">Admin Accounts</h1>
          <p className="muted small" style={{ marginTop: 6, maxWidth: '74ch' }}>
            Single shared admin login; individual identities. Role-based permissions, protected routes, session management,
            login-attempt monitoring, admin-initiated password reset (no email), and revocation.
            Sample local directory; real credentials live in the platform backend.
          </p>
        </div>
        <Button variant="primary" onClick={() => setAdding(true)}><PlusIcon size={15} /> Register admin</Button>
      </div>

      <StepUpPanel
        stepUpUntil={stepUpUntil}
        onStepUp={setStepUpUntil}
        nowMs={nowMs}
        note="Admin password resets are step-up protected: confirm your own admin password here, then set the new password from the account row."
      />

      <Panel title="Administrators" actions={!elevated ? <StepUpGateHint /> : undefined}>
        <div className="table-scroll">
          <table className="table">
            <caption className="sr-only">Admin accounts</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last login</th><th scope="col">Reset</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {state.admins.map((a) => {
                // F-020: demo rows carry mock ids that are not UUIDs; the
                // reset control stays disabled for them and the request
                // never fires against a mock id.
                const demoAccount = !UUID_RE.test(a.id)
                return (
                  <tr key={a.id}>
                    <td style={{ fontWeight: 600 }}>{a.name}</td>
                    <td className="small">{a.email}</td>
                    <td><Chip tone="info">{a.role.replaceAll('_', ' ')}</Chip></td>
                    <td><StatusChip value={a.status} /></td>
                    <td className="mono small">{a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : 'never'}</td>
                    <td>{a.resetRequired ? <Chip tone="warn">change required</Chip> : <span className="muted small">-</span>}</td>
                    <td><span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button size="sm" onClick={() => setEditing(a)}>Edit</Button>
                      <Button
                        size="sm"
                        disabled={!elevated || demoAccount}
                        title={
                          demoAccount
                            ? 'Demo account: password reset needs a server-backed account'
                            : !elevated
                              ? 'Requires identity confirmation above'
                              : undefined
                        }
                        onClick={() => openReset(a)}
                      >
                        Reset password
                      </Button>
                      {a.status !== 'revoked' && <Button size="sm" variant="danger" onClick={() => setRevoking(a)}>Revoke</Button>}
                    </span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {state.admins.length === 0 && <EmptyState title="No admins" note="Register an admin." />}
      </Panel>

      <div className="grid-split">
        <Panel title="Login attempt monitoring">
          <div className="ruled" style={{ maxHeight: 280, overflowY: 'auto' }}>
            {state.loginAttempts.map((l) => (
              <div key={l.id} className="kv-row">
                <span className="small"><span className="mono">{l.email}</span><span className="muted small" style={{ display: 'block' }}>{l.reason}</span></span>
                <span className="mono small muted">{fmtDateTime(l.timestamp)} {'·'} <Chip tone={l.success ? 'ok' : 'danger'}>{l.success ? 'success' : 'failed'}</Chip></span>
              </div>
            ))}
            {state.loginAttempts.length === 0 && <p className="muted small">No attempts recorded.</p>}
          </div>
        </Panel>
        <Panel title="Active sessions">
          <div className="ruled" style={{ maxHeight: 280, overflowY: 'auto' }}>
            {state.sessions.map((s) => (
              <div key={s.id} className="kv-row" style={{ alignItems: 'center' }}>
                <span className="small"><span style={{ fontWeight: 600 }}>{s.adminName}</span><span className="muted small mono" style={{ display: 'block' }}>{fmtDateTime(s.lastSeenAt)}</span></span>
                {s.revoked ? <Chip tone="muted">revoked</Chip> : <Button size="sm" variant="danger" onClick={() => { revokeSession(s.id, 'admin'); toast.push({ kind: 'warning', title: 'Session revoked' }) }}>Revoke</Button>}
              </div>
            ))}
            {state.sessions.length === 0 && <p className="muted small">No sessions.</p>}
          </div>
        </Panel>
      </div>

      {adding && <AdminForm onClose={() => setAdding(false)} onSubmit={(data) => { addAdmin(data); toast.push({ kind: 'success', title: 'Admin registered', body: data.email }); setAdding(false) }} />}
      {editing && <AdminForm initial={editing} onClose={() => setEditing(null)} onSubmit={(data) => { updateAdmin(editing.id, data); toast.push({ kind: 'success', title: 'Admin updated' }); setEditing(null) }} />}
      {revoking && <ConfirmDialog title="Revoke admin access" danger confirmLabel="Revoke" message={`Revoke ${revoking.name}? Sessions are terminated and the account can no longer access administration. Recorded in the activity log.`} onCancel={() => setRevoking(null)} onConfirm={() => { revokeAdmin(revoking.id, 'admin'); toast.push({ kind: 'warning', title: 'Access revoked', body: revoking.name }); setRevoking(null) }} />}

      {resetFor && (
        <Modal
          title={`Reset password: ${resetFor.name}`}
          onClose={closeReset}
          actions={
            <>
              <Button onClick={closeReset}>Cancel</Button>
              <Button variant="primary" disabled={resetBusy || resetPassword.length < 12} onClick={() => void issueReset(resetFor)}>
                {resetBusy ? 'Setting password' : 'Set new password'}
              </Button>
            </>
          }
        >
          <p className="muted small" style={{ marginTop: 0 }}>
            No email is sent and no token is issued: this calls the step-up-protected admin operation
            (POST /v1/admin/users/&#123;id&#125;/password-reset) and sets the password entered below as the account's
            credential.
          </p>
          <Field label="New password (min 12 characters)" htmlFor="adm-reset-password" required>
            <input
              id="adm-reset-password"
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={200}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
            />
          </Field>
          {resetError && <div className="field-error" role="alert">{resetError}</div>}
          <p className="muted small">
            On success the backend revokes the account's active sessions and refresh tokens and records the reset in
            the audit trail. Deliver the new password in person or through an organization-approved authenticated
            channel - never email or a public/team chat.
          </p>
          <div className="muted small mono" style={{ marginTop: 6 }}>account id: {resetFor.id}</div>
        </Modal>
      )}

      {resetDone && (
        <Modal
          title="Password reset issued"
          onClose={() => setResetDone(null)}
          actions={<Button onClick={() => setResetDone(null)}>Done</Button>}
        >
          <p className="muted small" style={{ marginTop: 0 }}>
            A new password was set for {resetDone.email} via the step-up-protected admin operation
            (POST /v1/admin/users/&#123;id&#125;/password-reset). The backend returned no token: the password you
            entered is the credential, so it is deliberately never displayed here. All of the account's sessions and
            refresh tokens were revoked and the reset was recorded in the audit trail.
          </p>
          <p className="muted small">
            Hand the new password to the account holder in person or through an organization-approved authenticated
            one-to-one channel, never in email or a public/team chat.
          </p>
        </Modal>
      )}
    </div>
  )
}

function AdminForm({ initial, onClose, onSubmit }: { initial?: AdminAccount; onClose: () => void; onSubmit: (data: Partial<AdminAccount> & { name: string; email: string }) => void }) {
  const [form, setForm] = useState({ name: initial?.name ?? '', email: initial?.email ?? '', role: initial?.role ?? 'organizer', status: initial?.status ?? 'pending' })
  return (
    <Modal title={initial ? 'Edit admin' : 'Register admin'} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>{initial ? 'Save' : 'Register'}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} className="stack" style={{ gap: 12 }}>
        <Field label="Name" htmlFor="adm-name" required><input id="adm-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Email" htmlFor="adm-email" required><input id="adm-email" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
        <div className="grid-split">
          <Field label="Role" htmlFor="adm-role"><div className="select-wrap"><select id="adm-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })}>{ROLES.map((r) => <option key={r} value={r}>{r.replaceAll('_', ' ')}</option>)}</select></div></Field>
          <Field label="Status" htmlFor="adm-status"><div className="select-wrap"><select id="adm-status" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AdminStatus })}>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select></div></Field>
        </div>
        <p className="muted small">A password is set during secure reset; no password is collected here. Only an admin can register admin or organizer accounts.</p>
      </form>
    </Modal>
  )
  function submit() { onSubmit({ name: form.name.trim(), email: form.email.trim(), role: form.role, status: form.status }) }
}
