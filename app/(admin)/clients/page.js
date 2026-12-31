'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, Search, Upload, UserRound, X, CheckCircle2 } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const INITIAL_FORM = {
  fullName: '', phone: '', nidaId: '', address: '',
  email: '', occupation: '', guarantorName: '', guarantorPhone: '',
};
const MAX_PHOTO_BYTES = 1 * 1024 * 1024;
const validatePhone = (v) => /^255[0-9]{9}$/.test(v.replace(/\s/g, ''));
const validateNida  = (v) => v.replace(/\s/g, '').length === 20;

export default function ClientsPage() {
  const [clients, setClients]           = useState([]);
  const [form, setForm]                 = useState(INITIAL_FORM);
  const [photoFile, setPhotoFile]       = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [search, setSearch]             = useState('');
  const [loading, setLoading]           = useState(true);
  const [saving, setSaving]             = useState(false);
  const [confirmed, setConfirmed]       = useState(false);
  const [submitted, setSubmitted]       = useState(false);
  const [error, setError]               = useState('');
  const [editingClientId, setEditingClientId] = useState(null);
  const fileInputRef = useRef(null);

  const loadClients = async () => {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('office_clients').select('*').order('created_at', { ascending: false });
    setClients(data || []);
    setLoading(false);
  };

  useEffect(() => { loadClients(); }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) { setError('Picha ni kubwa — max 1 MB.'); return; }
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      setError('Format: JPEG, PNG, au WEBP tu.'); return;
    }
    setError('');
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const uploadPhoto = async (supabase, clientId) => {
    if (!photoFile) return null;
    const ext  = photoFile.name.split('.').pop();
    const path = `${clientId}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from('client-photos').upload(path, photoFile, { upsert: true, contentType: photoFile.type });
    if (upErr) throw new Error(upErr.message);
    return supabase.storage.from('client-photos').getPublicUrl(path).data.publicUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confirmed && !editingClientId) return;
    setSaving(true); setError('');
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Haujaingia.');

      let photoUrl = editingClientId
        ? clients.find((c) => c.id === editingClientId)?.photo_url || null
        : null;

      const payload = {
        full_name: form.fullName.trim(), phone: form.phone.trim(),
        nida_id: form.nidaId.trim(), address: form.address.trim(),
        email: form.email.trim() || null, occupation: form.occupation.trim(),
        guarantor_name: form.guarantorName.trim() || null,
        guarantor_phone: form.guarantorPhone.trim() || null,
      };

      if (editingClientId) {
        if (photoFile) photoUrl = await uploadPhoto(supabase, editingClientId);
        const { error: upErr } = await supabase.from('office_clients')
          .update({ ...payload, photo_url: photoUrl }).eq('id', editingClientId);
        if (upErr) throw new Error(upErr.message);
      } else {
        const { data: nc, error: insErr } = await supabase.from('office_clients')
          .insert({ ...payload, created_by: user.id }).select('id').single();
        if (insErr) throw new Error(insErr.message);
        if (photoFile) {
          photoUrl = await uploadPhoto(supabase, nc.id);
          await supabase.from('office_clients').update({ photo_url: photoUrl }).eq('id', nc.id);
        }
      }

      setForm(INITIAL_FORM); setPhotoFile(null); setPhotoPreview(null);
      setConfirmed(false); setEditingClientId(null); setSubmitted(true);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadClients();
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err) {
      setError(err.message || 'Imeshindwa kuhifadhi.');
    } finally { setSaving(false); }
  };

  const editClient = (client) => {
    setEditingClientId(client.id);
    setForm({
      fullName: client.full_name || '', phone: client.phone || '',
      nidaId: client.nida_id || '', address: client.address || '',
      email: client.email || '', occupation: client.occupation || '',
      guarantorName: client.guarantor_name || '', guarantorPhone: client.guarantor_phone || '',
    });
    setPhotoPreview(client.photo_url || null);
    setPhotoFile(null); setConfirmed(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingClientId(null); setForm(INITIAL_FORM);
    setPhotoFile(null); setPhotoPreview(null);
    setConfirmed(false); setError('');
  };

  const isFormFilled = form.fullName && form.phone && form.nidaId && form.address && form.occupation;
  const phoneError   = !!(form.phone  && !validatePhone(form.phone));
  const nidaError    = !!(form.nidaId && !validateNida(form.nidaId));

  const filtered = clients.filter((c) =>
    [c.full_name, c.phone, c.nida_id, c.email].filter(Boolean)
      .some((v) => v.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Clients</h1>
        <p className="mt-1 text-sm text-neutral-400">Sajili na simamia wateja wa ofisi.</p>
      </div>

      {/* FORM — juu full width */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2 text-amber-400">
                <Plus size={18} />
              </div>
              <div>
                <h2 className="font-semibold">{editingClientId ? 'Hariri Mteja' : 'Sajili Mteja'}</h2>
                <p className="text-xs text-neutral-500">Jaza taarifa za mkopaji.</p>
              </div>
            </div>
            {editingClientId && (
              <button type="button" onClick={cancelEdit} className="rounded-lg p-1.5 text-neutral-500 hover:text-white">
                <X size={16} />
              </button>
            )}
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>
          )}

          {/* Photo + fields row: fields kushoto, picha kulia */}
          <div className="flex gap-6">

            {/* Fields — kushoto, 2x2 grid */}
            <div className="flex-1 grid grid-cols-2 gap-4">
              {/* Full name */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">Jina Kamili</label>
                <input type="text" required value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-sm text-white outline-none focus:border-amber-500" />
              </div>

              {/* Phone */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Simu <span className="text-neutral-600 normal-case font-normal">(255...)</span>
                </label>
                <input type="tel" required value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="255773753292"
                  className={`w-full rounded-xl border px-4 py-3.5 text-sm text-white outline-none transition ${
                    phoneError ? 'border-rose-500 bg-rose-500/5' : 'border-neutral-800 bg-neutral-900 focus:border-amber-500'
                  }`}
                />
                {form.phone && phoneError && <p className="mt-1 text-[10px] text-rose-400">Muundo: 255 + namba 9 (jumla 12)</p>}
              </div>

              {/* NIDA */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  NIDA <span className="text-neutral-600 normal-case font-normal">(herufi 20)</span>
                </label>
                <input type="text" required value={form.nidaId}
                  onChange={(e) => setForm((p) => ({ ...p, nidaId: e.target.value }))}
                  maxLength={20} placeholder="12345678901234567890"
                  className={`w-full rounded-xl border px-4 py-3.5 text-sm text-white outline-none transition ${
                    nidaError ? 'border-rose-500 bg-rose-500/5' : 'border-neutral-800 bg-neutral-900 focus:border-amber-500'
                  }`} />
                <p className={`mt-1 text-[10px] ${nidaError ? 'text-rose-400' : 'text-neutral-600'}`}>
                  {form.nidaId.replace(/\s/g,'').length}/20
                </p>
              </div>

              {/* Address */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">Makazi</label>
                <input type="text" required value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-sm text-white outline-none focus:border-amber-500" />
              </div>

              {/* Email */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Barua Pepe <span className="text-neutral-600 font-normal">(si lazima)</span>
                </label>
                <input type="email" value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-sm text-white outline-none focus:border-amber-500" />
              </div>

              {/* Occupation */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-neutral-300">Kazi / Biashara</label>
                <input type="text" required value={form.occupation}
                  onChange={(e) => setForm((p) => ({ ...p, occupation: e.target.value }))}
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-sm text-white outline-none focus:border-amber-500" />
              </div>
            </div>

            {/* Photo upload — kulia */}
            <div className="flex flex-col gap-2 w-44 shrink-0">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-300">Picha ya Passport</label>
              {photoPreview ? (
                <div className="relative flex-1 min-h-[200px] overflow-hidden rounded-2xl border border-neutral-700">
                  <img src={photoPreview} alt="preview" className="h-full w-full object-cover" />
                  <button type="button"
                    onClick={() => { setPhotoFile(null); setPhotoPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                    className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black">
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => fileInputRef.current?.click()}
                  className="flex flex-1 min-h-[200px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-700 bg-neutral-900 text-neutral-500 hover:border-amber-500/50 hover:text-amber-400 transition-colors">
                  <Upload size={20} />
                  <span className="text-xs font-semibold">Pakia picha</span>
                  <span className="text-[10px] text-center px-2">JPEG, PNG, WEBP · 1MB</span>
                </button>
              )}
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
            </div>
          </div>

          {/* Guarantor — 2 columns */}
          <div className="mt-4 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-neutral-300">Mdhamini</p>
            <div className="grid grid-cols-2 gap-4">
              {[
                ['guarantorName', 'Jina la Mdhamini', 'text'],
                ['guarantorPhone', 'Simu ya Mdhamini', 'tel'],
              ].map(([name, label, type]) => (
                <div key={name}>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">{label}</label>
                  <input
                    type={type} value={form[name]}
                    onChange={(e) => setForm((p) => ({ ...p, [name]: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3.5 text-sm text-white outline-none focus:border-amber-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Confirm checkbox */}
          {!editingClientId && (
            <label className={`mt-5 flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
              confirmed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-neutral-800 bg-neutral-900/40'
            }`}>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                disabled={!isFormFilled}
                className="h-4 w-4 rounded accent-emerald-500"
              />
              <span className={`text-xs font-semibold ${confirmed ? 'text-emerald-400' : 'text-neutral-500'}`}>
                Nathibitisha taarifa za mteja ni sahihi
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={saving || (!confirmed && !editingClientId)}
            className="mt-4 w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-40 transition-all"
          >
            {saving ? 'Inahifadhi...' : editingClientId ? 'Hifadhi mabadiliko' : 'Sajili mteja'}
          </button>
        </form>

      {/* TABLE — chini full width */}
      <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">

          {/* Success message */}
          {submitted && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-400">
              <CheckCircle2 size={14} />
              Mteja amesajiliwa — orodha imesasishwa.
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
            <div>
              <h2 className="font-semibold">Wateja Waliosajiliwa</h2>
              <p className="text-xs text-neutral-500">{clients.length} wateja wote</p>
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Tafuta mteja"
                className="rounded-xl border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-800 text-neutral-500">
                <tr>
                  <th className="pb-3">Mteja</th>
                  <th className="pb-3">Simu</th>
                  <th className="pb-3">NIDA / ID</th>
                  <th className="pb-3">Mdhamini</th>
                  <th className="pb-3">Kazi</th>
                  <th className="pb-3">Hatua</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((client) => (
                  <tr key={client.id} className="border-b border-neutral-800/60 hover:bg-neutral-900/30 transition-colors">
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                          {client.photo_url ? (
                            <img src={client.photo_url} alt={client.full_name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-amber-400">
                              <UserRound size={16} />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{client.full_name}</p>
                          <p className="text-neutral-500">{client.email || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-neutral-300">{client.phone}</td>
                    <td className="py-3 text-neutral-300">{client.nida_id}</td>
                    <td className="py-3 text-neutral-300">
                      {client.guarantor_name ? (
                        <div>
                          <p>{client.guarantor_name}</p>
                          <p className="text-neutral-500">{client.guarantor_phone || '—'}</p>
                        </div>
                      ) : '—'}
                    </td>
                    <td className="py-3 text-neutral-300">{client.occupation}</td>
                    <td className="py-3">
                      <button
                        onClick={() => editClient(client)}
                        className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-400 hover:bg-amber-500/20"
                      >
                        Hariri
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && filtered.length === 0 && (
              <p className="py-10 text-center text-sm text-neutral-600">Hakuna wateja waliopatikana.</p>
            )}
          </div>
      </div>
    </div>
  );
}
