import { plan, execute } from '../runner.mjs'
for (const source of ['fixed', 'demo'])
  for (const lang of ['ta', 'ar', 'en', 'de', 'hi']) {
    const jobs = plan({
      source,
      languages: [lang],
      devices: [
        [320, 568],
        [360, 800],
        [390, 844],
        [430, 932],
        [768, 1024],
        [1366, 768],
        [1440, 900],
        [1920, 1080],
        [412, 915],
      ],
      settings: {
        accessibility: true,
        layout: true,
        spacing: true,
        scale: 200,
        expansion: 50,
        rtl: false,
      },
    })
    let completed = 0
    await execute(jobs, new AbortController().signal, (e) => {
      if (!e.run) return
      completed++
      const rules = e.run.issues.map((i) => i.rule)
      console.log(source, lang, e.run.width, e.run.error || 'ok', rules.join(','))
      if (
        e.run.error ||
        (source === 'fixed'
          ? rules.length
          : !rules.includes('text-clip') ||
            !rules.includes('label') ||
            !rules.some((r) => r.includes('contrast')))
      )
        process.exitCode = 1
    })
    if (completed !== jobs.length) process.exitCode = 1
  }
