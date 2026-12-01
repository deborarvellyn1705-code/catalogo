import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { supabase } from './supabase'
import Icon from './Icon.jsx'
import Login from './Login.jsx'
import Admin from './Admin.jsx'
import { Inicio, Financeiro, Contrato, Arquivos, Instagram } from './Paginas.jsx'

const CLIENT_MENU = [
  ['/', 'home', 'Visão geral'], ['/financeiro', 'finance', 'Financeiro'], ['/contrato', 'file', 'Contrato'], ['/arquivos', 'image', 'Arquivos'], ['/instagram', 'instagram', 'Instagram'],
]
const ADMIN_MENU = [['/admin', 'home', 'Visão geral']]

function Brand({ compact = false }) {
  return <div className={`brand-lockup ${compact ? 'brand-lockup-compact' : ''}`}><div className="brand-mark" aria-hidden="true"><span>H</span><i /></div>{!compact && <div className="brand-wordmark"><strong>HAWK</strong><span>COMPANY</span></div>}</div>
}

function Shell({ session, profile, admin = false }) {
  const location = useLocation()
  const user = session.user
  const nome = profile?.company_name || profile?.full_name || profile?.name || user.email || (admin ? 'Admin' : 'cliente')
  const menu = admin ? ADMIN_MENU : CLIENT_MENU
  const current = admin ? (location.pathname === '/admin' ? 'Visão geral' : 'Admin') : (CLIENT_MENU.find(([to]) => to === location.pathname)?.[2] || 'Seu espaço')
  return <div className="portal-shell">
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand /></div>
      <div className="sidebar-label">{admin ? 'ADMINISTRAÇÃO' : 'SEU ESPAÇO'}</div>
      <nav className="side-nav" aria-label="Navegação principal">
        {menu.map(([to, ico, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}><span className="nav-icon"><Icon name={ico} size={19} /></span><span>{label}</span>{to === location.pathname && <span className="nav-indicator" />}</NavLink>)}
        {admin && <div className="admin-sidebar-caption">PAINEL PRIVADO</div>}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><span className="note-spark"><Icon name="sparkle" size={20} /></span><p>{admin ? <>Sua operação.<br/>Em boas mãos.</> : <>Boas ideias merecem<br />um espaço à altura.</>}</p></div>
        <button onClick={() => supabase.auth.signOut()} className="logout-button"><Icon name="logout" size={18} /> Sair da conta</button>
        <span className="sidebar-version">HAWK COMPANY · {admin ? 'ADMIN' : 'CLIENT AREA'}</span>
      </div>
    </aside>
    <div className="portal-main">
      <header className="topbar"><div className="mobile-brand"><Brand /></div><div className="breadcrumb"><span>{admin ? 'HAWK ADMIN' : 'ESPAÇO DO CLIENTE'}</span><b>/</b>{current}</div><div className="topbar-user"><div className="user-avatar">{String(nome).charAt(0).toUpperCase()}</div><div className="user-meta"><strong>{nome}</strong><span>{admin ? 'Administradora' : 'Área do cliente'}</span></div></div></header>
      <main className="page-container">
        <motion.div key={`${admin ? 'admin' : 'client'}-${location.pathname}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
          {admin ? <Routes><Route path="/admin" element={<Admin user={user} />} /><Route path="*" element={<Navigate to="/admin" replace />} /></Routes> : <Routes>
            <Route path="/" element={<Inicio user={user} nome={nome} />} /><Route path="/financeiro" element={<Financeiro user={user} />} /><Route path="/contrato" element={<Contrato user={user} />} /><Route path="/arquivos" element={<Arquivos user={user} />} /><Route path="/instagram" element={<Instagram />} /><Route path="*" element={<Navigate to="/" replace />} />
          </Routes>}
        </motion.div>
        <footer className="page-footer"><span>HAWK COMPANY</span><span>Creative minds. Bold ideas.</span></footer>
      </main>
    </div>
    <nav className="mobile-nav" aria-label="Navegação mobile">{menu.map(([to, ico, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}><span><Icon name={ico} size={19} /></span><small>{label === 'Visão geral' ? 'Início' : label}</small></NavLink>)}<button className="mobile-nav-item mobile-logout" onClick={() => supabase.auth.signOut()}><span><Icon name="logout" size={19} /></span><small>Sair</small></button></nav>
  </div>
}

function AppContent() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => sub.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!session) { setProfile(null); setProfileError(''); return }
    let active = true
    setProfileLoading(true); setProfileError('')
    supabase.from('profiles').select('id,email,role,created_at').eq('id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        setProfile(data || null)
        if (error) setProfileError(error.message)
        else if (!data) setProfileError('Seu usuário autenticado ainda não possui um perfil em profiles.')
        setProfileLoading(false)
      })
    return () => { active = false }
  }, [session])
  if (session === undefined || (session && profileLoading)) return <div className="loading-screen"><Brand /><span>Preparando seu espaço...</span></div>
  if (!session) return <Login />
  if (profileError || !profile) return <div className="loading-screen"><Brand /><span>{profileError || 'Não foi possível carregar seu perfil.'}</span><button className="button-secondary" onClick={() => supabase.auth.signOut()}>Sair e tentar novamente</button></div>
  const isAdmin = profile.role === 'admin'
  return <Shell key={session.user.id} session={session} profile={profile} admin={isAdmin} />
}

export default function App() { return <BrowserRouter><AppContent /></BrowserRouter> }
