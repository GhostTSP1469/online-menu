export default defineNitroPlugin(()=>{
  if(import.meta.dev)return
  const {adminLogin,adminPassword}=useRuntimeConfig()
  const p=String(adminPassword||'')
  if(p&&(p.length<10||p===String(adminLogin)||/^(admin|password|123456|qwerty)/i.test(p)))console.warn('[security] Слабый пароль админки: задайте NUXT_ADMIN_PASSWORD длиной от 10 символов')
})
