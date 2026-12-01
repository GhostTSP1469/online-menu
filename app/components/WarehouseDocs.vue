<script setup lang="ts">
import type {StockDoc,StockDocKind} from '~/types'
import type {StockDocInput} from '~/types/api'
import {docKindNames,docStatusNames,writeoffReasons} from '~/stores/warehouse'
import {periodOf} from '~/stores/manager'

type EditKind=Exclude<StockDocKind,'sale'|'refund'>
type FormLine={productId:number,qty:string,price:string}
type PeriodKind='today'|'week'|'month'

const auth=useAuthStore()
const warehouse=useWarehouseStore()
const error=ref('')
const busy=ref(false)
const period=ref<PeriodKind>('month')
const filterKind=ref<StockDocKind|''>('')
const formOpen=ref(false)
const editId=ref<number|null>(null)
const kind=ref<EditKind>('receipt')
const date=ref(todayText())
const warehouseId=ref(1)
const toWarehouseId=ref<number|null>(null)
const supplierId=ref<number|null>(null)
const reason=ref('')
const comment=ref('')
const responsible=ref('')
const outputProductId=ref<number|null>(null)
const outputQty=ref('')
const lines=ref<FormLine[]>([])
const pickId=ref<number|null>(null)
const periods:{key:PeriodKind,name:string}[]=[{key:'today',name:'Сегодня'},{key:'week',name:'Неделя'},{key:'month',name:'Месяц'}]
const editKinds:EditKind[]=['supplier_order','receipt','expense_invoice','transfer','inventory','writeoff','supplier_return','processing']
const kindShort:Record<StockDocKind,string>={receipt:'п/н',expense_invoice:'р/н',transfer:'в/п',inventory:'инв',writeoff:'с/п',supplier_return:'взп',supplier_order:'з/п',processing:'пер',refund:'взв',sale:'реал'}
const allKinds=Object.keys(docKindNames) as StockDocKind[]
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'})

const canEdit=computed(()=>auth.can('warehouse.edit'))
const doc=computed(()=>warehouse.currentDoc)
const readonly=computed(()=>doc.value!==null&&editId.value===doc.value.id&&doc.value.status==='posted')
const needSupplier=computed(()=>kind.value==='receipt'||kind.value==='supplier_return'||kind.value==='supplier_order')
const canReceive=computed(()=>canEdit.value&&readonly.value&&kind.value==='supplier_order')
const freeProducts=computed(()=>warehouse.products.filter((item)=>!lines.value.some((line)=>line.productId===item.id)))
const formTotal=computed(()=>{
    let sum=0
    for(const line of lines.value){
        sum+=Number(line.qty)*Number(line.price)
    }
    return Math.round(sum*100)/100
})

function todayText(){
    const now=new Date()
    return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
}

function dateOf(value:string){
    return dateFormatter.format(new Date(value))
}

function docTarget(item:StockDoc){
    if(item.kind==='transfer'){
        return warehouse.warehouseName(item.warehouseId)+' → '+warehouse.warehouseName(item.toWarehouseId)
    }
    if(item.supplierId!==null){
        return warehouse.warehouseName(item.warehouseId)+', '+warehouse.supplierName(item.supplierId)
    }
    if(item.reason){
        return warehouse.warehouseName(item.warehouseId)+', '+item.reason
    }
    return warehouse.warehouseName(item.warehouseId)
}

function productUnit(id:number){
    const product=warehouse.productOf(id)
    if(product){
        return product.unit
    }
    return ''
}

function expectedOf(productId:number){
    if(doc.value&&editId.value===doc.value.id){
        const found=doc.value.lines.find((line)=>line.productId===productId)
        if(found&&found.expected!==null){
            return found.expected
        }
    }
    return warehouse.balanceOf(productId)
}

function diffOf(line:FormLine){
    return Math.round((Number(line.qty)-expectedOf(line.productId))*1000)/1000
}

async function run(action:()=>Promise<unknown>){
    error.value=''
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }else{
            error.value='Не удалось выполнить действие'
        }
    }
    busy.value=false
}

async function choosePeriod(next:PeriodKind){
    period.value=next
    await run(()=>warehouse.loadDocs(periodOf(next)))
}

async function chooseKind(){
    let value:StockDocKind|null=null
    if(filterKind.value!==''){
        value=filterKind.value
    }
    await run(()=>warehouse.loadDocs(undefined,value))
}

