import { currentUser, ownerData, signOutLink, showError, supabase } from './common.js'
const modal = document.getElementById('propertyModal')
const form = document.getElementById('propertyForm')
const close = () => modal.classList.remove('active')
document.getElementById('addProperty').addEventListener('click', () => modal.classList.add('active'))
document.getElementById('closeProperty').addEventListener('click', close)
document.getElementById('cancelProperty').addEventListener('click', close)
modal.addEventListener('click', event => { if (event.target === modal) close() })
form.addEventListener('submit', async event => {
  event.preventDefault()
  try {
    const user = await currentUser()
    const { error } = await supabase.from('properties').insert({ owner_id: user.id, name: document.getElementById('propertyName').value.trim(), address_line1: document.getElementById('address').value.trim(), city: document.getElementById('city').value.trim(), bedrooms: document.getElementById('bedrooms').value ? Number(document.getElementById('bedrooms').value) : null })
    if (error) throw error
    form.reset(); close(); await load()
  } catch (error) { showError(error) }
})
async function load() {
  try {
    const user = await currentUser(); signOutLink()
    const { properties } = await ownerData(user)
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
    const rows = document.getElementById('propertyRows'); rows.replaceChildren()
    document.getElementById('emptyProperties').style.display = properties.length ? 'none' : 'block'
    properties.forEach(item => {
      const row = document.createElement('tr')
      for (const value of [item.name, item.address_line1, item.city, item.bedrooms ?? '—']) { const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell) }
      rows.appendChild(row)
    })
  } catch (error) { showError(error) }
}
document.addEventListener('DOMContentLoaded', load)
