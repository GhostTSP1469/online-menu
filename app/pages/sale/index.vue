<script setup lang="ts">
import type {Dish,OrderLine,Order} from '~/types'
import {ApiError} from '~/types/api'
import {lineTotal} from '~/stores/order'

definePageMeta({chrome:'own'})

const ticketKey='rc-lv-ticket'
const route=useRoute()
const auth=useAuthStore()
const menu=useMenuStore()
const order=useOrderStore()
const hall=useHallStore()
const refs=useRefStore()
const categoryId=ref<number|null>(null)
const query=ref('')
const error=ref('')
const busy=ref(false)
const variantDish=ref<Dish|null>(null)
const lineId=ref<number|null>(null)
const ticketsOpen=ref(false)
const tablesOpen=ref(false)
const reasonFor=ref<'line'|'ticket'|null>(null)
const hallId=ref<number|null>(null)

const ticket=computed(()=>{
    if(order.current&&order.current.status!=='closed'){
        return order.current
    }
    return null
})
const lines=computed(()=>{
    if(!ticket.value){
        return []
    }
    return ticket.value.lines.filter(line=>!line.deleted)
})
const categories=computed(()=>menu.categories.filter(item=>menu.dishesOf(item.id).length>0))
const items=computed(()=>{
    if(query.value.trim()){
        return menu.search(query.value)
    }
    if(categoryId.value===null){
        return menu.activeDishes
    }
    return menu.dishesOf(categoryId.value)
})
const selected=computed(()=>lines.value.find(line=>line.id===lineId.value)||null)
const placeName=computed(()=>{
    if(!ticket.value||ticket.value.tableId===null){
        return 'С собой'
    }
    return 'Стол '+tableName(ticket.value.tableId)
})
const openTickets=computed(()=>hall.orders.filter(item=>item.status!=='closed'&&item.type!=='delivery'))
const hallTables=computed(()=>{
    const found=hall.halls.find(item=>item.id===hallId.value)||hall.halls[0]
    if(!found){
        return []
    }
    return found.tables
})
const reasons=computed(()=>{
    let printed=false
    if(reasonFor.value==='line'&&selected.value){
        printed=selected.value.packageNo!==null
    }
    if(reasonFor.value==='ticket'){
        printed=lines.value.some(line=>line.packageNo!==null)
    }
    if(printed){
        return refs.reasonsFor('printed')
    }
    return refs.reasonsFor('unprinted')
})

function tableName(id:number){
    for(const item of hall.halls){
        const found=item.tables.find(table=>table.id===id)
        if(found){
            return found.name
        }
    }
    return String(id)
}

function ticketPlace(item:Order){
    if(item.tableId===null){
        return 'С собой'
    }
    return 'Стол '+tableName(item.tableId)
}

function remember(id:number|null){
    try{
        if(id===null){
            localStorage.removeItem(ticketKey)
        }else{
            localStorage.setItem(ticketKey,String(id))
        }
    }catch(caught){
        return
    }
}

function stored(){
    try{
        const raw=localStorage.getItem(ticketKey)
        if(raw){
            return Number(raw)
        }
    }catch(caught){
        return null
    }
    return null
}

function minPrice(dish:Dish){
    if(dish.variants&&dish.variants.length){
        return Math.min(...dish.variants.map(item=>item.price))
    }
    return dish.price
}

function colorOf(dish:Dish){
    const found=menu.categories.find(item=>item.id===dish.categoryId)
    if(found){
        return found.color
    }
    return '#9e9e9e'
}

async function run(action:()=>Promise<unknown>){
    error.value=''
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            error.value='Нет связи, действие в очереди'
        }else if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

async function ensureTicket(){
    if(ticket.value){
        return ticket.value.id
    }
    const created=await order.create(null,1,'takeaway')
    remember(created.id)
    return created.id
}

function tap(dish:Dish){
    if(order.isLocked){
        error.value='Напечатан пречек. Отмените его на экране заказа, чтобы менять чек'
        return
    }
    if(dish.stop){
        error.value='Блюдо в стоп-листе'
        return
    }
    if(dish.variants&&dish.variants.length){
        variantDish.value=dish
        return
    }
    add(dish.id)
}

function add(dishId:number,variantId?:number){
    return run(async()=>{
        await ensureTicket()
        await order.add(dishId,{variantId})
    })
}

function chooseVariant(variantId:number){
    const dish=variantDish.value
    variantDish.value=null
    if(dish){
        add(dish.id,variantId)
    }
}

function changeQty(line:OrderLine,step:number){
    const next=line.qty+step
    if(next<=0){
        startRemoveLine()
        return
    }
    return run(()=>order.setQty(line.id,next))
}

