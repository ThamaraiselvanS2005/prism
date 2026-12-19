import { plan, execute } from '../runner.mjs'
for (const scenario of ['store', 'dashboard', 'account', 'portfolio']) {
  for (const source of ['lab', 'lab-fixed']) {
    const jobs = plan({
      source,
      scenario,
      languages: ['en', 'ta', 'de', 'ar', 'hi'],
      devices: [[360, 800]],
      baseline: true,
      settings: {
        accessibility: true,
        keyboard: true,
        layout: true,
        scale: 200,
        expansion: 0,
        spacing: true,
        rtl: false,
      },
    })
    let count = 0
    await execute(jobs, new AbortController().signal, (e) => {
      if (!e.run) return
      const { lang, variant, status, focusOrder, issues, error } = e.run
      count++
      console.log(
        scenario,
        source,
        lang,
        variant,
        status,
        focusOrder?.length,
        issues.map((i) => i.rule).join(',') || '-',
        error || '',
      )
      if (
        error ||
        status !== 'Completed' ||
        !focusOrder?.length ||
        (source === 'lab' ? issues.length === 0 : issues.length > 0)
      )
        process.exitCode = 1
    })
    if (count !== jobs.length) process.exitCode = 1
  }
}
