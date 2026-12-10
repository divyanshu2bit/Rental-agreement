import { currentUser, ownerData, signOutLink, showError } from './common.js'

const el = id => document.getElementById(id)
const today = new Date(); today.setHours(0, 0, 0, 0)
const daysLeft = value => { const d = new Date(`${value}T00:00:00`); return Number.isNaN(d.getTime()) ? null : Math.round((d - today) / 86400000) }
const fmtDate = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const safe = value => String(value ?? '')

function addCell(row, value, className = '') {
  const cell = document.createElement('td')
  if (className) cell.className = className
  cell.textContent = value
  row.appendChild(cell)
}

async function loadDashboard() {
  try {
    const user = await currentUser()
    signOutLink()
    const data = await ownerData(user)
    const profile = (await import('../lib/supabase.ts')).supabase
    const { data: person } = await profile.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
    const name = person?.full_name || user.email || 'Property Owner'
    document.querySelector('.user-profile strong')?.replaceChildren(document.createTextNode(name))
    const avatar = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
    document.querySelectorAll('.user-avatar,.header-avatar').forEach(node => node.textContent = avatar)
    el('currentDate').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

    const active = data.agreements.filter(row => row.status === 'active' && (daysLeft(row.end_date) ?? 0) >= 0)
    const expiring = active.filter(row => daysLeft(row.end_date) <= 30)
    el('propertyCount').textContent = data.properties.length
    el('tenantCount').textContent = new Set(data.tenancies.map(row => row.tenant_id)).size
    el('agreementCount').textContent = active.length
    el('expiringCount').textContent = expiring.length

    const tenants = new Map(data.tenants.map(row => [row.id, row]))
    const properties = new Map(data.properties.map(row => [row.id, row]))
    const tenancies = new Map(data.tenancies.map(row => [row.id, row]))
    const body = el('recentAgreementsBody')
    body.replaceChildren()
    const recent = [...data.agreements].sort((a, b) => String(b.start_date).localeCompare(String(a.start_date))).slice(0, 5)
    el('dashboardNoAgreements').style.display = recent.length ? 'none' : 'block'
    recent.forEach(agreement => {
      const tenancy = tenancies.get(agreement.tenancy_id)
      const tenant = tenants.get(tenancy?.tenant_id)
      const property = properties.get(tenancy?.property_id)
      const remaining = daysLeft(agreement.end_date)
      const isExpiring = agreement.status === 'active' && remaining !== null && remaining >= 0 && remaining <= 30
      const row = document.createElement('tr')
      addCell(row, tenant?.full_name || 'Tenant')
      addCell(row, property?.name || 'Property')
      addCell(row, `₹${Number(agreement.rent_amount).toLocaleString('en-IN')}`)
      addCell(row, fmtDate(agreement.start_date))
      addCell(row, fmtDate(agreement.end_date))
      const status = document.createElement('td')
      const badge = document.createElement('span')
      badge.className = `status-badge ${isExpiring ? 'expiring-status' : agreement.status === 'active' ? 'active-status' : 'expired-status'}`
      badge.textContent = isExpiring ? 'Expiring Soon' : agreement.status[0].toUpperCase() + agreement.status.slice(1)
      status.appendChild(badge); row.appendChild(status); body.appendChild(row)
    })

    const expContainer = el('upcomingExpirations')
    expContainer.replaceChildren()
    if (!expiring.length) {
      const card = document.createElement('div'); card.className = 'expiration-card'
      const text = document.createElement('p'); text.textContent = 'No agreements are expiring in the next 30 days.'
      card.appendChild(text); expContainer.appendChild(card)
    } else expiring.forEach(agreement => {
      const tenancy = tenancies.get(agreement.tenancy_id)
      const tenant = tenants.get(tenancy?.tenant_id)
      const property = properties.get(tenancy?.property_id)
      const days = daysLeft(agreement.end_date)
      const card = document.createElement('div'); card.className = 'expiration-card'
      const info = document.createElement('div'); info.className = 'expiration-info'
      const icon = document.createElement('div'); icon.className = 'expiration-icon'; icon.textContent = '!'
      const detail = document.createElement('div')
      const title = document.createElement('h3'); title.textContent = tenant?.full_name || 'Tenant'
      const description = document.createElement('p'); description.textContent = `${property?.name || 'Property'} · Agreement ends ${fmtDate(agreement.end_date)}`
      detail.append(title, description); info.append(icon, detail)
      const badge = document.createElement('span'); badge.className = 'days-left'; badge.textContent = `${days} ${days === 1 ? 'day' : 'days'} left`
      card.append(info, badge); expContainer.appendChild(card)
    })
  } catch (error) { showError(error) }
}

document.addEventListener('DOMContentLoaded', loadDashboard)
