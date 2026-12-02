export async function runHallProfiles(driver, options, profiles, check) {
  for (const profile of profiles) {
    const browser = await driver.launch(options)
    try { await check(browser, profile) }
    finally { await browser.close() }
  }
}