function startRemoveLine(){
    const line=selected.value
    if(!line){
        return
    }
    if(line.packageNo===null){
        const first=refs.reasonsFor('unprinted')[0]
        if(first){
            lineId.value=null
            return run(()=>order.remove(line.id,first.id))
        }
    }
    reasonFor.value='line'
}

function startRemoveTicket(){
    if(!ticket.value){
        return
    }
    if(lines.value.length===0){
        return removeTicket(null)
    }
    reasonFor.value='ticket'
}

async function onReason(reasonId:number){
    const kind=reasonFor.value
    reasonFor.value=null
    if(kind==='line'&&selected.value){
        const id=selected.value.id
        lineId.value=null
        await run(()=>order.remove(id,reasonId))
        return
    }
    if(kind==='ticket'){
        await removeTicket(reasonId)
    }
}

async function removeTicket(reasonId:number|null){
    await run(async()=>{
        await order.cancel(reasonId)
        order.close()
        remember(null)
    })
}

async function save(){
    if(!ticket.value){
        return
    }
    await run(async()=>{
        if(order.unsentLines.length>0){
            await order.send()
        }
        order.close()
        remember(null)
        await hall.loadOrders()
    })
}

async function pay(){
    if(!ticket.value||lines.value.length===0){
        return
    }
    await navigateTo('/sale/pay?id='+ticket.value.id)
}

async function pickTicket(item:Order){
    ticketsOpen.value=false
    await run(async()=>{
        await order.open(item.id)
        remember(item.id)
    })
}

function newTicket(){
    order.close()
    remember(null)
    lineId.value=null
}

async function pickTable(tableId:number){
    tablesOpen.value=false
    await run(async()=>{
        if(!ticket.value){
            const created=await order.create(tableId,1)
            remember(created.id)
            return
        }
        await order.update({tableId})
    })
}

async function showTickets(){
    await hall.loadOrders().catch(()=>null)
    ticketsOpen.value=true
}

onMounted(async()=>{
    if(!auth.can('order.create')&&!auth.can('pay')){
        await navigateTo('/')
        return
    }
    await run(async()=>{
        await Promise.all([menu.load(),refs.load(),hall.load()])
        let id=Number(route.query.id)
        if(!id){
            id=Number(stored())
        }
        if(id){
            const found=await order.open(id).catch(()=>null)
            if(!found||found.status==='closed'){
                order.close()
                remember(null)
            }else{
                remember(found.id)
            }
        }else{
            order.close()
        }
    })
    const first=hall.halls[0]
    if(first){
        hallId.value=first.id
    }
})
</script>

