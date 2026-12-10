import { currentUser, ownerData, signOutLink, showError } from './common.js'
async function load() {
  try {
    const user = await currentUser(); signOutLink()
    const data = await ownerData(user)
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
    const people = new Map(data.tenants.map(item => [item.id, item]))
    const places = new Map(data.properties.map(item => [item.id, item]))
    const rows = document.getElementById('tenantRows'); rows.replaceChildren()
    document.getElementById('emptyTenants').style.display = data.tenancies.length ? 'none' : 'block'
    data.tenancies.forEach(link => {
      const person = people.get(link.tenant_id); const property = places.get(link.property_id)
      const row = document.createElement('tr')
      for (const value of [person?.full_name || 'Tenant', person?.phone || '—', property?.name || 'Property', link.status]) { const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell) }
      rows.appendChild(row)
    })
  } catch (error) { showError(error) }
}
document.addEventListener('DOMContentLoaded', load)
