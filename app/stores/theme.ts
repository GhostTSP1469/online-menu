import {defineStore} from 'pinia'
import {computed} from 'vue'

export type ThemeName='loyverse'|'rkeeper'|'premium'

export const themeNames:Record<ThemeName,string>={
    loyverse:'Loyverse',
    rkeeper:'R-Keeper',
    premium:'Премиум'
}

const order:ThemeName[]=['loyverse','rkeeper','premium']

const barColors:Record<ThemeName,string>={
    loyverse:'#43a047',
    rkeeper:'#111519',
    premium:'#f4f5f3'
}

export const useThemeStore=defineStore('theme',()=>{
    const cookie=useCookie<ThemeName>('rc-theme',{maxAge:60*60*24*365,sameSite:'lax',default:()=>'loyverse'})

    const name=computed(()=>{
        if(order.includes(cookie.value)){
            return cookie.value
        }
        return 'loyverse'
    })
    const barColor=computed(()=>barColors[name.value])
    const nextName=computed(()=>{
        const index=order.indexOf(name.value)
        return order[(index+1)%order.length]!
    })

    function set(value:ThemeName){
        cookie.value=value
    }

    function toggle(){
        set(nextName.value)
    }

    return {name,barColor,nextName,set,toggle}
})
