import { currentUser, signOutLink, showError, supabase } from './common.js'
async function load() {
  try {
    const user = await currentUser(); signOutLink()
    const { data: tenancies, error: tenancyError } = await supabase.from('tenancies').select('id,property_id').eq('tenant_id', user.id)
    if (tenancyError) throw tenancyError
    const links = tenancies || []
    const ids = links.map(row => row.id)
    const propertyIds = [...new Set(links.map(row => row.property_id))]
    const [agreementsResult, propertiesResult] = await Promise.all([
      ids.length ? supabase.from('agreements').select('*').in('tenancy_id', ids).order('start_date', { ascending: false }) : Promise.resolve({ data: [], error: null }),
      propertyIds.length ? supabase.from('properties').select('id,name,city').in('id', propertyIds) : Promise.resolve({ data: [], error: null }),
    ])
    if (agreementsResult.error) throw agreementsResult.error
    if (propertiesResult.error) throw propertiesResult.error
    const properties = new Map((propertiesResult.data || []).map(item => [item.id, item]))
    const tenancyById = new Map(links.map(item => [item.id, item]))
    const rows = document.getElementById('tenantAgreements'); rows.replaceChildren()
    const items = agreementsResult.data || []
    document.getElementById('emptyTenantAgreements').style.display = items.length ? 'none' : 'block'
    for (const agreement of items) {
      const property = properties.get(tenancyById.get(agreement.tenancy_id)?.property_id)
      const values = [property ? `${property.name}, ${property.city}` : 'Property', `₹${Number(agreement.rent_amount).toLocaleString('en-IN')}`, `₹${Number(agreement.deposit_amount).toLocaleString('en-IN')}`, agreement.start_date, agreement.end_date, agreement.status]
      const row = document.createElement('tr')
      values.forEach(value => { const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell) })
      rows.appendChild(row)
    }
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
  } catch (error) { showError(error) }
}
document.addEventListener('DOMContentLoaded', load)
