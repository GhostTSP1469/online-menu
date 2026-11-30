<script setup lang="ts">
import type {Order} from '~/types'

const route=useRoute()
const hall=useHallStore()
const order=useOrderStore()
const auth=useAuthStore()
const title=useState<{path:string,text:string}>('rs-title',()=>({path:'',text:''}))
const tableId=computed(()=>Number(route.params.id))
const table=computed(()=>{
    for(const item of hall.halls){
        const found=item.tables.find((one)=>one.id===tableId.value)
        if(found){
            return found
        }
    }
    return null
})
const hallName=computed(()=>{
    const found=hall.halls.find((item)=>item.tables.some((one)=>one.id===tableId.value))
    if(found){
        return found.name
    }
    return ''
})
const tableName=computed(()=>{
    if(table.value){
        return table.value.name
    }
    return String(tableId.value)
})
const orders=computed(()=>hall.ordersOfTable(tableId.value))
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const keys=['7','8','9','4','5','6','1','2','3','0']
const quick=['1','2','3','4','5','6','7','8','9','10','11','12']
const creating=ref(false)
const guests=ref('')
const code=ref('')
const hint=ref('')
const busy=ref(false)
const startedAt=ref(new Date())
const canCreate=computed(()=>auth.can('order.create'))
const heading=computed(()=>{
    if(creating.value){
        return 'Создание заказа: Стол '+tableName.value+', '+hallName.value
    }
    return 'Выбор заказа для редактирования: Стол '+tableName.value
})
const field=computed(()=>{
    if(hint.value){
        return hint.value
    }
    if(creating.value){
        return guests.value
    }
    return code.value
})
const waiter=computed(()=>{
    if(auth.employee){
        return auth.employee.name
    }
    return ''
})

function label(index:number){
    if(orders.value.length>1){
        return tableName.value+'.'+(index+1)
    }
    return tableName.value
}

function money(value:number){
    return value.toFixed(2)
}

function startNew(){
    if(!canCreate.value){
        return
    }
    guests.value=''
    hint.value=''
    startedAt.value=new Date()
    creating.value=true
}

function press(key:string){
    hint.value=''
    if(creating.value){
        if(guests.value.length>=2){
            return
        }
        if(guests.value===''&&key==='0'){
            return
        }
        guests.value=guests.value+key
        return
    }
    if(code.value.length<2){
        code.value=code.value+key
    }
}

function erase(){
    hint.value=''
    if(creating.value){
        guests.value=guests.value.slice(0,-1)
        return
    }
    code.value=code.value.slice(0,-1)
}

async function create(empty:boolean){
    const count=Number(guests.value)
    if(busy.value){
        return
    }
    if(!(count>=1)){
        hint.value='Введите кол-во гостей'
        return
    }
    busy.value=true
    try{
        await order.create(tableId.value,count)
    }catch(caught){
        if(caught instanceof Error){
            hint.value=caught.message
        }
    }
    busy.value=false
    if(!order.current||hint.value){
        return
    }
    if(empty){
        await navigateTo('/hall')
        return
    }
    await navigateTo('/order/'+order.current.id)
}

async function open(item:Order){
    await navigateTo('/order/'+item.id)
}

async function confirm(){
    if(creating.value){
        await create(false)
        return
    }
    const index=Number(code.value)
    const found=orders.value[index-1]
    if(found){
        await open(found)
        return
    }
    const only=orders.value[0]
    if(code.value===''&&orders.value.length===1&&only){
        await open(only)
        return
    }
    hint.value='Нет заказа '+code.value
    code.value=''
}

async function back(){
    if(creating.value&&orders.value.length>0){
        creating.value=false
        return
    }
    await navigateTo('/hall')
}

watchEffect(()=>{
    title.value={path:route.path,text:heading.value}
})

onMounted(async()=>{
    await hall.load()
    if(route.query.new==='1'||orders.value.length===0){
        startNew()
    }
})
</script>

