// A rewrite to a Next page replaces the 503 with a 200. Keep this fallback
// independent of the dashboard and its session so retry also works without JS.
export function dashboardUnavailable() {
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Dashboard temporarily unavailable</title>
  <style>
    :root { color-scheme: light dark; font: 1rem/1.6 system-ui, sans-serif }
    body { display: grid; place-items: center; min-height: 100dvh; margin: 0; background: light-dark(#fafafa,#151515); color: light-dark(#222,#e9e5de) }
    main { max-width: 30rem; padding: 1.5rem; text-align: center }
    h1 { font-size: 1.5rem; line-height: 1.25 }
    a { display: inline-block; margin: .25rem; padding: .45rem .9rem; color: inherit; border-radius: .5rem }
    a:first-of-type { background: light-dark(#222,#d1cec0); color: light-dark(white,#222); text-decoration: none }
  </style>
</head>
<body><main>
  <h1>Dashboard temporarily unavailable</h1>
  <p>We couldn’t check your session. Try again in a moment.</p>
  <a href="">Try again</a><a href="/">Back to portfolio</a>
</main></body>
</html>`,
    {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Retry-After': '5',
        'X-Robots-Tag': 'noindex'
      }
    }
  );
}
