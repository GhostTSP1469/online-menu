export default defineEventHandler(event=>{
  setResponseHeaders(event,{
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy':'same-origin',
    'Cross-Origin-Resource-Policy':'same-origin',
    ...(import.meta.dev?{}:{'Strict-Transport-Security':'max-age=31536000'})
  })
})
