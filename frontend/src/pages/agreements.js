import { currentUser, ownerData, signOutLink, showError, supabase } from './common.js'

const form = document.getElementById('agreementForm')
const modal = document.getElementById('agreementModal')
const body = document.getElementById('agreementTableBody')
let records = { properties: [], tenants: [], tenancies: [], agreements: [] }
let agreements = []
let user
const today = new Date(); today.setHours(0,0,0,0)
const daysUntil = value => Math.round((new Date(`${value}T00:00:00`) - today) / 86400000)
const fmt = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—'
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]))
const tenantById = id => records.tenants.find(item => item.id === id)
const propertyById = id => records.properties.find(item => item.id === id)
const tenancyById = id => records.tenancies.find(item => item.id === id)

async function load() {
  try {
    user = await currentUser(); signOutLink(); records = await ownerData(user)
    agreements = records.agreements.map(row => {
      const tenancy = tenancyById(row.tenancy_id)
      return { id: row.id, tenancyId: row.tenancy_id, tenantId: tenancy?.tenant_id, propertyId: tenancy?.property_id, rent: row.rent_amount, deposit: row.deposit_amount, startDate: row.start_date, endDate: row.end_date, status: row.status }
    })
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'})
    display()
  } catch (error) { showError(error) }
}

function dropdowns() {
  const tenants = document.getElementById('agreementTenant')
  const properties = document.getElementById('agreementProperty')
  tenants.replaceChildren(new Option('Select Tenant', ''))
  properties.replaceChildren(new Option('Select Property', ''))
  const tenancyOptions = records.tenancies.map(link => ({ link, tenant: tenantById(link.tenant_id), property: propertyById(link.property_id) })).filter(item => item.tenant && item.property)
  const uniqueTenants = [...new Map(tenancyOptions.map(item => [item.link.tenant_id, item.tenant])).values()]
  const uniqueProperties = [...new Map(tenancyOptions.map(item => [item.link.property_id, item.property])).values()]
  uniqueTenants.forEach(item => tenants.add(new Option(item.full_name || 'Tenant', item.id)))
  uniqueProperties.forEach(item => properties.add(new Option(item.name, item.id)))
}

function openForm(agreement) {
  form.reset(); dropdowns()
  document.getElementById('agreementId').value = agreement?.id || ''
  document.getElementById('agreementModalTitle').textContent = agreement ? 'Edit Agreement' : 'Add Agreement'
  if (agreement) {
    document.getElementById('agreementTenant').value = agreement.tenantId
    document.getElementById('agreementProperty').value = agreement.propertyId
    document.getElementById('agreementRent').value = agreement.rent
    document.getElementById('agreementDeposit').value = agreement.deposit
    document.getElementById('agreementStartDate').value = agreement.startDate
    document.getElementById('agreementEndDate').value = agreement.endDate
    document.getElementById('agreementStatus').value = agreement.status === 'active' ? 'Active' : agreement.status === 'expired' ? 'Expired' : 'Pending'
  }
  modal.classList.add('active')
}
function closeForm() { modal.classList.remove('active') }
document.getElementById('openAgreementForm').addEventListener('click', () => openForm())
document.getElementById('closeAgreementForm').addEventListener('click', closeForm)
document.getElementById('cancelAgreementForm').addEventListener('click', closeForm)
modal.addEventListener('click', event => { if (event.target === modal) closeForm() })

form.addEventListener('submit', async event => {
  event.preventDefault()
  const tenantId = document.getElementById('agreementTenant').value
  const propertyId = document.getElementById('agreementProperty').value
  const tenancy = records.tenancies.find(item => item.tenant_id === tenantId && item.property_id === propertyId)
  if (!tenancy) { alert('This tenant and property do not have a linked tenancy yet. Link them first.'); return }
  const startDate = document.getElementById('agreementStartDate').value
  const endDate = document.getElementById('agreementEndDate').value
  if (endDate <= startDate) { alert('End date must be after the start date.'); return }
  const endDays = daysUntil(endDate)
  const statusLabel = document.getElementById('agreementStatus').value
  const payload = { tenancy_id: tenancy.id, rent_amount: Number(document.getElementById('agreementRent').value), deposit_amount: Number(document.getElementById('agreementDeposit').value), start_date: startDate, end_date: endDate, status: endDays < 0 ? 'expired' : statusLabel.toLowerCase(), created_by: user.id }
  const id = document.getElementById('agreementId').value
  const result = id ? await supabase.from('agreements').update(payload).eq('id', id) : await supabase.from('agreements').insert(payload)
  if (result.error) { showError(result.error); return }
  closeForm(); await load()
})

function display() {
  const query = document.getElementById('agreementSearch').value.trim().toLowerCase()
  const filtered = agreements.filter(row => `${tenantById(row.tenantId)?.full_name || ''} ${propertyById(row.propertyId)?.name || ''}`.toLowerCase().includes(query))
  body.replaceChildren()
  document.getElementById('emptyAgreements').style.display = filtered.length ? 'none' : 'block'
  filtered.forEach(agreement => {
    const status = agreement.status || 'active'
    const days = daysUntil(agreement.endDate)
    const expiring = status === 'active' && days >= 0 && days <= 30
    const statusText = expiring ? 'Expiring Soon' : status[0].toUpperCase() + status.slice(1)
    const row = document.createElement('tr')
    row.innerHTML = `<td>${escapeHTML(tenantById(agreement.tenantId)?.full_name || 'Tenant')}</td><td>${escapeHTML(propertyById(agreement.propertyId)?.name || 'Property')}</td><td>₹${Number(agreement.rent).toLocaleString('en-IN')}</td><td>₹${Number(agreement.deposit).toLocaleString('en-IN')}</td><td>${fmt(agreement.startDate)}</td><td>${fmt(agreement.endDate)}</td><td><span class="tenant-status ${expiring ? 'expiring' : escapeHTML(status)}">${escapeHTML(statusText)}</span></td><td class="tenant-actions"><button type="button" class="tenant-edit" data-action="edit" data-id="${escapeHTML(agreement.id)}">Edit</button><button type="button" class="tenant-delete" data-action="terminate" data-id="${escapeHTML(agreement.id)}">End</button></td>`
    body.appendChild(row)
  })
  document.getElementById('totalAgreements').textContent = agreements.length
  document.getElementById('activeAgreements').textContent = agreements.filter(item => item.status === 'active').length
  document.getElementById('expiredAgreements').textContent = agreements.filter(item => item.status === 'expired' || item.status === 'terminated').length
}

body.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]'); if (!button) return
  const agreement = agreements.find(item => item.id === button.dataset.id); if (!agreement) return
  if (button.dataset.action === 'edit') { openForm(agreement); return }
  if (confirm('End this agreement? The record will remain in your history.')) {
    const { error } = await supabase.from('agreements').update({ status: 'terminated' }).eq('id', agreement.id)
    if (error) showError(error); else await load()
  }
})
document.getElementById('agreementSearch').addEventListener('input', display)
document.getElementById('printAllAgreements').addEventListener('click', () => window.print())
document.addEventListener('DOMContentLoaded', load)
