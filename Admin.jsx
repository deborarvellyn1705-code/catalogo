import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { supabase } from './supabase'
import Icon from './Icon.jsx'

const money = value => Number(value || 0) / 100
const brl = value => money(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = value => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '—'
const statusLabel = value => ({ paid: 'Paga', pending: 'Pendente', overdue: 'Atrasada', canceled: 'Cancelada' }[value] || value || '—')

function Metric({ icon, label, value, note, tone = 'lime' }) {
  return <motion.article className="surface-card admin-metric" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
    <div className="admin-metric-top"><span className={`admin-metric-icon ${tone}`}><Icon name={icon} size={19} /></span><span>{label}</span></div>
    <strong>{value}</strong><small>{note}</small>
  </motion.article>
}

function DataTable({ title, subtitle, headers, children, empty }) {
  return <section className="surface-card admin-table-card">
    <div className="admin-section-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>
    {children ? <div className="admin-table-scroll"><table className="admin-table"><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div> : <div className="admin-empty">{empty || 'Nenhum registro encontrado.'}</div>}
  </section>
}

export default function Admin({ user }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profiles, setProfiles] = useState([])
  const [invoices, setInvoices] = useState([])
  const [contracts, setContracts] = useState([])
  const [assets, setAssets] = useState([])
  const [tab, setTab] = useState('overview')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const results = await Promise.all([
      supabase.from('profiles').select('id,email,role,created_at').order('created_at', { ascending: false }),
      supabase.from('invoices').select('id,client_id,description,amount_cents,due_date,status').order('due_date', { ascending: false }),
      supabase.from('contracts').select('id,client_id,title,signed,created_at').order('created_at', { ascending: false }),
      supabase.from('assets').select('id,client_id,file_name,file_type,created_at').order('created_at', { ascending: false }),
    ])
    const [p, i, c, a] = results
    const failures = results.filter(r => r.error)
    if (p.error) setError(`Não foi possível carregar os perfis: ${p.error.message}`)
    else if (failures.length) setError(`Algumas informações não puderam ser carregadas. Verifique as políticas RLS das tabelas. ${failures.map(r => r.error.message).join(' | ')}`)
    setProfiles(p.data || []); setInvoices(i.data || []); setContracts(c.data || []); setAssets(a.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const clientProfiles = useMemo(() => profiles.filter(p => p.role !== 'admin'), [profiles])
  const filteredClients = useMemo(() => clientProfiles.filter(p => `${p.email || ''} ${p.role || ''}`.toLowerCase().includes(search.toLowerCase())), [clientProfiles, search])
  const paid = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + Number(i.amount_cents || 0), 0)
  const pending = invoices.filter(i => ['pending', 'overdue'].includes(i.status)).reduce((sum, i) => sum + Number(i.amount_cents || 0), 0)
  const nameFor = id => profiles.find(p => p.id === id)?.email || (id === user.id ? user.email : 'Cliente não identificado')

  const nav = [
    ['overview', 'home', 'Visão geral'], ['clients', 'users', 'Clientes'], ['finance', 'finance', 'Financeiro'], ['contracts', 'file', 'Contratos'], ['assets', 'image', 'Arquivos']
  ]

  return <div className="admin-workspace">
    <header className="admin-welcome">
      <div><span className="eyebrow light-eyebrow">HAWK COMPANY · ADMIN</span><h1>Seu centro de<br /><em>comando.</em></h1><p>Uma visão clara da operação e de cada relacionamento.</p></div>
      <div className="admin-welcome-art"><span>H</span><small>IDEAS HAVE<br />NO LIMITS.</small></div>
    </header>
    <div className="admin-toolbar">
      <div className="admin-tabs" role="tablist" aria-label="Seções administrativas">{nav.map(([key, icon, label]) => <button key={key} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)}><Icon name={icon} size={16}/>{label}</button>)}</div>
      <button className="admin-refresh" onClick={load} disabled={loading}><Icon name="refresh" size={16}/>{loading ? 'Atualizando' : 'Atualizar'}</button>
    </div>
    {error && <div className="admin-alert" role="alert">{error}</div>}
    {loading ? <div className="loading-inline">Carregando dados da Hawk Company...</div> : <>
      {tab === 'overview' && <>
        <div className="admin-metrics-grid">
          <Metric icon="users" label="CLIENTES" value={clientProfiles.length} note="Perfis não administrativos" tone="blue" />
          <Metric icon="finance" label="RECEBIDO" value={brl(paid)} note="Cobranças marcadas como pagas" tone="lime" />
          <Metric icon="clock" label="EM ABERTO" value={brl(pending)} note="Pendentes e atrasadas" tone="orange" />
          <Metric icon="image" label="ARQUIVOS" value={assets.length} note="Materiais enviados pelos clientes" tone="pink" />
        </div>
        <div className="admin-two-col">
          <DataTable title="Clientes recentes" subtitle="Contas cadastradas no portal" headers={['E-MAIL', 'PERFIL', 'CADASTRO']} empty="Ainda não há clientes cadastrados.">
            {clientProfiles.slice(0, 6).map(p => <tr key={p.id}><td>{p.email || 'E-mail não informado'}</td><td><span className="admin-tag">{p.role || 'client'}</span></td><td>{date(p.created_at)}</td></tr>)}
          </DataTable>
          <DataTable title="Últimas cobranças" subtitle="Movimentações financeiras" headers={['CLIENTE', 'VALOR', 'STATUS']} empty="Nenhuma cobrança cadastrada.">
            {invoices.slice(0, 6).map(i => <tr key={i.id}><td>{nameFor(i.client_id)}</td><td>{brl(i.amount_cents)}</td><td><span className={`admin-tag ${i.status || ''}`}>{statusLabel(i.status)}</span></td></tr>)}
          </DataTable>
        </div>
      </>}
      {tab === 'clients' && <DataTable title="Base de clientes" subtitle="Perfis encontrados no Supabase Authentication/Profiles" headers={['E-MAIL', 'TIPO DE ACESSO', 'DATA DE CADASTRO']} empty="Nenhum perfil de cliente encontrado.">
        <div className="admin-search-wrap"><Icon name="search" size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por e-mail ou perfil" /></div>
        {filteredClients.map(p => <tr key={p.id}><td>{p.email || 'E-mail não informado'}</td><td><span className="admin-tag">{p.role || 'client'}</span></td><td>{date(p.created_at)}</td></tr>)}
      </DataTable>}
      {tab === 'finance' && <DataTable title="Financeiro" subtitle="Cobranças registradas para todos os perfis" headers={['CLIENTE', 'DESCRIÇÃO', 'VENCIMENTO', 'VALOR', 'STATUS']} empty="Nenhuma cobrança cadastrada.">
        {invoices.map(i => <tr key={i.id}><td>{nameFor(i.client_id)}</td><td>{i.description || 'Mensalidade'}</td><td>{date(i.due_date)}</td><td>{brl(i.amount_cents)}</td><td><span className={`admin-tag ${i.status || ''}`}>{statusLabel(i.status)}</span></td></tr>)}
      </DataTable>}
      {tab === 'contracts' && <DataTable title="Contratos" subtitle="Documentos vinculados aos clientes" headers={['CLIENTE', 'DOCUMENTO', 'STATUS', 'CRIADO EM']} empty="Nenhum contrato cadastrado.">
        {contracts.map(c => <tr key={c.id}><td>{nameFor(c.client_id)}</td><td>{c.title || 'Contrato'}</td><td><span className="admin-tag">{c.signed ? 'Assinado' : 'Pendente'}</span></td><td>{date(c.created_at)}</td></tr>)}
      </DataTable>}
      {tab === 'assets' && <DataTable title="Biblioteca de arquivos" subtitle="Materiais enviados pelos clientes" headers={['CLIENTE', 'ARQUIVO', 'TIPO', 'DATA']} empty="Nenhum arquivo enviado.">
        {assets.map(a => <tr key={a.id}><td>{nameFor(a.client_id)}</td><td>{a.file_name || 'Arquivo sem nome'}</td><td>{a.file_type?.startsWith('video') ? 'Vídeo' : 'Imagem'}</td><td>{date(a.created_at)}</td></tr>)}
      </DataTable>}
    </>}
    <p className="admin-footnote">Dados carregados diretamente do Supabase. A criação de clientes, cobranças e contratos será adicionada em uma próxima etapa com validação de permissões.</p>
  </div>
}
