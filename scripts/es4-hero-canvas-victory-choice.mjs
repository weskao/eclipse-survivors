/** Dispatch trusted input to exactly the real offer that remained armed. */
export async function pressExactOfferedChoice({page,list,attribute,id,press}) {
  if(!id || !['data-choice','data-relic-claim','data-world-choice'].includes(attribute)) return false
  const exact=list.and(page.locator(`button[${attribute}=${JSON.stringify(id)}]`))
  if(!await exact.isVisible() || !await exact.isEnabled()) return false
  try { await press(exact,{timeout:2500});return true }
  catch(error) {
    // Debounce on a changing reward list; do not click a replacement at its index.
    if(error?.name==='TimeoutError') return false
    throw error
  }
}
