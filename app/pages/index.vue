<script setup lang="ts">
type Tile={label:string,to:string,show:boolean}
type Group={name:string,color:string,tiles:Tile[]}

const auth=useAuthStore()
const shift=useShiftStore()
const formatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})

const canHall=computed(()=>auth.can('order.create')||auth.can('order.any')||auth.can('pay'))
const canShift=computed(()=>auth.can('shift')||auth.can('shift.manage')||auth.can('reports'))

function visible(list:Group[]){
    return list.map((group)=>({name:group.name,color:group.color,tiles:group.tiles.filter((tile)=>tile.show)})).filter((group)=>group.tiles.length>0)
}

const left=computed(()=>visible([
    {name:'Заказ',color:'#64af1b',tiles:[
        {label:'Зал',to:'/hall',show:canHall.value},
        {label:'Создание заказа',to:'/hall?mode=pick',show:auth.can('order.create')},
        {label:'Кухня',to:'/kitchen',show:auth.can('kitchen')}
    ]},
    {name:'Персонал',color:'#7e94df',tiles:[
        {label:'Сотрудники',to:'/refs?section=employees',show:auth.can('refs.edit')},
        {label:'Роли и права',to:'/refs?section=roles',show:auth.can('refs.edit')}
    ]},
    {name:'Сервисы',color:'#ba9d7c',tiles:[
        {label:'Доставка',to:'/delivery',show:auth.can('delivery.manage')},
        {label:'Склад',to:'/warehouse',show:auth.can('warehouse.view')}
    ]},
    {name:'Меню',color:'#da8af5',tiles:[
        {label:'Стоп-лист',to:'/stoplist',show:auth.can('stoplist.edit')},
        {label:'Блюда',to:'/refs?section=dishes',show:auth.can('refs.edit')},
        {label:'Категории',to:'/refs?section=categories',show:auth.can('refs.edit')}
    ]}
]))
const right=computed(()=>visible([
    {name:'Смена',color:'#d6af60',tiles:[
        {label:'Смена',to:'/shift',show:canShift.value},
        {label:'Кассовые отчеты',to:'/shift?report=x',show:auth.can('reports')}
    ]},
    {name:'Операции',color:'#ec5964',tiles:[
        {label:'Менеджер',to:'/manager',show:auth.can('reports')||auth.can('expenses')},
        {label:'Закрытые чеки',to:'/checks',show:auth.can('pay')||auth.can('order.void')},
        {label:'Скидки',to:'/refs?section=discounts',show:auth.can('refs.edit')},
        {label:'Причины удаления',to:'/refs?section=deleteReasons',show:auth.can('refs.edit')}
    ]},
    {name:'Прочее',color:'#8b8b88',tiles:[
        {label:'Справочники',to:'/refs',show:auth.can('refs.edit')},
        {label:'Залы и столы',to:'/refs?section=tables',show:auth.can('refs.edit')}
    ]}
]))
const shiftText=computed(()=>{
    if(!shift.current){
        return 'Смена закрыта'
    }
    return 'Смена открыта '+formatter.format(new Date(shift.current.openedAt)).replace(',','')
})

async function exit(){
    await auth.logout()
    await navigateTo('/login')
}

function refresh(){
    reloadNuxtApp()
}

onMounted(async()=>{
    try{
        await shift.load()
    }catch{
        return
    }
})
</script>

<template>
    <section class="rs flex-1 flex flex-col min-h-0">
        <div class="flex-1 grid grid-cols-2 gap-x-[6%] px-[2%] pt-2 pb-3 min-h-0 overflow-auto">
            <div class="flex flex-col gap-3">
                <div v-for="group in left" :key="group.name" class="rs-group" role="group" :aria-label="group.name">
                    <span class="rs-group__label">{{group.name}}</span>
                    <div class="rs-tiles">
                        <button v-for="tile in group.tiles" :key="tile.label" type="button" class="rs-tile" :style="{'--tile':group.color}" @click="navigateTo(tile.to)">{{tile.label}}</button>
                    </div>
                </div>
            </div>
            <div class="flex flex-col gap-3">
                <div v-for="group in right" :key="group.name" class="rs-group" role="group" :aria-label="group.name">
                    <span class="rs-group__label">{{group.name}}</span>
                    <div class="rs-tiles">
                        <button v-for="tile in group.tiles" :key="tile.label" type="button" class="rs-tile" :style="{'--tile':group.color}" @click="navigateTo(tile.to)">{{tile.label}}</button>
                    </div>
                </div>
                <div class="mt-auto flex justify-end gap-2 pt-4">
                    <button type="button" class="rs-key rs-key--dark w-17 h-15" aria-label="Обновить" title="Обновить" @click="refresh">
                        <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M31 20a11 11 0 1 1-3.2-7.8"/><path d="M29 5v8h-8"/></svg>
                    </button>
                    <button type="button" class="rs-key rs-key--no w-17 h-15" aria-label="Блокировка" title="Блокировка" @click="exit">
                        <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><rect x="10" y="18" width="20" height="15"/><path d="M14 18v-5a6 6 0 0 1 12 0v5"/></svg>
                    </button>
                    <button type="button" class="rs-key rs-key--no w-17 h-15" aria-label="Выход" title="Выход" @click="exit">
                        <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>
                    </button>
                </div>
            </div>
        </div>
        <footer class="rs-status">
            <span>{{shiftText}}</span>
            <span v-if="shift.current">Номер смены {{shift.current.number}}</span>
        </footer>
    </section>
</template>
