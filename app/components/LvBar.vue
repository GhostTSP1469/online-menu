<script setup lang="ts">
defineProps<{title?:string}>()
const auth=useAuthStore()
const sync=useSyncStore()
const printer=usePrintStore()
const route=useRoute()
const open=ref(false)

type Item={label:string,to:string,show:boolean}

const titles:Record<string,string>={'/sale':'Продажа','/checks':'Чеки','/shift':'Смена','/hall':'Зал','/manager':'Менеджер','/refs':'Справочники','/stoplist':'Стоп-лист','/warehouse':'Склад','/':'Все функции'}

const items=computed<Item[]>(()=>[
    {label:'Продажа',to:'/sale',show:auth.can('order.create')||auth.can('pay')},
    {label:'Чеки',to:'/checks',show:auth.can('pay')||auth.can('order.void')},
    {label:'Смена',to:'/shift',show:auth.can('shift')||auth.can('shift.manage')||auth.can('reports')},
    {label:'Зал',to:'/hall',show:auth.can('order.create')||auth.can('pay')},
    {label:'Кухня',to:'/kitchen',show:auth.can('kitchen')},
    {label:'Доставка',to:'/delivery',show:auth.can('delivery.manage')},
    {label:'Склад',to:'/warehouse',show:auth.can('warehouse.view')},
    {label:'Стоп-лист',to:'/stoplist',show:auth.can('stoplist.edit')},
    {label:'Менеджер',to:'/manager',show:auth.can('reports')||auth.can('expenses')},
    {label:'Справочники',to:'/refs',show:auth.can('refs.edit')},
    {label:'Все функции',to:'/',show:true}
].filter(item=>item.show))

const heading=computed(()=>{
    const fixed=titles[route.path]
    if(fixed){
        return fixed
    }
    return 'r-checker'
})

async function go(to:string){
    open.value=false
    await navigateTo(to)
}

async function exit(){
    open.value=false
    const failure=await navigateTo('/login')
    if(failure){
        return
    }
    await auth.logout()
}
</script>

<template>
    <header class="lv-bar">
        <button type="button" class="lv-bar__icon" aria-label="Меню" @click="open=true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
        <h1 class="lv-bar__title">{{title||heading}}</h1>
        <slot/>
        <ThemeSwitch class="lv-bar__mode"/>
        <ClientOnly>
            <span v-if="!sync.online" class="lv-bar__flag">Нет сети</span>
            <button v-if="printer.jobs.length>0" type="button" class="lv-bar__flag lv-bar__flag--btn" :disabled="printer.busy" @click="printer.retry">Не напечатано: {{printer.jobs.length}}</button>
        </ClientOnly>
    </header>
    <div v-if="open" class="lv-drawer" role="dialog" aria-label="Меню" @click.self="open=false">
        <nav class="lv-drawer__panel">
            <div class="lv-drawer__head">
                <span class="lv-drawer__name">{{auth.employee?auth.employee.name:''}}</span>
                <span class="lv-drawer__place">Набережная, Касса 1</span>
            </div>
            <button v-for="item in items" :key="item.to" type="button" class="lv-drawer__item" :class="route.path===item.to?'lv-drawer__item--on':''" @click="go(item.to)">{{item.label}}</button>
            <div class="lv-drawer__bottom">
                <button type="button" class="lv-drawer__item lv-drawer__item--exit" @click="exit">Выход</button>
            </div>
        </nav>
    </div>
</template>
