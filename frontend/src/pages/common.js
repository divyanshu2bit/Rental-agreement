import { supabase } from '../lib/supabase.ts'
export { supabase }

export async function currentUser() {
  if (!supabase) { window.location.replace('/'); throw new Error('Supabase is not configured.') }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!data.session) { window.location.replace('/'); throw new Error('Please sign in.') }
  return data.session.user
}

export async function ownerData(user) {
  const { data: properties, error: propertiesError } = await supabase.from('properties').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
  if (propertiesError) throw propertiesError
  const propertyIds = (properties || []).map(row => row.id)
  if (!propertyIds.length) return { properties: [], tenancies: [], tenants: [], agreements: [] }
  const { data: tenancies, error: tenanciesError } = await supabase.from('tenancies').select('*').in('property_id', propertyIds)
  if (tenanciesError) throw tenanciesError
  const tenancyRows = tenancies || []
  const tenantIds = [...new Set(tenancyRows.map(row => row.tenant_id))]
  const tenancyIds = tenancyRows.map(row => row.id)
  const [tenantResult, agreementResult] = await Promise.all([
    tenantIds.length ? supabase.from('profiles').select('id,full_name,phone').in('id', tenantIds) : Promise.resolve({ data: [], error: null }),
    tenancyIds.length ? supabase.from('agreements').select('*').in('tenancy_id', tenancyIds).order('end_date', { ascending: true }) : Promise.resolve({ data: [], error: null }),
  ])
  if (tenantResult.error) throw tenantResult.error
  if (agreementResult.error) throw agreementResult.error
  return { properties: properties || [], tenancies: tenancyRows, tenants: tenantResult.data || [], agreements: agreementResult.data || [] }
}

export function signOutLink() {
  document.querySelectorAll('.logout-link').forEach(link => link.addEventListener('click', async event => {
    event.preventDefault()
    await supabase.auth.signOut()
    window.location.assign('/')
  }))
}

export function showError(error) {
  console.error(error)
  alert(error?.message || 'Could not load your Supabase records.')
}

