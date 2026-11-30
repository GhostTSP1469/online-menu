<script setup lang="ts">
import {ApiError} from '~/types/api'

definePageMeta({chrome:'own'})

const auth=useAuthStore()
const kitchen=useKitchenStore()
const sync=useSyncStore()
const error=ref('')
const busy=ref(false)
const scroller=ref<HTMLElement|null>(null)
const pass=ref(false)
const page=ref(1)
const pages=ref(1)
const now=ref(new Date())
const clockFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const fixed=computed(()=>auth.employee!==null&&typeof auth.employee.stationId==='number')
const clock=computed(()=>clockFormatter.format(now.value))
let timer:ReturnType<typeof setInterval>|undefined

async function run(action:()=>Promise<unknown>){
    error.value=''
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            error.value='Нет связи — действие в очереди'
        }else if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

function choose(id:number|null){
    pass.value=false
    return run(()=>kitchen.setStation(id))
}

function choosePass(){
    pass.value=true
    return run(()=>kitchen.setStation(null))
}

function recall(){
    return run(()=>kitchen.recall())
}

function measure(){
    const element=scroller.value
    if(!element||element.clientHeight===0){
        return
    }
    pages.value=Math.max(1,Math.ceil(element.scrollHeight/element.clientHeight-0.05))
    page.value=Math.min(pages.value,Math.floor(element.scrollTop/element.clientHeight+0.5)+1)
}

function turn(step:number){
    const element=scroller.value
    if(!element){
        return
    }
    element.scrollBy({top:element.clientHeight*step})
}

async function exit(){
    const failure=await navigateTo('/login')
    if(failure){
        return
    }
    await auth.logout()
}

watch(()=>kitchen.tickets,async()=>{
    await nextTick()
    measure()
})

onMounted(async()=>{
    timer=setInterval(()=>{
        now.value=new Date()
    },1000)
    window.addEventListener('resize',measure)
    await run(()=>kitchen.load())
    await nextTick()
    measure()
})

onBeforeUnmount(()=>{
    clearInterval(timer)
    window.removeEventListener('resize',measure)
})
</script>

<template>
    <section class="kds flex-1 grid grid-cols-[150px_minmax(0,1fr)] min-h-0">
        <aside class="kds-side min-h-0 overflow-auto" aria-label="Управление">
            <div class="kds-logo"><img src="/favicon.svg" alt=""></div>
            <button type="button" class="kds-btn" @click="exit">
                <svg viewBox="0 0 30 24" aria-hidden="true"><path d="M4 3h12v18H4zM16 12h12M23 7l5 5-5 5"/></svg>
                <span>Выход</span>
            </button>
            <time class="kds-clock">{{clock}}</time>
            <button type="button" class="kds-btn" :disabled="page<=1" @click="turn(-1)">
                <svg viewBox="0 0 30 24" aria-hidden="true"><path d="M2 18L15 6l13 12"/></svg>
                <span>пред-я страница</span>
            </button>
            <span class="kds-pages" aria-label="Страница">{{page}} / {{pages}}</span>
            <button type="button" class="kds-btn" :disabled="page>=pages" @click="turn(1)">
                <svg viewBox="0 0 30 24" aria-hidden="true"><path d="M2 6l13 12L28 6"/></svg>
                <span>след-я страница</span>
            </button>
            <div v-if="!fixed" class="flex flex-col gap-1" role="tablist" aria-label="Цех">
                <button type="button" role="tab" class="kds-btn kds-btn--small" :aria-selected="kitchen.stationId===null&&!pass" @click="choose(null)">Все цеха</button>
                <button v-for="item in kitchen.stations" :key="item.id" type="button" role="tab" class="kds-btn kds-btn--small" :aria-selected="kitchen.stationId===item.id" @click="choose(item.id)">{{item.name}}</button>
                <button type="button" role="tab" class="kds-btn kds-btn--small" :aria-selected="pass" @click="choosePass">Раздача</button>
            </div>
            <div v-else class="kds-btn kds-btn--small cursor-default" role="status">
                <span>{{kitchen.stationName(kitchen.stationId)}}</span>
            </div>
            <p class="kds-count" role="status">Талонов <b>{{kitchen.tickets.length}}</b></p>
            <p class="kds-count" :class="kitchen.lateCount>0?'kds-count--late':''" role="status">Просрочено <b>{{kitchen.lateCount}}</b></p>
            <ClientOnly>
                <p v-if="!sync.online" class="kds-msg text-center" role="status">Нет сети</p>
                <p v-if="sync.pending>0" class="kds-count" role="status">В очереди: <b>{{sync.pending}}</b></p>
            </ClientOnly>
            <button type="button" class="kds-btn mt-auto" :disabled="busy" @click="recall">
                <svg viewBox="0 0 30 24" aria-hidden="true"><path d="M8 4a10 10 0 1 1-3 9M8 4v6H2"/></svg>
                <span>Вернуть</span>
            </button>
        </aside>
        <div class="flex flex-col min-h-0">
            <p v-if="error" role="alert" class="kds-msg">{{error}}</p>
            <div ref="scroller" class="kds-board flex-1 min-h-0" @scroll="measure">
                <p v-if="kitchen.tickets.length===0" class="kds-empty" role="status">Заказов нет · {{kitchen.stationName(kitchen.stationId)}}</p>
                <KitchenPass v-if="pass" :tickets="kitchen.tickets" @error="error=$event"/>
                <KitchenBoard v-else :tickets="kitchen.tickets" @error="error=$event"/>
            </div>
        </div>
    </section>
</template>
