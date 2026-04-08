// src/pages/UsersPage.tsx — Super Admin user management
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '@/api/client'

const ROLES = ['agent', 'admin', 'super_admin', 'viewer']

const EMPTY_FORM = { name: '', email: '', password: '', role: 'agent', team: '' }

export default function UsersPage() {
  const qc = useQueryClient()
  const [modal,    setModal]   = useState<null | 'create' | 'edit'>(null)
  const [selected, setSelected]= useState<any>(null)
  const [form,     setForm]    = useState<any>(EMPTY_FORM)
  const [formErr,  setFormErr] = useState('')

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn:  () => usersApi.list().then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (d: any) => usersApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed'),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, d }: any) => usersApi.update(id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); closeModal() },
    onError:   (e: any) => setFormErr(e?.response?.data?.error ?? 'Failed'),
  })
  const deactivateMut = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })

  const openCreate = () => { setForm(EMPTY_FORM); setFormErr(''); setModal('create') }
  const openEdit   = (u: any) => {
    setSelected(u)
    setForm({ name: u.name, email: u.email, password: '', role: u.role, team: '' })
    setFormErr(''); setModal('edit')
  }
  const closeModal = () => { setModal(null); setSelected(null); setFormErr('') }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (modal === 'create') createMut.mutate(form)
    else updateMut.mutate({ id: selected.id, d: form })
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
        <button id="btn-new-user" className="btn btn-primary" onClick={openCreate}>+ Add User</button>
      </div>

      <div className="table-wrapper">
        {isLoading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((u: any) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td className="text-muted">{u.email}</td>
                  <td><span className="badge badge-info">{u.role.replace(/_/g, ' ')}</span></td>
                  <td>
                    <span className={`badge ${u.isActive ? 'badge-success' : 'badge-neutral'}`}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="text-xs text-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>✏️</button>
                      {u.isActive && (
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => { if (confirm(`Deactivate ${u.name}?`)) deactivateMut.mutate(u.id) }}
                        >
                          🚫
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{modal === 'create' ? '👤 Add User' : `✏️ Edit — ${selected?.name}`}</h3>
              <button className="btn btn-ghost btn-sm" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Full Name <span className="required">*</span></label>
                  <input id="user-name" className="form-input" value={form.name} onChange={(e) => setForm((f: any) => ({ ...f, name: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email <span className="required">*</span></label>
                  <input id="user-email" type="email" className="form-input" value={form.email} onChange={(e) => setForm((f: any) => ({ ...f, email: e.target.value }))} required disabled={modal === 'edit'} />
                </div>
                <div className="form-group">
                  <label className="form-label">Password {modal === 'edit' && <span style={{ color: 'var(--color-text-muted)', fontWeight: 400 }}>(leave blank to keep)</span>} {modal === 'create' && <span className="required">*</span>}</label>
                  <input id="user-password" type="password" className="form-input" value={form.password} onChange={(e) => setForm((f: any) => ({ ...f, password: e.target.value }))} required={modal === 'create'} />
                </div>
                <div className="form-group">
                  <label className="form-label">Role <span className="required">*</span></label>
                  <select id="user-role" className="form-select" value={form.role} onChange={(e) => setForm((f: any) => ({ ...f, role: e.target.value }))}>
                    {ROLES.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                {form.role === 'agent' && (
                  <div className="form-group">
                    <label className="form-label">Team</label>
                    <input id="user-team" className="form-input" placeholder="e.g. West Coast Team" value={form.team} onChange={(e) => setForm((f: any) => ({ ...f, team: e.target.value }))} />
                  </div>
                )}
                {formErr && <div className="form-error">⚠️ {formErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button id="btn-submit-user" type="submit" className="btn btn-primary" disabled={createMut.isPending || updateMut.isPending}>
                  {createMut.isPending || updateMut.isPending ? 'Saving...' : modal === 'create' ? 'Create User' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
