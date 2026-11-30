import tailwindcss from '@tailwindcss/vite'

const renderMode=readRenderMode()
let fallback:string|null='/'
if(renderMode==='ssr'){
    fallback=null
}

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
    css:['@fontsource-variable/onest/wght.css','~/assets/css/main.css','~/assets/css/rk-screens.css','~/assets/css/premium.css','~/assets/css/premium-screens.css'],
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
        workbox:{navigateFallback:fallback},
        devOptions:{enabled:false}
    }
})
