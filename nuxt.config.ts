import tailwindcss from '@tailwindcss/vite'

const renderMode=readRenderMode()

function readRenderMode(){
    if(process.env.RC_RENDER==='ssr'){
        return 'ssr'
    }
    return 'spa'
}

export default defineNuxtConfig({
    compatibilityDate:'2026-11-01',
    ssr:renderMode==='ssr',
    devtools:{enabled:true},
    modules:['@pinia/nuxt','@vite-pwa/nuxt'],
    css:['@fontsource-variable/onest/wght.css','@fontsource-variable/roboto/wght.css','~/assets/css/main.css','~/assets/css/rk-screens.css','~/assets/css/premium.css','~/assets/css/premium-screens.css','~/assets/css/loyverse.css','~/assets/css/loyverse-screens.css'],
    vite:{plugins:[tailwindcss()]},
    runtimeConfig:{
        public:{
            renderMode,
            apiMode:'mock',
            apiBase:'http://localhost:5000/api'
        }
    },
    app:{
        head:{
            title:'r-checker',
            htmlAttrs:{lang:'ru'},
            meta:[
                {name:'viewport',content:'width=device-width,initial-scale=1,viewport-fit=cover'}
            ],
            link:[{rel:'icon',type:'image/svg+xml',href:'/favicon.svg'}]
        }
    },
    pwa:{
        registerType:'autoUpdate',
        manifest:{
            name:'r-checker — касса «Набережная»',
            short_name:'r-checker',
            lang:'ru',
            display:'standalone',
            orientation:'landscape',
            background_color:'#14181f',
            theme_color:'#14181f',
            icons:[
                {src:'/icon-192.png',sizes:'192x192',type:'image/png'},
                {src:'/icon-512.png',sizes:'512x512',type:'image/png'}
            ]
        },
        workbox:{
            navigateFallback:null,
            runtimeCaching:[
                {urlPattern:({request}:{request:Request})=>request.mode==='navigate',handler:'NetworkFirst',options:{cacheName:'rc-pages',networkTimeoutSeconds:3}},
                {urlPattern:({url}:{url:URL})=>url.pathname.startsWith('/dishes/'),handler:'CacheFirst',options:{cacheName:'rc-dishes',expiration:{maxEntries:300}}}
            ]
        },
        devOptions:{enabled:false}
    }
})
