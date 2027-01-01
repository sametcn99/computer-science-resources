// The slim runtime includes Bun but neither curl nor wget.
const response = await fetch('http://127.0.0.1:3000/health/ready', {
  signal: AbortSignal.timeout(3500)
})
if (!response.ok || !(await response.json()).ready) process.exit(1)