function startNew(next:EditKind){
    warehouse.currentDoc=null
    editId.value=null
    kind.value=next
    date.value=todayText()
    const first=warehouse.warehouses[0]
    if(first){
        warehouseId.value=first.id
    }
    toWarehouseId.value=null
    supplierId.value=null
    reason.value=''
    comment.value=''
    responsible.value=''
    outputProductId.value=null
    outputQty.value=''
    lines.value=[]
    formOpen.value=true
    error.value=''
}

function receiveOrder(){
    const source=doc.value
    if(!source){
        return
    }
    const copied=lines.value.map((line)=>({productId:line.productId,qty:line.qty,price:line.price}))
    startNew('receipt')
    warehouseId.value=source.warehouseId
    supplierId.value=source.supplierId
    comment.value='По заказу поставщику №'+source.number
    lines.value=copied
}

async function openDoc(id:number){
    await run(async()=>{
        const found=await warehouse.openDoc(id)
        editId.value=found.id
        if(found.kind!=='sale'&&found.kind!=='refund'){
            kind.value=found.kind
        }
        date.value=found.date.slice(0,10)
        warehouseId.value=found.warehouseId
        toWarehouseId.value=found.toWarehouseId
        supplierId.value=found.supplierId
        reason.value=found.reason
        comment.value=found.comment
        responsible.value=''
        if(found.responsible){
            responsible.value=found.responsible
        }
        outputProductId.value=null
        outputQty.value=''
        if(found.outputProductId){
            outputProductId.value=found.outputProductId
            outputQty.value=String(found.outputQty)
        }
        lines.value=found.lines.map((line)=>({productId:line.productId,qty:String(line.qty),price:String(line.price)}))
        formOpen.value=true
    })
}

async function syncStock(){
    if(kind.value==='inventory'){
        await run(()=>warehouse.loadStock(warehouseId.value))
    }
}

function addLine(){
    if(pickId.value===null){
        return
    }
    const product=warehouse.productOf(pickId.value)
    if(!product){
        return
    }
    let qty=''
    if(kind.value==='inventory'){
        qty=String(warehouse.balanceOf(product.id))
    }
    lines.value.push({productId:product.id,qty,price:String(product.cost)})
    pickId.value=null
}

function removeLine(index:number){
    lines.value.splice(index,1)
}

function input():StockDocInput{
    const data:StockDocInput={kind:kind.value,date:new Date(date.value+'T12:00:00').toISOString(),warehouseId:warehouseId.value,comment:comment.value.trim(),lines:lines.value.map((line)=>({productId:line.productId,qty:Number(line.qty),price:Number(line.price)}))}
    if(kind.value==='transfer'){
        data.toWarehouseId=toWarehouseId.value
    }
    if(needSupplier.value){
        data.supplierId=supplierId.value
    }
    if(kind.value==='writeoff'){
        data.reason=reason.value
    }
    if(kind.value==='inventory'){
        data.responsible=responsible.value.trim()
    }
    if(kind.value==='processing'){
        data.outputProductId=outputProductId.value
        data.outputQty=Number(outputQty.value)
    }
    return data
}

async function save(post:boolean){
    await run(async()=>{
        if(editId.value===null){
            const created=await warehouse.createDoc(input(),post)
            editId.value=created.id
            return
        }
        const id=editId.value
        await warehouse.updateDoc(id,input())
        if(post){
            await warehouse.postDoc(id)
        }
    })
}

async function unpost(){
    const id=editId.value
    if(id!==null){
        await run(()=>warehouse.unpostDoc(id))
    }
}

async function remove(){
    const id=editId.value
    if(id===null){
        return
    }
    await run(async()=>{
        await warehouse.removeDoc(id)
        formOpen.value=false
        editId.value=null
    })
}
</script>

