import {defineStore} from 'pinia'
import {computed} from 'vue'

export type ThemeName='rkeeper'|'premium'

export const themeNames:Record<ThemeName,string>={
    rkeeper:'R-Keeper',
    premium:'Премиум'
}

const barColors:Record<ThemeName,string>={
    rkeeper:'#111519',
    premium:'#f4f5f3'
}

export const useThemeStore=defineStore('theme',()=>{
    const cookie=useCookie<ThemeName>('rc-theme',{maxAge:60*60*24*365,sameSite:'lax',default:()=>'rkeeper'})

    const name=computed(()=>{
        if(cookie.value==='premium'){
            return 'premium'
        }
        return 'rkeeper'
    })
    const barColor=computed(()=>barColors[name.value])
    const nextName=computed(()=>{
        if(name.value==='premium'){
            return 'rkeeper'
        }
        return 'premium'
    })

    function set(value:ThemeName){
        cookie.value=value
    }

    function toggle(){
        set(nextName.value)
    }

    return {name,barColor,nextName,set,toggle}
})
