import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useApp } from '../../lib/app'
import { source } from '../../lib/data'
import { resetStore } from '../../lib/demoStore'
import Products from './Products'
import { Brands, Categories } from './Lists'
import { Clients, Orders } from './ClientsOrders'
import Texts from './Texts'
import Look from './Look'

export default function Admin() {
  const { profile, isAdmin, demo } = useApp()
  if (!isAdmin) return <div className="page"><h2>Area riservata</h2><p>{profile ? 'Questo account non è amministratore.' : 'Accedi con un account amministratore.'}</p>
    <p><Link className="btn" to="/accedi">Accedi</Link>{demo && <span className="count"> (demo: admin@demo.it / demo)</span>}</p></div>
  const tabs: [string, string][] = [['articoli', 'Articoli'], ['marchi', 'Marchi'], ['categorie', 'Categorie'], ['clienti', 'Clienti'], ['ordini', 'Ordini'], ['testi', 'Testi del sito'], ['aspetto', 'Aspetto e PDF']]
  return <><h2 className="h2">Amministrazione</h2>
    <nav className="tabs admin-tabs" aria-label="Amministrazione">{tabs.map(([to, l]) => <NavLink key={to} to={to} className="tab">{l}</NavLink>)}</nav>
    <Routes><Route index element={<Navigate to="articoli" replace />} /><Route path="articoli" element={<Products />} /><Route path="marchi" element={<Brands />} /><Route path="categorie" element={<Categories />} /><Route path="clienti" element={<Clients />} /><Route path="ordini" element={<Orders />} /><Route path="testi" element={<Texts />} /><Route path="aspetto" element={<Look />} /></Routes>
    {demo && source.mode === 'demo' && <p className="count" style={{ marginTop: 24 }}>Modalità demo: le modifiche restano solo in questo browser. <button className="lnk" onClick={() => { resetStore(); location.reload() }}>Ripristina i dati iniziali</button></p>}
  </>
}
