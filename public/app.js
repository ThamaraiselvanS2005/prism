const $ = (id) => document.getElementById(id)
const read = (id) => $(id).value
const checked = (id) => $(id).checked
const languages = {
  en: 'English',
  ta: 'Tamil',
  de: 'German',
  ar: 'Arabic',
  hi: 'Hindi',
  ml: 'Malayalam',
  te: 'Telugu',
  kn: 'Kannada',
  fr: 'French',
  es: 'Spanish',
  ja: 'Japanese',
  zh: 'Chinese',
}
const sizes = [
  ['Mobile', 360, 800],
  ['Tablet', 768, 1024],
  ['Laptop', 1366, 768],
  ['Desktop', 1440, 900],
  ['Small mobile', 320, 568],
  ['Modern mobile', 390, 844],
  ['Large mobile', 430, 932],
  ['Full HD', 1920, 1080],
]
Object.entries(languages).forEach(([code, name], i) => {
  const label = document.createElement('label')
  label.textContent = name + ' URL'
  const input = document.createElement('input')
  Object.assign(input, {
    id: 'url-' + code,
    autocomplete: 'off',
    spellcheck: false,
    inputMode: 'url',
    maxLength: 2048,
    placeholder: 'Use default URL',
  })
  label.append(input)
  $('urlMap').append(label)
  $('languages').insertAdjacentHTML(
    'beforeend',
    '<label><input type="checkbox" name="lang" value="' +
      code +
      '" ' +
      (i < 2 ? 'checked' : '') +
      '><small>' +
      code +
      '</small>' +
      name +
      '</label>',
  )
})
sizes.forEach(([name, w, h], i) => {
  $(i < 4 ? 'devices' : 'extra').insertAdjacentHTML(
    'beforeend',
    '<label><input type="checkbox" name="device" value="' +
      i +
      '" ' +
      (i === 0 ? 'checked' : '') +
      '>' +
      name +
      '<small>' +
      w +
      ' × ' +
      h +
      '</small></label>',
  )
})
for (const [code, name] of Object.entries(languages)) $('expected').add(new Option(name, code))
function addressProblem(raw) {
  if (!raw) return 'Enter a public HTTPS URL.'
  try {
    const u = new URL(raw.replaceAll('{lang}', 'en'))
    if (u.username || u.password || raw.includes('#') || u.port)
      return 'Remove credentials, custom ports and fragments from the URL.'
    if (
      u.protocol !== 'https:' ||
      !u.hostname.includes('.') ||
      /(?:\.local|\.internal|\.localhost|\.lan|\.home|\.\d+)$/i.test(u.hostname)
    )
      return 'Use a public HTTPS domain. For local projects, choose HTML file and load a rendered snapshot.'
  } catch {
    return 'Enter a complete address starting with https:// and a public domain.'
  }
  return ''
}
function config() {
  const form = $('setup')
  const web = form.elements.source.value === 'web'
  const file = form.elements.source.value === 'snapshot'
  const sample = !web && !file
  const lab = sample && read('scenario') !== 'booking'
  $('labHint').hidden = !lab
  $('snapshot').hidden = $('snapshotLang').hidden = !file
  $('languages').hidden = file
  $('keyboard').disabled = !checked('accessibility')
  $('example').hidden = !sample
  $('focusOptions').hidden = !checked('keyboard') || !checked('accessibility')
  $('starter').hidden = !sample
  $('website').hidden = !web
  $('hint').textContent = file
    ? 'One file contains one version of the page. Selecting a language does not translate it.'
    : web
      ? 'Requested languages only. Check the rendered page to verify its language.'
      : lab
        ? 'Five languages are available for this example. Choose Travel booking for all twelve.'
        : 'Choose from 12 written examples. Arabic uses right-to-left layout.'
  Array.from(form.elements.lang).forEach((el, i) => {
    el.disabled = el.parentElement.hidden = lab && i >= 5
  })
  $('customLabel').hidden = $('amount').disabled = read('expand') !== 'custom'
  $('width').disabled = $('height').disabled = !checked('custom')
  const values = new FormData(form)
  const languages = file ? [read('expected')] : values.getAll('lang')
  const urlMap = {}
  let urlWarning = ''
  $('overrides').hidden = !web
  for (const input of $('urlMap').querySelectorAll('input')) {
    const code = input.id.slice(4)
    const active = web && languages.includes(code)
    input.disabled = input.parentElement.hidden = !active
    if (active && input.value.trim()) {
      urlMap[code] = input.value.trim()
      const error = urlMap[code].includes('{lang}')
        ? 'Use a specific address here. Only the default URL accepts {lang}.'
        : addressProblem(urlMap[code])
      if (!urlWarning && error) urlWarning = input.parentElement.textContent + '. ' + error
      input.setAttribute('aria-invalid', String(!!error))
    } else input.removeAttribute('aria-invalid')
  }
  const overrideCount = Object.keys(urlMap).length
  $('overrideCount').textContent = overrideCount ? ' · ' + overrideCount + ' active' : ''
  if (web && !urlWarning && (read('url').trim() || overrideCount < languages.length))
    urlWarning = addressProblem(read('url').trim())
  $('fontOptions').hidden = !checked('layout')
  const devices = values.getAll('device').map((i) => sizes[i].slice(1))
  if (checked('custom')) devices.push([+read('width'), +read('height')])
  const changed =
    read('scale') !== '100' ||
    (read('expand') === 'custom' ? +read('amount') > 0 : read('expand') !== '0') ||
    checked('rtl') ||
    checked('spacing')
  $('compareLabel').hidden = !changed
  const baseline = changed && checked('baseline')
  const count = languages.length * devices.length * (baseline ? 2 : 1)
  $('total').textContent = count + (count === 1 ? ' run' : ' runs')
  $('summary').textContent =
    languages.length +
    ' lang × ' +
    devices.length +
    (devices.length === 1 ? ' size' : ' sizes') +
    (baseline ? ' × 2' : '')
  const names = languages.map(
    (code) => $('expected').querySelector('option[value="' + code + '"]').textContent,
  )
  $('batch').textContent = [
    names.length > 3 ? names.slice(0, 2).join(', ') + ' + ' + (names.length - 2) : names.join(' · '),
    devices.map(([w]) => w + 'px').join(', '),
    baseline ? 'Original + adjusted' : '',
  ]
    .filter(Boolean)
    .join('  /  ')
  const settings = {
    focusLimit: +read('focusLimit'),
    fontLimit: +read('fontLimit'),
    scale: +read('scale'),
    expansion: read('expand') === 'custom' ? +read('amount') : parseInt(read('expand')),
    rtl: checked('rtl'),
    layout: checked('layout'),
    accessibility: checked('accessibility'),
    keyboard: checked('accessibility') && checked('keyboard'),
    spacing: checked('spacing'),
  }
  $('warning').textContent = !languages.length
    ? 'Select at least one language.'
    : !devices.length
      ? 'Select at least one screen size.'
      : count > 12
        ? 'This would run ' + count + ' scans. Choose up to 12 by reducing languages or screen sizes.'
        : !settings.layout && !settings.accessibility
          ? 'Select at least one check.'
          : new Set(devices.map(String)).size !== devices.length
            ? 'Remove the duplicate screen size.'
            : file && !$('htmlFile').files[0]
              ? 'Select an authorized HTML file.'
              : file && $('htmlFile').files[0].size > 1048576
                ? 'Choose an HTML file up to 1 MiB.'
                : file && !checked('filePermission')
                  ? 'Confirm permission to test this file.'
                  : web && urlWarning
                    ? urlWarning
                    : web && !checked('permission')
                      ? 'Confirm permission before testing.'
                      : ''
  return {
    baseline,
    source: file
      ? 'snapshot'
      : web
        ? 'web'
        : lab
          ? read('version') === 'fixed'
            ? 'lab-fixed'
            : 'lab'
          : read('version'),
    scenario: read('scenario'),
    url: web ? read('url').trim() : '',
    ...(overrideCount ? { urlMap } : {}),
    authorized: file ? checked('filePermission') : web && checked('permission'),
    languages,
    devices,
    settings,
  }
}
$('preset').onclick = () => {
  $('setup').reset()
  $('setup')
    .querySelectorAll('details')
    .forEach((el) => (el.open = false))
  $('scenario').value = 'store'
  $('keyboard').checked = true
  $('scale').value = '200'
  $('baseline').checked = true
  config()
  $('run').focus()
}
$('clearAll').onclick = () => {
  $('guide').close()
  $('setup').reset()
  $('setup')
    .querySelectorAll('details')
    .forEach((el) => (el.open = false))
  $('sourceJson').value = $('targetJson').value = ''
  $('runLog').replaceChildren()
  $('report').replaceChildren()
  $('status').textContent = $('notice').textContent = ''
  $('cancel').onclick = null
  config()
  view('setup')
  $('preset').focus()
}
$('setup').oninput = config
config()
function view(id) {
  for (const key of ['setup', 'progress', 'result']) $(key).hidden = id !== key
  $('edit').hidden = $('again').hidden = id !== 'result'
  window.scrollTo(0, 0)
}
$('help').onclick = () => $('guide').showModal()
$('close').onclick = () => $('guide').close()
$('edit').onclick = () => {
  $('report').replaceChildren()
  view('setup')
  $('setup').querySelector('input:checked').focus()
}
$('again').onclick = () => $('setup').requestSubmit()
$('setup').onsubmit = async (event) => {
  event.preventDefault()
  const payload = config()
  if (payload.source === 'web' && new TextEncoder().encode(JSON.stringify(payload)).length > 8192)
    $('warning').textContent =
      'The selected URLs exceed the 8 KiB request limit. Use shorter addresses or split the languages into smaller batches.'
  if ($('warning').textContent) {
    if ($('urlMap').querySelector('[aria-invalid=true]')) $('overrides').open = true
    $('warning').focus()
    $('warning').scrollIntoView({ block: 'center' })
    return
  }
  const control = new AbortController()
  $('cancel').onclick = () => control.abort()
  const runs = []
  const bar = document.querySelector('progress')
  bar.max = payload.devices.length * payload.languages.length * (payload.baseline ? 2 : 1)
  bar.value = 0
  $('clearAll').disabled = true
  $('runLog').replaceChildren()
  $('status').textContent = 'Preparing test'
  $('report').replaceChildren()
  view('progress')
  $('progress').querySelector('h1').focus()
  const count = () =>
    ($('count').textContent =
      bar.value + ' of ' + bar.max + ' runs finished · ' + (bar.max - bar.value) + ' remaining')
  count()
  function render(message = '', cancelled = false) {
    view('result')
    $('notice').textContent =
      message ||
      (runs.length < bar.max ? 'Partial report. ' : '') +
        (payload.source === 'web'
          ? 'Restricted website scan · Check page content before trusting results.'
          : payload.source === 'snapshot'
            ? 'Offline snapshot · No scripts or network resources loaded.'
            : $('scenario').selectedOptions[0].text + ' · ' + $('version').selectedOptions[0].text)
    showReport($('report'), { runs, planned: bar.max, version: '0.5.0', cancelled })
    $('report').querySelector('h1').focus()
  }
  try {
    if (payload.source === 'snapshot') {
      try {
        payload.html = new TextDecoder('utf-8', { fatal: true }).decode(
          await $('htmlFile').files[0].arrayBuffer(),
        )
      } catch {
        throw Error('Unable to read this snapshot. Save it as UTF-8 HTML, then select the file again.')
      }
      if (!payload.html.trim() || payload.html.includes('\0'))
        throw Error('Choose a non-empty UTF-8 HTML file. Binary files are unsupported.')
    }
    const response = await fetch('/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: control.signal,
    })
    if (!response.ok) throw Error(await response.text())
    let pending = '',
      done = false
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      const lines = (pending + chunk.value).split('\n')
      pending = lines.pop()
      for (const line of lines) {
        const e = JSON.parse(line)
        if (e.error) throw Error(e.error)
        if (e.message)
          $('status').textContent =
            (e.lang ? languages[e.lang] + ' · ' + e.width + ' × ' + e.height + ' — ' : '') + e.message
        if (e.run) {
          runs.push(e.run)
          const row = document.createElement('li')
          row.textContent = [
            languages[e.run.lang],
            e.run.width + ' × ' + e.run.height,
            e.run.variant,
            e.run.status,
          ]
            .filter(Boolean)
            .join(' · ')
          $('runLog').append(row)
          bar.value = runs.length
          count()
        }
        if (e.done) done = true
      }
    }
    if (!done || !runs.length) throw Error('Incomplete response. Restart the local service and retry.')
    render()
  } catch (e) {
    if (runs.length && $('result').hidden) {
      render(
        control.signal.aborted
          ? 'Test cancelled. Completed scans are preserved.'
          : 'Connection interrupted. Showing completed scans.',
        control.signal.aborted,
      )
      return
    }
    view('setup')
    $('warning').textContent = control.signal.aborted
      ? 'Test cancelled.'
      : e instanceof TypeError
        ? 'Cannot reach Prism. Keep Start-Prism.bat or npm start running, then try again.'
        : e.message
    $('warning').focus()
    $('warning').scrollIntoView({ block: 'center' })
  } finally {
    $('clearAll').disabled = false
    $('cancel').onclick = null
  }
}
