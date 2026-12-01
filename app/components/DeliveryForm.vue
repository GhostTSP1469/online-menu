<script setup lang="ts">
import type {Customer,DeliveryPayKind,DeliveryType,Dish} from '~/types'
import type {DeliveryInput} from '~/types/api'
import {payKindNames,deliveryStatusNames} from '~/stores/delivery'

type Line={dishId:number,qty:number,variantId?:number}

const emit=defineEmits<{close:[],created:[id:number]}>()
const delivery=useDeliveryStore()
const menu=useMenuStore()
const error=ref('')
const busy=ref(false)
const phone=ref('')
const name=ref('')
const address=ref('')
const addressId=ref<number|null>(null)
const phoneError=ref('')
const zoneId=ref<number|null>(null)
const type=ref<DeliveryType>('delivery')
const time=ref('')
const payKind=ref<DeliveryPayKind>('cash')
const changeFrom=ref('')
const comment=ref('')
const lines=ref<Line[]>([])
const categoryId=ref<number|null>(null)
const customer=ref<Customer|null>(null)
const useBonus=ref(false)
const payKinds:DeliveryPayKind[]=['cash','card','online']
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit'})

const dishes=computed(()=>{
    if(categoryId.value===null){
        return []
    }
    return menu.dishesOf(categoryId.value)
})
const zone=computed(()=>{
    if(zoneId.value===null){
        return null
    }
    return delivery.zoneOf(zoneId.value)
})
const subtotal=computed(()=>{
    let sum=0
    for(const line of lines.value){
        sum+=priceOf(line)*line.qty
    }
    return Math.round(sum*100)/100
})
const fee=computed(()=>{
    if(type.value==='pickup'||!zone.value){
        return 0
    }
    return zone.value.fee
})

function variantOf(line:Line){
    const dish=menu.dishes.find((item)=>item.id===line.dishId)
    if(dish&&dish.variants&&line.variantId!==undefined){
        return dish.variants.find((item)=>item.id===line.variantId)||null
    }
    return null
}

function priceOf(line:Line){
    const variant=variantOf(line)
    if(variant){
        return variant.price
    }
    const dish=menu.dishes.find((item)=>item.id===line.dishId)
    if(dish){
        return dish.price
    }
    return 0
}

function nameOf(line:Line){
    const dish=menu.dishes.find((item)=>item.id===line.dishId)
    if(!dish){
        return String(line.dishId)
    }
    const variant=variantOf(line)
    if(variant){
        return dish.name+' '+variant.name
    }
    return dish.name
}

function dateOf(value:string){
    return dateFormatter.format(new Date(value))
}

