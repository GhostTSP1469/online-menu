<script setup lang="ts">
import {themeNames} from '~/stores/theme'

definePageMeta({layout:'blank'})

const failures=ref(0)
const lockedUntil=ref(0)
const auth=useAuthStore()
const theme=useThemeStore()
const sync=useSyncStore()
const pin=ref('')
const error=ref('')
const busy=ref(false)
const now=ref(new Date())
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const keys=['7','8','9','4','5','6','1','2','3']
let timer:ReturnType<typeof setInterval>|undefined

const time=computed(()=>timeFormatter.format(now.value).replace(':',' '))

async function submit(){
    if(pin.value.length<4||busy.value){
        return
    }
    if(Date.now()<lockedUntil.value){
        error.value='Слишком много попыток, подождите'
        pin.value=''
        return
    }
    busy.value=true
    error.value=''
    try{
        await auth.login(pin.value)
        failures.value=0
        if(auth.employee&&auth.employee.role==='cook'){
            await navigateTo('/kitchen')
        }else{
            await navigateTo('/')
        }
    }catch{
        failures.value++
        error.value='Неверный код'
        if(failures.value>=5){
            lockedUntil.value=Date.now()+30000*Math.pow(2,failures.value-5)
            error.value='Слишком много попыток, вход закрыт на '+Math.round((lockedUntil.value-Date.now())/1000)+' с'
        }
        pin.value=''
    }
    busy.value=false
}

function press(key:string){
    if(pin.value.length>=4){
        return
    }
    pin.value=pin.value+key
}

function erase(){
    pin.value=pin.value.slice(0,-1)
}

function refresh(){
    reloadNuxtApp()
}

watch(pin,(value)=>{
    if(value.length>0){
        error.value=''
    }
    if(value.length===4){
        submit()
    }
})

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
    <section class="rs-login">
        <div class="rs-login__brand">
            <img src="/favicon.svg" alt="" class="w-14 h-14">
            <span>r-checker</span>
        </div>
        <div class="rs-login__box">
            <form class="rs-login__card" @submit.prevent="submit">
                <p class="text-[15px] leading-snug">Зарегистрируйтесь кодом сотрудника</p>
                <p class="rs-login__error" role="alert">{{error}}</p>
                <div class="rs-login__input" role="status" :aria-label="'Введено цифр: '+pin.length">
                    <span class="rs-login__hint">Код</span>
                    <span class="flex gap-3 pt-1">
                        <span v-for="index in 4" :key="index" class="rs-login__dot" :class="index<=pin.length?'rs-login__dot--on':''"></span>
                    </span>
                </div>
                <div class="rs-login__input rs-login__input--idle">
                    <span class="rs-login__hint">Станция</span>
                    <span class="text-[15px]">Касса 1 · Набережная</span>
                </div>
                <button type="submit" class="rs-login__enter" :disabled="pin.length<4||busy">Ввод</button>
            </form>
            <div class="rs-login__pad">
                <button v-for="key in keys" :key="key" type="button" class="rs-login__key" @click="press(key)">{{key}}</button>
                <button type="button" class="rs-login__key" @click="press('0')">0</button>
                <button type="button" class="rs-login__key col-span-2" aria-label="Стереть" @click="erase">Удл</button>
            </div>
        </div>
        <div class="rs-login__bottom">
            <button type="button" class="rs-login__tool" @click="refresh">
                <svg viewBox="0 0 24 24" class="w-5 h-5" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 3v4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                <span>Обновить</span>
            </button>
            <button type="button" class="rs-login__tool" :aria-label="'Переключить тему на '+themeNames[theme.nextName]" @click="theme.toggle()">
                <svg viewBox="0 0 24 24" class="w-5 h-5" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>
                <span>{{themeNames[theme.nextName]}}</span>
            </button>
        </div>
        <footer class="rs-login__foot">
            <ClientOnly>
                <span v-if="sync.online" class="rs-login__net">● Связь с сервером есть</span>
                <span v-else class="rs-login__net rs-login__net--off">● Нет сети</span>
            </ClientOnly>
            <span class="rs-login__clock">{{time}}</span>
        </footer>
    </section>
</template>
