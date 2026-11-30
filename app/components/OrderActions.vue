<script setup lang="ts">
type Menu=''|'dop'|'zakaz'|'oplata'|'razbit'

const props=defineProps<{canSend:boolean,hasSelection:boolean,locked:boolean,canPrecheck:boolean,canPay:boolean,canSplit:boolean,canMove:boolean,delivery:boolean,manySeats:boolean,canModifiers:boolean,total:number,seat:string,waiter:string,course:string,place:string,number:number,preset:number|null,hint:string,qtyFrame:boolean}>()
const input=defineModel<string>('input',{default:''})
const emit=defineEmits<{send:[],qty:[],dish:[],seat:[],remove:[],precheck:[],precheckSeats:[],cancelPrecheck:[],pay:[],prepay:[],back:[],discount:[],markup:[],modifiers:[],documents:[],courses:[],addSeat:[],move:[],split:[mode:'lines'|'seats'],erase:[wasEmpty:boolean]}>()
const sync=useSyncStore()
const open=ref<Menu>('')
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})
const totalText=computed(()=>moneyFormatter.format(props.total).replace(',','.'))
const titles:Record<Menu,string>={'':'','dop':'Доп','zakaz':'Заказ','oplata':'Оплата','razbit':'Разбить'}
const hintText=computed(()=>{
    if(open.value){
        return 'Меню операций\\'+titles[open.value]
    }
    return props.hint
})

function toggle(menu:Menu){
    if(open.value===menu){
        open.value=''
        return
    }
    open.value=menu
}

</script>

<template>
    <aside class="rk-col" aria-label="Функции">
        <div class="rk-side__top">
            <button type="button" class="rk-key" @click="emit('seat')">{{seat}}</button>        </div>
        <dl class="rk-info">
            <div><dt class="inline">Осн. Официант </dt><dd class="inline"><b>{{waiter}}</b></dd></div>
            <div><dt class="inline">Порядок подачи: </dt><dd class="inline">{{course}}</dd></div>
            <div><dt class="inline">Стол: </dt><dd class="inline">{{place}}</dd></div>
            <div><dt class="inline">Заказ: </dt><dd class="inline">№ {{number}}</dd></div>
            <div><dt class="inline">Тип пакета: </dt><dd class="inline">Автоматически</dd></div>
        </dl>
        <output v-if="input" class="rk-input" aria-label="Поле ввода"><span class="rk-input__value rk-input__value--on">{{input}}</span></output>
        <output v-else-if="preset!==null" class="rk-input" data-testid="qty-preset" aria-label="Кол-во для следующего блюда"><span class="rk-input__note">Кол-во для следующего блюда</span><span class="rk-input__value rk-input__value--on">{{String(preset).replace('.',',')}}</span></output>
        <output v-else class="rk-input" aria-label="Поле ввода"><span class="rk-input__value"></span></output>
        <NumPad v-model="input" rk allow-dot :max-length="7" @erase="(wasEmpty)=>emit('erase',wasEmpty)"/>
        <div v-if="open==='dop'" class="rk-fn" role="group" aria-label="Доп">
            <button type="button" class="rk-key rk-key--back" aria-label="Назад в меню операций" @click="open=''">←</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked" @click="emit('discount')">Скидки</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked" @click="emit('markup')">Наценки</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="!canModifiers" @click="emit('modifiers')">Содержание</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="!hasSelection||locked" @click="emit('remove')">Удалить</button>
        </div>
        <div v-else-if="open==='zakaz'" class="rk-fn" role="group" aria-label="Заказ">
            <button type="button" class="rk-key rk-key--back" aria-label="Назад в меню операций" @click="open=''">←</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" @click="emit('documents')">Документы</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" @click="emit('courses')">Подача</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked" @click="emit('addSeat')">Добавить место</button>
            <button v-if="canMove&&!delivery" type="button" class="rk-key rk-key--func rk-key--xs" @click="emit('move')">Свойства заказа</button>
        </div>
        <div v-else-if="open==='oplata'" class="rk-fn" role="group" aria-label="Оплата">
            <button type="button" class="rk-key rk-key--back" aria-label="Назад в меню операций" @click="open=''">←</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="!canPay" @click="emit('pay')">Расчёт заказа</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="!canPay||total<=0" @click="emit('prepay')">Предоплата</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked||!canPrecheck" @click="emit('precheck')">Пречек</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked||!canPrecheck||!manySeats" @click="emit('precheckSeats')">Пречек по местам</button>
            <button type="button" class="rk-key rk-key--stop rk-key--xs" :disabled="!locked" @click="emit('cancelPrecheck')">Отмена пречека</button>
        </div>
        <div v-else-if="open==='razbit'" class="rk-fn" role="group" aria-label="Разбить">
            <button type="button" class="rk-key rk-key--back" aria-label="Назад в меню операций" @click="open=''">←</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked" @click="emit('split','lines')">Разбить по позициям</button>
            <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="locked||!manySeats" @click="emit('split','seats')">Разбить по местам</button>
        </div>
        <div v-else class="rk-fn" role="group" aria-label="Меню операций">
            <button type="button" class="rk-key rk-key--func" @click="emit('dish')">Блюдо</button>
            <button type="button" class="rk-key rk-key--func" :class="qtyFrame?'rk-key--frame':''" :disabled="locked" @click="emit('qty')">Кол-во</button>
            <button type="button" class="rk-key rk-key--func rk-key--big" @click="emit('seat')">Место</button>
            <button v-if="locked" type="button" class="rk-key rk-key--stop rk-key--sm" @click="emit('cancelPrecheck')">Отмена пречека</button>
            <button v-else type="button" class="rk-key rk-key--func" :disabled="!canPrecheck" @click="emit('precheck')">Пречек</button>
            <button type="button" class="rk-key rk-key--func rk-key--big rk-key--sub" @click="toggle('dop')">Доп</button>
            <button type="button" class="rk-key rk-key--func rk-key--big rk-key--sub" @click="toggle('zakaz')">Заказ</button>
            <button type="button" class="rk-key rk-key--func rk-key--sub" @click="toggle('oplata')">Оплата</button>
            <button type="button" class="rk-key rk-key--func rk-key--sub" :disabled="!canSplit||delivery" @click="toggle('razbit')">Разбить</button>
        </div>
        <button type="button" class="rk-key rk-key--stop rk-paybar flex-col" :disabled="!canPay||total<=0" @click="emit('pay')"><span>Оплатить Сом:</span><span>{{totalText}}</span></button>
        <div class="rk-yesno">
            <button type="button" class="rk-key rk-key--go" aria-label="Подтвердить" :disabled="!canSend||locked" @click="emit('send')">✔</button>
            <button type="button" class="rk-key rk-key--stop rk-key--go" :aria-label="delivery?'К доставкам':'Выход'" @click="emit('back')">✖</button>
        </div>
        <p class="rk-hint">
            <ClientOnly>
                <span v-if="!sync.online" class="rk-hint__net" role="status">Нет сети</span>
                <span v-if="sync.pending>0" class="rk-hint__net rk-hint__net--queue" role="status">В очереди: {{sync.pending}}</span>
                <button v-if="sync.lastError" type="button" class="rk-hint__net" :title="sync.lastError" @click="sync.clearError()">Ошибка очереди ✕</button>
            </ClientOnly>
            {{hintText}}
        </p>
    </aside>
</template>
