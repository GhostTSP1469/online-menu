<script setup lang="ts">
import type {OrderLine,SplitItem,OrderDocument} from '~/types'
import {lineTotal} from '~/stores/order'

type Column={key:number,title:string,lines:OrderLine[],total:number}

const props=defineProps<{open:boolean,lines:OrderLine[],place:string,busy:boolean}>()
const emit=defineEmits<{close:[],save:[groups:SplitItem[][],print:boolean]}>()
const auth=useAuthStore()
const printer=usePrintStore()
const owner=ref<Record<number,number>>({})
const checked=ref<number[]>([])
const count=ref(2)
const error=ref('')
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})

watch(()=>props.open,(open)=>{
    if(open){
        owner.value={}
        checked.value=[]
        count.value=2
        error.value=''
    }
})

const columns=computed(()=>{
    const list:Column[]=[]
    for(let index=0;index<count.value;index++){
        let title=props.place
        if(index>0){
            title=props.place+' - '+index
        }
        const lines=props.lines.filter((line)=>columnOf(line)===index)
        const total=lines.reduce((acc,line)=>acc+lineTotal(line),0)
        list.push({key:index,title,lines,total:Math.round(total*100)/100})
    }
    return list
})

const changed=computed(()=>columns.value.some((column)=>column.key>0&&column.lines.length>0))

function columnOf(line:OrderLine){
    const value=owner.value[line.id]
    if(value===undefined){
        return 0
    }
    return value
}

function money(value:number){
    return moneyFormatter.format(value).replace(',','.')
}

function toggle(id:number){
    if(checked.value.includes(id)){
        checked.value=checked.value.filter((item)=>item!==id)
        return
    }
    checked.value=[...checked.value,id]
}

function moveHere(key:number){
    if(checked.value.length===0){
        error.value='Отметьте блюда'
        return
    }
    error.value=''
    const next={...owner.value}
    for(const id of checked.value){
        next[id]=key
    }
    owner.value=next
    checked.value=[]
}

function addColumn(){
    count.value++
}

function groups(){
    const list:SplitItem[][]=[]
    for(const column of columns.value){
        if(column.key>0&&column.lines.length>0){
            list.push(column.lines.map((line)=>({lineId:line.id,qty:line.qty})))
        }
    }
    return list
}

function save(print:boolean){
    const first=columns.value[0]
    if(first&&first.lines.length===0){
        error.value='В первом счёте должно остаться хотя бы одно блюдо'
        return
    }
    if(!changed.value){
        if(print){
            printAll()
            emit('close')
            return
        }
        error.value='Перенесите блюда в другой счёт'
        return
    }
    if(print){
        printAll()
    }
    emit('save',groups(),print)
}

async function printAll(){
    let by=0
    let byName=''
    if(auth.employee){
        by=auth.employee.id
        byName=auth.employee.name
    }
    for(const column of columns.value){
        if(column.lines.length===0){
            continue
        }
        const bill:OrderDocument={id:0,orderId:0,orderNumber:0,kind:'precheck',title:'Счёт '+column.title,at:new Date().toISOString(),by,byName,amount:column.total,packageNo:null,seat:null,lines:column.lines,place:column.title}
        await printer.print(bill)
    }
}
</script>

<template>
    <div v-if="open" class="sb" role="dialog" aria-label="Разделение чека">
        <header class="sb-top">
            <button type="button" class="sb-back" aria-label="Назад" @click="emit('close')">←</button>
            <h2 class="sb-title">Разделение чека</h2>
            <button type="button" class="sb-act" :disabled="busy" @click="save(true)">Печатать все счета</button>
            <button type="button" class="sb-act" :disabled="busy" @click="save(false)">Сохранить</button>
        </header>
        <p v-if="error" role="alert" class="sb-error">{{error}}</p>
        <div class="sb-cols">
            <section v-for="column in columns" :key="column.key" class="sb-col" :aria-label="column.title">
                <div class="sb-head">
                    <span class="sb-name">{{column.title}}</span>
                    <button type="button" class="sb-plus" aria-label="Добавить счёт" @click="addColumn">+</button>
                </div>
                <div class="sb-lines">
                    <label v-for="line in column.lines" :key="line.id" class="sb-line">
                        <input type="checkbox" class="sb-check" :checked="checked.includes(line.id)" @change="toggle(line.id)">
                        <span class="sb-dish">{{line.name}}<template v-if="line.qty!==1"> x {{line.qty}}</template></span>
                        <span class="sb-sum">{{money(lineTotal(line))}}</span>
                    </label>
                    <p class="sb-line sb-line--total"><span></span><span class="sb-dish">Итого</span><span class="sb-sum">{{money(column.total)}}</span></p>
                </div>
                <button type="button" class="sb-move" @click="moveHere(column.key)">Переместить сюда</button>
            </section>
        </div>
    </div>
</template>