<template>
    <section class="lv-screen">
        <LvBar title="Продажа">
            <label class="lv-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M15 15l5 5"/></svg>
                <input v-model="query" type="search" placeholder="Поиск" aria-label="Поиск товара">
            </label>
        </LvBar>
        <div class="lv-sale">
            <div class="lv-items">
                <div class="lv-cats" role="tablist" aria-label="Категории">
                    <button type="button" role="tab" class="lv-cat" :aria-selected="categoryId===null" @click="categoryId=null;query=''">Все товары</button>
                    <button v-for="item in categories" :key="item.id" type="button" role="tab" class="lv-cat" :aria-selected="categoryId===item.id" @click="categoryId=item.id;query=''">{{item.name}}</button>
                </div>
                <p v-if="error" role="alert" class="lv-error">{{error}}</p>
                <div class="lv-grid">
                    <button v-for="dish in items" :key="dish.id" type="button" class="lv-tile" :class="dish.stop?'lv-tile--stop':''" :disabled="busy" @click="tap(dish)">
                        <img v-if="dish.image" class="lv-tile__img" :src="dish.image" alt="" loading="lazy" decoding="async">
                        <span v-else class="lv-tile__color" :style="{background:colorOf(dish)}"></span>
                        <span class="lv-tile__name">{{dish.name}}</span>
                        <span class="lv-tile__price"><template v-if="dish.variants&&dish.variants.length">от </template><AppMoney :value="minPrice(dish)"/></span>
                    </button>
                    <p v-if="items.length===0" class="lv-empty">Ничего не найдено</p>
                </div>
            </div>
            <aside class="lv-ticket" aria-label="Чек">
                <div class="lv-ticket__head">
                    <div class="lv-ticket__title">
                        <span>{{ticket?'Чек № '+ticket.number:'Новый чек'}}<template v-if="order.isLocked">, пречек</template></span>
                        <button type="button" class="lv-chip" @click="tablesOpen=true">{{placeName}}</button>
                    </div>
                    <button type="button" class="lv-link" @click="showTickets">Открытые чеки</button>
                    <button v-if="ticket" type="button" class="lv-link" @click="newTicket">Новый</button>
                </div>
                <ul class="lv-lines">
                    <li v-for="line in lines" :key="line.id">
                        <button type="button" class="lv-line" :class="lineId===line.id?'lv-line--on':''" @click="lineId=lineId===line.id?null:line.id">
                            <span class="lv-line__name">{{line.name}}<span v-if="line.qty!==1" class="lv-line__qty"> x {{line.qty}}</span><span v-if="line.packageNo!==null" class="lv-line__sent">на кухне</span></span>
                            <AppMoney :value="lineTotal(line)"/>
                        </button>
                        <div v-if="lineId===line.id" class="lv-line__tools">
                            <button type="button" class="lv-round" :disabled="busy||order.isLocked||line.packageNo!==null" aria-label="Меньше" @click="changeQty(line,-1)">−</button>
                            <span class="lv-line__count">{{line.qty}}</span>
                            <button type="button" class="lv-round" :disabled="busy||order.isLocked||line.packageNo!==null" aria-label="Больше" @click="changeQty(line,1)">+</button>
                            <button type="button" class="lv-text-danger" :disabled="busy||order.isLocked" @click="startRemoveLine">Удалить</button>
                        </div>
                    </li>
                    <li v-if="lines.length===0" class="lv-empty">Добавьте товары слева</li>
                </ul>
                <div v-if="ticket&&lines.length" class="lv-sums">
                    <p v-if="ticket.discountAmount"><span>Скидка</span><span>−<AppMoney :value="ticket.discountAmount"/></span></p>
                    <p v-if="ticket.taxAmount"><span>Налог</span><AppMoney :value="ticket.taxAmount"/></p>
                    <p class="lv-sums__total"><span>Итого</span><AppMoney :value="ticket.total"/></p>
                    <p v-if="order.prepaidSum>0"><span>Предоплата</span><span>−<AppMoney :value="order.prepaidSum"/></span></p>
                </div>
                <div class="lv-actions">
                    <button type="button" class="lv-btn lv-btn--light" :disabled="!ticket||busy||order.isLocked||order.prepaidSum>0" @click="startRemoveTicket">Удалить чек</button>
                    <button type="button" class="lv-btn lv-btn--light" :disabled="!ticket||lines.length===0||busy" @click="save">Сохранить</button>
                    <button type="button" class="lv-btn lv-btn--pay" :disabled="!ticket||lines.length===0||busy||!auth.can('pay')" @click="pay">
                        <span>Оплатить</span>
                        <AppMoney v-if="ticket" :value="order.due"/>
                    </button>
                </div>
            </aside>
        </div>
        <VariantDialog :dish="variantDish" @close="variantDish=null" @choose="chooseVariant"/>
        <BaseDialog :open="ticketsOpen" title="Открытые чеки" @close="ticketsOpen=false">
            <ul class="lv-list">
                <li v-for="item in openTickets" :key="item.id">
                    <button type="button" class="lv-list__row" @click="pickTicket(item)">
                        <span><b>№ {{item.number}}</b> {{ticketPlace(item)}}</span>
                        <AppMoney :value="item.total"/>
                    </button>
                </li>
                <li v-if="openTickets.length===0" class="lv-empty">Открытых чеков нет</li>
            </ul>
        </BaseDialog>
        <BaseDialog :open="tablesOpen" title="Выберите стол" @close="tablesOpen=false">
            <div class="lv-halls" role="tablist">
                <button v-for="item in hall.halls" :key="item.id" type="button" role="tab" class="lv-cat" :aria-selected="hallId===item.id" @click="hallId=item.id">{{item.name}}</button>
            </div>
            <div class="lv-tables">
                <button v-for="table in hallTables" :key="table.id" type="button" class="lv-table" :class="hall.tableStatus(table.id)!=='free'?'lv-table--busy':''" @click="pickTable(table.id)">
                    <span class="lv-table__name">{{table.name}}</span>
                    <span class="lv-table__seats">{{table.seats}} мест</span>
                </button>
            </div>
        </BaseDialog>
        <BaseDialog :open="reasonFor!==null" :title="reasonFor==='ticket'?'Причина удаления чека':'Причина удаления'" @close="reasonFor=null">
            <ul class="lv-list">
                <li v-for="item in reasons" :key="item.id"><button type="button" class="lv-list__row" @click="onReason(item.id)">{{item.name}}</button></li>
            </ul>
        </BaseDialog>
    </section>
</template>
