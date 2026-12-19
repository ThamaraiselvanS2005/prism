import { resolve4 } from 'node:dns/promises'
import https from 'node:https'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import ip from 'ipaddr.js'
import { isUtf8 } from 'node:buffer'

// Keep declared encodings and BOMs intact. Only supply the UTF-8 fallback for
// valid, otherwise undeclared UTF-8. Chromium handles explicit legacy encodings.
function responseType(header, body) {
  if (!/^text\/(?:html|css)(?:\s*;|$)/i.test(header) || /charset\s*=/i.test(header)) return header
  const prefix = body.subarray(0, 1024).toString('latin1')
  if (/<meta\b[^>]*charset\s*=|^@charset\s+/i.test(prefix) || !isUtf8(body)) return header
  return header + '; charset=utf-8'
}

export function target(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u001f#]/.test(value))
    throw Error('Use a valid URL without fragments.')
  const u = new URL(value)
  // URL normalizes internationalized names to their ASCII (IDNA) form.
  const labels = u.hostname.split('.')
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    u.hostname.length > 253 ||
    labels.length < 2 ||
    !labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
    !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1)) ||
    /\.(localhost|internal|local|home|lan)$/i.test(u.hostname)
  )
    throw Error('Use a public HTTPS domain without credentials, ports or fragments.')
  return u
}

export function publicIP(address) {
  return ip.IPv4.isValid(address) && ip.parse(address).range() === 'unicast'
}

// Follow only bounded redirects on this exact HTTPS origin. Chromium never receives
// a network redirect. Re-check each hop, retaining the original TLS name and IP.
export async function reader(site, lang, signal) {
  signal?.throwIfAborted()
  const addresses = await resolve4(site.hostname).catch(() => {
    signal?.throwIfAborted()
    throw Error(
      'Could not resolve the website domain. Check its spelling, internet connection and public IPv4 support.',
    )
  })
  signal?.throwIfAborted()
  if (!addresses.length || !addresses.every(publicIP))
    throw Error('Only public IPv4 destinations are allowed.')
  let remaining = 10 * 1024 * 1024,
    requests = 50,
    wireRemaining = 10 * 1024 * 1024
  return async function read(url, redirects = 0) {
    signal?.throwIfAborted()
    const u = target(url)
    if (u.origin !== site.origin || --requests < 0 || remaining <= 0 || wireRemaining <= 0)
      throw Error('Resource outside scan limits')
    const response = await new Promise((resolve, reject) => {
      const req = https.get(
        {
          hostname: addresses[0],
          servername: site.hostname,
          path: u.pathname + u.search,
          headers: {
            Host: site.hostname,
            'Accept-Language': lang,
            'Accept-Encoding': 'identity',
            'User-Agent': 'Prism/0.5.0 (authorized static layout test)',
          },
          agent: false,
          // Idle socket timeouts alone cannot stop a response trickled out slowly.
          signal: signal
            ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
            : AbortSignal.timeout(8000),
        },
        resolve,
      )
      req.on('error', (error) => {
        if (signal?.aborted) return reject(signal.reason)
        const code = error.code || ''
        if (/CERT|SSL|TLS|ISSUER|SELF_SIGNED/.test(code))
          return reject(
            Error('Secure connection failed. Verify the site certificate and domain before retrying.'),
          )
        if (code === 'ABORT_ERR' || code === 'ETIMEDOUT' || error.message === 'Request timed out')
          return reject(
            Error('Request timed out after eight seconds. Try a smaller page or a rendered snapshot.'),
          )
        reject(
          Error(
            'Unable to connect to the HTTPS site. Check availability or import a rendered snapshot.',
          ),
        )
      })
      req.setTimeout(8000, () => req.destroy(Error('Request timed out')))
    })
    if (response.statusCode !== 200) {
      response.destroy()
      const { location } = response.headers
      if ([301, 302, 303, 307, 308].includes(response.statusCode) && location && redirects < 3) {
        const next = target(new URL(location, u).href)
        if (next.origin !== site.origin)
          throw Error('Cross-origin redirects blocked. Enter the authorized final address.')
        return read(next.href, redirects + 1)
      }
      throw Error('HTTP ' + response.statusCode + '. Use the final URL without redirects.')
    }
    if (Number(response.headers['content-length']) > wireRemaining) {
      response.destroy()
      throw Error('Resource exceeds remaining transfer budget.')
    }
    const chunks = []
    const encoding = response.headers['content-encoding']?.trim().toLowerCase()
    const decoder = new Map([
      ['gzip', createGunzip],
      ['br', createBrotliDecompress],
      ['deflate', createInflate],
    ]).get(encoding)
    if (encoding && encoding !== 'identity' && !decoder) {
      response.destroy()
      throw Error('Unsupported response encoding.')
    }
    // Some hosts return gzip despite requesting identity. Count bytes after decoding.
    await pipeline(
      response,
      async function* countWire(stream) {
        for await (const chunk of stream) {
          wireRemaining -= chunk.length
          if (wireRemaining < 0) throw Error('Total transfer exceeds 10 MB')
          yield chunk
        }
      },
      ...(decoder ? [decoder()] : []),
      async function collect(stream) {
        for await (const chunk of stream) {
          remaining -= chunk.length
          if (remaining < 0) throw Error('Page exceeds 10 MB')
          chunks.push(chunk)
        }
      },
    )
    const body = Buffer.concat(chunks)
    return {
      body,
      contentType: responseType(response.headers['content-type'] || '', body),
      url: u.href,
      redirects,
    }
  }
}