<template>
    <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-2 min-h-0">
        <section class="rc-panel flex flex-col min-h-0" aria-label="Документы">
            <div class="flex flex-wrap items-center gap-2 p-2">
                <div class="rc-seg" role="group" aria-label="Период">
                    <button v-for="item in periods" :key="item.key" type="button" class="rc-btn min-h-12 px-3" :class="period===item.key?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="period===item.key" @click="choosePeriod(item.key)">{{item.name}}</button>
                </div>
                <select v-model="filterKind" class="rc-input flex-1 min-w-40" aria-label="Вид документа" @change="chooseKind">
                    <option value="">Все документы</option>
                    <option v-for="item in allKinds" :key="item" :value="item">{{docKindNames[item]}}</option>
                </select>
            </div>
            <div v-if="canEdit" class="flex flex-wrap gap-1 px-2 pb-2">
                <AppButton v-for="item in editKinds" :key="item" class="rc-btn--go text-sm px-2" @click="startNew(item)">+ {{docKindNames[item]}}</AppButton>
            </div>
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Тип</th><th>Номер</th><th>Дата</th><th>Вид</th><th>Подразделение</th><th class="win-money">Сумма</th><th>Статус</th></tr></thead>
                    <tbody>
                        <tr v-if="warehouse.docs.length===0"><td colspan="7" class="text-text-muted">Документов нет</td></tr>
                        <tr v-for="item in warehouse.docs" :key="item.id" class="cursor-pointer" :class="editId===item.id?'win-row--sel':''" tabindex="0" @click="openDoc(item.id)" @keydown.enter="openDoc(item.id)">
                            <td><span class="win-kind" :class="'win-kind--'+item.kind">{{kindShort[item.kind]}}</span></td>
                            <td class="tabular-nums" :class="item.status==='posted'?'':'win-draft'">{{item.number}}</td>
                            <td class="whitespace-nowrap">{{dateOf(item.date)}}</td>
                            <td>{{docKindNames[item.kind]}}</td>
                            <td class="text-sm">{{docTarget(item)}}</td>
                            <td class="win-money"><AppMoney :value="item.amount"/></td>
                            <td><span class="rc-badge" :class="item.status==='posted'?'rc-badge--ready':'rc-badge--new'">{{docStatusNames[item.status]}}</span></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <section class="rc-panel flex flex-col gap-2 p-3 min-h-0" aria-label="Документ">
            <p v-if="error" role="alert" class="rc-panel px-3 py-2 win-bad font-semibold">{{error}}</p>
            <p v-if="!formOpen" class="text-text-muted">Выберите документ или создайте новый</p>
            <template v-else>
                <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-lg font-bold">{{docKindNames[kind]}}<template v-if="doc&&editId===doc.id"> № {{doc.number}}</template></h2>
                    <span v-if="doc&&editId===doc.id" class="rc-badge" :class="doc.status==='posted'?'rc-badge--ready':'rc-badge--new'">{{docStatusNames[doc.status]}}</span>
                    <span v-else class="rc-badge rc-badge--new">Новый</span>
                </div>
                <fieldset class="grid grid-cols-3 gap-2" :disabled="readonly||!canEdit">
                    <label class="flex flex-col gap-1"><span class="rc-eyebrow">Дата</span><input v-model="date" type="date" class="rc-input"></label>
                    <label class="flex flex-col gap-1"><span class="rc-eyebrow">{{kind==='transfer'?'Из подразделения':'Подразделение'}}</span>
                        <select v-model="warehouseId" class="rc-input" @change="syncStock"><option v-for="item in warehouse.warehouses" :key="item.id" :value="item.id">{{item.name}}</option></select>
                    </label>
                    <label v-if="kind==='transfer'" class="flex flex-col gap-1"><span class="rc-eyebrow">В подразделение</span>
                        <select v-model="toWarehouseId" class="rc-input"><option :value="null">—</option><option v-for="item in warehouse.warehouses" :key="item.id" :value="item.id">{{item.name}}</option></select>
                    </label>
                    <label v-if="needSupplier" class="flex flex-col gap-1"><span class="rc-eyebrow">Поставщик</span>
                        <select v-model="supplierId" class="rc-input" aria-label="Поставщик"><option :value="null">—</option><option v-for="item in warehouse.suppliers" :key="item.id" :value="item.id">{{item.name}}</option></select>
                    </label>
                    <label v-if="kind==='writeoff'" class="flex flex-col gap-1"><span class="rc-eyebrow">Причина</span>
                        <select v-model="reason" class="rc-input" aria-label="Причина списания"><option value="">—</option><option v-for="item in writeoffReasons" :key="item" :value="item">{{item}}</option></select>
                    </label>
                    <label v-if="kind==='inventory'" class="flex flex-col gap-1"><span class="rc-eyebrow">Ответственное лицо</span><input v-model="responsible" type="text" maxlength="60" class="rc-input" :disabled="readonly||!canEdit" aria-label="Ответственное лицо"></label>
                    <label v-if="kind==='processing'" class="flex flex-col gap-1"><span class="rc-eyebrow">Результат</span>
                        <select v-model="outputProductId" class="rc-input" aria-label="Товар-результат"><option :value="null">—</option><option v-for="item in warehouse.products" :key="item.id" :value="item.id">{{item.name}}, {{item.unit}}</option></select>
                    </label>
                    <label v-if="kind==='processing'" class="flex flex-col gap-1"><span class="rc-eyebrow">Выход</span><input v-model="outputQty" type="number" min="0" step="any" inputmode="decimal" class="rc-input" aria-label="Выход переработки"></label>
                    <label class="flex flex-col gap-1 col-span-3"><span class="rc-eyebrow">Комментарий</span><input v-model="comment" type="text" maxlength="120" class="rc-input"></label>
                </fieldset>
                <div class="overflow-auto min-h-0 flex-1">
                    <table class="rc-grid-table">
                        <thead>
                            <tr>
                                <th>Товар</th>
                                <th v-if="kind==='inventory'" class="text-right">Учёт</th>
                                <th class="text-right">{{kind==='inventory'?'Факт':'Кол-во'}}</th>
                                <th v-if="kind==='inventory'" class="text-right">Разница</th>
                                <th class="text-right">Цена</th>
                                <th class="text-right">Сумма</th>
                                <th><span class="sr-only">Убрать</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="lines.length===0"><td colspan="7" class="text-text-muted">Добавьте товары</td></tr>
                            <tr v-for="(line,index) in lines" :key="line.productId">
                                <td>{{warehouse.productName(line.productId)}} <span class="text-text-muted text-sm">{{productUnit(line.productId)}}</span></td>
                                <td v-if="kind==='inventory'" class="text-right tabular-nums">{{expectedOf(line.productId)}}</td>
                                <td class="text-right"><input v-model="line.qty" type="number" min="0" step="0.001" inputmode="decimal" class="rc-input w-28 text-right" :disabled="readonly||!canEdit" :aria-label="'Количество '+warehouse.productName(line.productId)"></td>
                                <td v-if="kind==='inventory'" class="text-right tabular-nums font-bold" :class="diffOf(line)<0?'win-bad':''">{{diffOf(line)}}</td>
                                <td class="text-right"><input v-model="line.price" type="number" min="0" step="0.01" inputmode="decimal" class="rc-input w-28 text-right" :disabled="readonly||!canEdit" :aria-label="'Цена '+warehouse.productName(line.productId)"></td>
                                <td class="text-right"><AppMoney :value="Number(line.qty)*Number(line.price)"/></td>
                                <td><AppButton v-if="!readonly&&canEdit" variant="danger" :aria-label="'Убрать '+warehouse.productName(line.productId)" @click="removeLine(index)">✕</AppButton></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-if="!readonly&&canEdit" class="flex gap-2">
                    <select v-model="pickId" class="rc-input flex-1" aria-label="Товар для добавления">
                        <option :value="null">Выберите товар…</option>
                        <option v-for="item in freeProducts" :key="item.id" :value="item.id">{{item.name}} ({{item.unit}})</option>
                    </select>
                    <AppButton :disabled="pickId===null" @click="addLine">Добавить строку</AppButton>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <div class="rc-lcd px-3 py-1 mr-auto"><span class="text-sm">Итого</span> <AppMoney :value="formTotal" class="text-xl font-bold"/></div>
                    <template v-if="canEdit">
                        <template v-if="!readonly">
                            <AppButton v-if="editId!==null" variant="danger" :disabled="busy" @click="remove">Удалить</AppButton>
                            <AppButton :disabled="busy||lines.length===0" @click="save(false)">Сохранить</AppButton>
                            <AppButton class="rc-btn--go" :disabled="busy||lines.length===0" @click="save(true)">Сохранить и активировать</AppButton>
                        </template>
                        <AppButton v-if="canReceive" class="rc-btn--go" :disabled="busy" @click="receiveOrder">Приход по заказу</AppButton>
                        <AppButton v-if="readonly" class="rc-btn--warn" :disabled="busy" @click="unpost">Деактивировать</AppButton>
                    </template>
                    <AppButton variant="ghost" @click="formOpen=false">Закрыть</AppButton>
                </div>
            </template>
        </section>
    </div>
</template>
