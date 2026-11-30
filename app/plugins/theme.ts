import {useThemeStore} from '~/stores/theme'

export default defineNuxtPlugin(()=>{
    const theme=useThemeStore()
    useHead({
        htmlAttrs:{'data-theme':()=>theme.name},
        meta:[{name:'theme-color',content:()=>theme.barColor}]
    })
})