<template>
    <section class="rs flex-1 grid grid-cols-[minmax(0,81fr)_minmax(0,19fr)] min-h-0">
        <div v-if="!creating" class="flex flex-col gap-2 min-h-0 p-1">
            <div class="rs-cards" role="list" :aria-label="'Заказы стола '+tableName">
                <button v-for="(item,index) in orders" :key="item.id" type="button" role="listitem" class="rs-card" :class="item.status==='precheck'?'rs-card--pre':''" @click="open(item)">
                    <span class="rs-card__top"><span class="rs-card__table">{{label(index)}}</span><span class="rs-card__sum">{{money(item.total)}}</span></span>
                    <span class="rs-card__row"><span>{{auth.employee&&item.waiterId===auth.employee.id?auth.employee.name:'Официант '+item.waiterId}}</span><span>{{timeFormatter.format(new Date(item.openedAt))}}</span></span>
                    <span class="pl-1">{{item.status==='precheck'?'Пречек':'Основная'}} · Заказ № {{item.number}}</span>
                    <span class="rs-card__big">Гостей: {{item.guests}}</span>
                </button>
            </div>
            <div class="mt-auto flex gap-6 px-2 py-1 rc-table-sums font-bold">
                <span>Общая сумма: {{money(orders.reduce((sum,item)=>sum+item.total,0))}}</span>
                <span>Оплаченная сумма: {{money(orders.reduce((sum,item)=>sum+item.payments.reduce((acc,pay)=>acc+pay.amount,0),0))}}</span>
            </div>
        </div>
        <div v-else class="grid grid-cols-[minmax(0,1fr)_200px] gap-3 min-h-0 p-2">
            <div class="flex flex-col gap-1 min-h-0">
                <span class="rs-label">Кол-во гостей</span>
                <div class="grid grid-cols-6 gap-1" role="group" aria-label="Кол-во гостей">
                    <button v-for="item in quick" :key="item" type="button" class="rs-key min-h-[72px]! text-[26px]!" :class="guests===item?'rs-key--sel':''" :aria-label="'Гостей '+item" @click="guests=item;hint=''">{{item}}</button>
                </div>
                <span class="rs-label mt-3">Заказы стола</span>
                <div class="grid grid-cols-6 gap-1">
                    <button v-for="(item,index) in orders" :key="item.id" type="button" class="rs-key rs-key--small min-h-[60px]!" @click="open(item)">{{label(index)}} · {{money(item.total)}}</button>
                    <span v-for="index in Math.max(0,6-orders.length)" :key="'e'+index" class="rs-key rs-key--hatch min-h-[60px]" aria-hidden="true"></span>
                </div>
                <span class="rs-label mt-3">Осн. Официант</span>
                <div class="grid grid-cols-6 gap-1">
                    <span class="rs-key rs-key--dark min-h-[60px]">{{waiter}}</span>
                    <span v-for="index in 5" :key="'w'+index" class="rs-key rs-key--hatch min-h-[60px]" aria-hidden="true"></span>
                </div>
            </div>
            <div class="flex flex-col gap-1">
                <span class="rs-label">Кол-во гостей</span>
                <div class="rs-value text-[28px]!">{{guests||'—'}}</div>
                <span class="rs-label">Стол</span>
                <div class="rs-value">{{tableName}}<template v-if="table"> · {{table.seats}} мест</template></div>
                <span class="rs-label">Зал</span>
                <div class="rs-value">{{hallName}}</div>
                <span class="rs-label">Осн. Официант</span>
                <div class="rs-value">{{waiter}}</div>
            </div>
        </div>
        <aside class="rs-side" aria-label="Клавиатура">
            <div class="rs-info">
                <div>Время создания: {{creating?timeFormatter.format(startedAt):'—'}}</div>
                <div>Стол: {{tableName}} · {{hallName}}</div>
            </div>
            <output class="rs-field" :class="[hint?'rs-field--hint':'',creating?'rs-field--active':'']" aria-live="polite">{{field}}</output>
            <div class="rs-numpad">
                <button v-for="key in keys" :key="key" type="button" class="rs-key rs-key--num" :class="key==='0'?'col-span-2':''" @click="press(key)">{{key}}</button>
                <button type="button" class="rs-key rs-key--num" aria-label="Стереть" @click="erase">Удл</button>
            </div>
            <div class="rs-pair">
                <button type="button" class="rs-key rs-key--fn" :aria-pressed="creating" :disabled="!canCreate" @click="startNew">Новый заказ</button>
                <button type="button" class="rs-key rs-key--fn rs-key--small" :disabled="orders.length===0" :aria-pressed="!creating" @click="creating=false">Заказы стола</button>
            </div>
            <button v-if="creating" type="button" class="rs-key rs-key--fn min-h-[52px]" :class="guests===''?'rs-key--hatch':''" :disabled="busy" @click="create(false)">Создать и редактировать</button>
            <button v-if="creating" type="button" class="rs-key rs-key--fn rs-key--small min-h-[44px]" :class="guests===''?'rs-key--hatch':''" :disabled="busy" @click="create(true)">Создать пустой заказ</button>
            <div class="rs-pair mt-auto">
                <button type="button" class="rs-key rs-key--no" aria-label="Назад в зал" @click="back">
                    <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>
                </button>
                <button type="button" class="rs-key rs-key--go" :class="creating&&guests===''?'rs-key--hatch':''" aria-label="Подтвердить" :disabled="busy" @click="confirm">
                    <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M9 21l7 7 15-16"/></svg>
                </button>
            </div>
        </aside>
    </section>
</template>
