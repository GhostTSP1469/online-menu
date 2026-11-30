<script setup lang="ts">
import type {Role} from '~/types'
import {themeNames} from '~/stores/theme'

const auth=useAuthStore()
const theme=useThemeStore()
const sync=useSyncStore()
const route=useRoute()
const custom=useState<{path:string,text:string}>('rs-title',()=>({path:'',text:''}))
const now=ref(new Date())
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
const groups:Record<Role,string>={waiter:'Официанты',cashier:'Кассиры',manager:'Менеджеры',cook:'Повара',courier:'Курьеры',storekeeper:'Кладовщики'}
const titles:Record<string,string>={'/shift':'Кассовые отчеты','/manager':'Менеджерская станция','/refs':'Справочники','/stoplist':'Запрещенные блюда','/warehouse':'Склад'}
let timer:ReturnType<typeof setInterval>|undefined

const time=computed(()=>timeFormatter.format(now.value))
const date=computed(()=>dateFormatter.format(now.value)+', '+time.value)
const title=computed(()=>{
    if(custom.value.path===route.path&&custom.value.text){
        return custom.value.text
    }
    const fixed=titles[route.path]
    if(fixed){
        return fixed
    }
    return ''
})
const user=computed(()=>{
    if(!auth.employee){
        return ''
    }
    return groups[auth.employee.role]+' '+auth.employee.name
})

async function exit(){
    const failure=await navigateTo('/login')
    if(failure){
        return
    }
    await auth.logout()
}

onMounted(()=>{
    timer=setInterval(()=>{
        now.value=new Date()
    },10000)
})
onBeforeUnmount(()=>{
    clearInterval(timer)
})
</script>

<template>
    <header class="rs-bar">
        <NuxtLink to="/" class="rs-bar__logo" aria-label="Главное меню">
            <img src="/favicon.svg" alt="">
        </NuxtLink>
        <span class="rs-bar__ver">r-checker · Касса 1</span>
        <h1 v-if="title" class="rs-bar__title">{{title}}</h1>
        <p v-else class="rs-bar__title rs-bar__title--date">{{date}}</p>
        <ClientOnly>
            <span v-if="!sync.online" class="rs-bar__flag" role="status">Нет сети</span>
            <span v-if="sync.pending>0" class="rs-bar__flag rs-bar__flag--queue" role="status">В очереди: {{sync.pending}}</span>
            <button v-if="sync.lastError" type="button" class="rs-bar__flag" :title="sync.lastError" @click="sync.clearError()">Ошибка очереди: {{sync.lastError}} ✕</button>
        </ClientOnly>
        <span v-if="user" class="rs-bar__user">{{user}}</span>
        <time v-if="title" class="rs-bar__time">{{time}}</time>
        <button type="button" class="rs-bar__btn rs-bar__btn--theme" :aria-label="'Тема: '+themeNames[theme.name]+'. Переключить на '+themeNames[theme.nextName]" @click="theme.toggle()">{{themeNames[theme.nextName]}}</button>
        <button type="button" class="rs-bar__btn" @click="exit">Выход</button>
    </header>
</template>