async function lookup(){
    customer.value=null
    useBonus.value=false
    addressId.value=null
    phoneError.value=''
    error.value=''
    const typed=phone.value
    try{
        const found=await delivery.findByPhone(typed)
        if(found&&phone.value===typed){
            await pick(found)
            return
        }
        await delivery.searchCustomers(typed)
        if(customer.value){
            delivery.customers=[]
        }
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
}

async function pick(item:Customer){
    customer.value=item
    phone.value=item.phone
    name.value=item.name
    address.value=''
    addressId.value=null
    const first=item.addresses[0]
    if(first){
        addressId.value=first.id
    }else{
        address.value=item.address
    }
    delivery.customers=[]
    try{
        await delivery.loadHistory(item.id)
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
}

const variantDish=ref<Dish|null>(null)

function addDish(dishId:number,variantId?:number){
    const dish=menu.dishes.find((item)=>item.id===dishId)
    if(dish&&dish.variants&&dish.variants.length&&variantId===undefined){
        variantDish.value=dish
        return
    }
    const same=lines.value.find((line)=>line.dishId===dishId&&line.variantId===variantId)
    if(same){
        same.qty++
        return
    }
    lines.value.push({dishId,qty:1,variantId})
}

function chooseVariant(variantId:number){
    const dish=variantDish.value
    variantDish.value=null
    if(dish){
        addDish(dish.id,variantId)
    }
}

function minus(index:number){
    const line=lines.value[index]
    if(!line){
        return
    }
    line.qty--
    if(line.qty<=0){
        lines.value.splice(index,1)
    }
}

function desiredAt(){
    if(time.value===''){
        return null
    }
    const now=new Date()
    const parts=time.value.split(':')
    now.setHours(Number(parts[0]),Number(parts[1]),0,0)
    return now.toISOString()
}

function chooseTime(){
    if(time.value!==''){
        return
    }
    const later=new Date(Date.now()+3600000)
    time.value=String(later.getHours()).padStart(2,'0')+':00'
}

function newAddress(){
    addressId.value=null
    address.value=''
}

async function save(){
    if(phone.value.replace(/\D/g,'').length<7){
        phoneError.value='Укажите телефон гостя'
        error.value=phoneError.value
        return
    }
    if(zoneId.value===null){
        error.value='Выберите зону доставки'
        return
    }
    if(lines.value.length===0){
        error.value='Добавьте блюда'
        return
    }
    let change:number|null=null
    if(payKind.value==='cash'&&changeFrom.value!==''){
        change=Number(changeFrom.value)
    }
    const data:DeliveryInput={type:type.value,customerName:name.value.trim(),phone:phone.value.trim(),address:address.value.trim(),comment:comment.value.trim(),zoneId:zoneId.value,desiredAt:desiredAt(),payKind:payKind.value,changeFrom:change,lines:lines.value.map((line)=>({dishId:line.dishId,qty:line.qty,variantId:line.variantId}))}
    if(useBonus.value&&customer.value&&customer.value.bonus>0){
        data.useBonus=customer.value.bonus
    }
    if(type.value==='delivery'&&addressId.value!==null){
        data.addressId=addressId.value
        delete data.address
    }
    if(type.value==='delivery'&&addressId.value===null&&address.value.trim()===''){
        error.value='Укажите адрес'
        return
    }
    error.value=''
    busy.value=true
    try{
        const result=await delivery.create(data)
        emit('created',result.id)
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

onMounted(async()=>{
    delivery.customers=[]
    delivery.history=[]
    await menu.load()
    const first=menu.categories.find((item)=>item.parentId===null)
    if(first){
        categoryId.value=first.id
    }
    const firstZone=delivery.zones[0]
    if(firstZone){
        zoneId.value=firstZone.id
    }
})
</script>

<template>
    <div class="grid grid-cols-[minmax(19rem,30%)_minmax(0,1fr)] min-h-0">
        <form class="flex flex-col gap-3 px-6 py-5 min-h-0 overflow-auto border-r dl-split [&>*]:shrink-0" aria-label="Гость и адрес" @submit.prevent="save">
            <div class="dl-seg" role="group" aria-label="Тип заказа">
                <button type="button" :aria-pressed="type==='delivery'" @click="type='delivery'">Доставка</button>
                <button type="button" :aria-pressed="type==='pickup'" @click="type='pickup'">Самовывоз</button>
            </div>
            <h2 class="dl-caps pt-1">Данные гостя</h2>
            <label class="flex flex-col gap-1">
                <input v-model="phone" type="tel" class="dl-input" aria-label="Телефон" placeholder="Телефон" autocomplete="off" required :aria-invalid="phoneError!==''" @input="lookup">
                <span v-if="phoneError" class="dl-err text-sm">{{phoneError}}</span>
            </label>
            <div v-if="delivery.customers.length" class="flex flex-col gap-1" role="listbox" aria-label="Найденные гости">
                <button v-for="item in delivery.customers" :key="item.id" type="button" role="option" class="dl-option" @click="pick(item)">{{item.name}}, {{item.phone}}<span class="text-sm dl-muted">&nbsp; {{item.orders}} зак.</span></button>
            </div>
            <input v-model="name" type="text" maxlength="60" class="dl-input" aria-label="Имя гостя" placeholder="Имя">
            <template v-if="type==='delivery'">
                <h2 class="dl-caps pt-1">Адрес доставки</h2>
                <div v-if="customer&&customer.addresses.length" class="flex flex-col gap-1" role="radiogroup" aria-label="Адреса гостя">
                    <button v-for="item in customer.addresses" :key="item.id" type="button" role="radio" class="dl-option" :aria-checked="addressId===item.id" @click="addressId=item.id">{{item.text}}</button>
                    <button type="button" role="radio" class="dl-option" :aria-checked="addressId===null" @click="newAddress">+ Новый адрес</button>
                </div>
                <input v-if="addressId===null" v-model="address" type="text" maxlength="120" class="dl-input" aria-label="Адрес" placeholder="Улица, номер дома, квартира">
            </template>
            <label class="flex flex-col gap-1"><span class="dl-caps">Зона доставки</span>
                <select v-model="zoneId" class="dl-input" aria-label="Зона"><option v-for="item in delivery.zones" :key="item.id" :value="item.id">{{item.name}}, {{item.fee}} с</option></select>
            </label>
            <input v-model="comment" type="text" maxlength="120" class="dl-input" aria-label="Комментарий" placeholder="Комментарий к заказу">
            <h2 class="dl-caps pt-1">Получение заказа</h2>
            <div class="dl-seg" role="group" aria-label="Время получения">
                <button type="button" :aria-pressed="time===''" @click="time=''">Как можно скорее</button>
                <button type="button" :aria-pressed="time!==''" @click="chooseTime">Ко времени</button>
            </div>
            <input v-if="time!==''" v-model="time" type="time" class="dl-input" aria-label="Ко времени">
            <template v-if="customer">
                <div class="dl-card" aria-label="Карточка гостя">
                    <div class="flex justify-between gap-2"><span class="font-semibold">{{customer.name}}</span><span class="dl-card__level">{{customer.level}}</span></div>
                    <div class="flex justify-between gap-2 text-sm"><span>Бонусы</span><AppMoney :value="customer.bonus" class="font-semibold"/></div>
                    <div class="flex justify-between gap-2 text-sm dl-muted"><span>Начислено {{customer.bonusEarned}}</span></div>
                    <label v-if="customer.bonus>0" class="flex items-center gap-2 min-h-9"><input v-model="useBonus" type="checkbox" class="w-5 h-5"><span>Списать бонусы</span></label>
                </div>
                <h3 class="dl-caps pt-1">История гостя, {{customer.orders}} зак. на <AppMoney :value="customer.spent"/></h3>
                <p v-if="delivery.history.length===0" class="text-sm dl-muted">Заказов не было</p>
                <div v-for="item in delivery.history" :key="item.id" class="flex justify-between text-sm"><span>{{dateOf(item.createdAt)}} № {{item.number}}, {{deliveryStatusNames[item.status]}}</span><AppMoney :value="item.total"/></div>
            </template>
        </form>
        <div class="grid grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] gap-5 px-6 py-5 min-h-0">
            <div class="flex flex-col gap-3 min-h-0 min-w-0">
                <h2 class="dl-caps">Состав заказа</h2>
                <CategoryBar v-model="categoryId" :categories="menu.categories"/>
                <DishGrid :dishes="dishes" :locked="false" class="flex-1" @add="addDish"/>
                <VariantDialog :dish="variantDish" @close="variantDish=null" @choose="chooseVariant"/>
            </div>
            <section class="flex flex-col gap-3 min-h-0" aria-label="Состав заказа">
                <div class="overflow-auto min-h-0 flex-1 flex flex-col">
                    <p v-if="lines.length===0" class="dl-muted dl-empty px-3 py-3 text-sm">+ Блюдо (выберите в меню слева)</p>
                    <div v-for="(line,index) in lines" :key="line.dishId+'-'+(line.variantId||0)" class="flex items-center gap-2 py-2 border-b dl-row">
                        <span class="flex-1">{{nameOf(line)}}<span class="block text-sm dl-muted"><AppMoney :value="priceOf(line)*line.qty"/></span></span>
                        <button type="button" class="dl-qty" :aria-label="'Меньше '+nameOf(line)" @click="minus(index)">−</button>
                        <span class="tabular-nums w-6 text-center">{{line.qty}}</span>
                        <button type="button" class="dl-qty" :aria-label="'Больше '+nameOf(line)" @click="line.qty++">+</button>
                    </div>
                </div>
                <h2 class="dl-caps">Оплата заказа</h2>
                <div class="dl-seg" role="group" aria-label="Оплата">
                    <button v-for="item in payKinds" :key="item" type="button" :aria-pressed="payKind===item" @click="payKind=item">{{payKindNames[item]}}</button>
                </div>
                <input v-if="payKind==='cash'" v-model="changeFrom" type="number" min="0" inputmode="decimal" class="dl-input" aria-label="Сдача с" placeholder="Сдача с">
                <dl class="dl-grid2 grid-cols-[1fr_auto]!">
                    <dt class="dl-strong">Блюда</dt><dd class="text-right"><AppMoney :value="subtotal"/></dd>
                    <dt class="dl-strong">Доставка</dt><dd class="text-right"><AppMoney :value="fee"/></dd>
                    <dt class="dl-strong font-bold">Общая сумма</dt><dd class="text-right text-lg font-bold"><AppMoney :value="subtotal+fee"/></dd>
                </dl>
                <p v-if="zone&&type==='delivery'&&subtotal<zone.minOrder" class="text-sm dl-warn">Минимальный заказ: {{zone.minOrder}}</p>
                <p v-if="error" role="alert" class="dl-err">{{error}}</p>
                <div class="flex gap-2">
                    <button type="button" class="dl-btn dl-btn--text flex-1" @click="emit('close')">Отмена</button>
                    <button type="button" class="dl-btn flex-[2]" :disabled="busy" @click="save">Принять заказ</button>
                </div>
            </section>
        </div>
    </div>
</template>
