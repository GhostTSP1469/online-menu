<script setup lang="ts">
import type {RefKind,Role,Right,StaffMember,RoleRef,Table} from '~/types'
import type {RefInputs} from '~/types/api'
import {ApiError} from '~/types/api'
import {rightNames,allRights} from '~/stores/directory'
import {canAssignRole,canEditMember} from '~/utils/roles'

type Section=RefKind|'employees'|'roles'
type FieldType='text'|'number'|'bool'|'select'|'color'|'multi'
type Option={value:string|number|null,label:string}
type Field={key:string,label:string,type:FieldType,options?:()=>Option[]}
type Row={id:number,[key:string]:unknown}

const auth=useAuthStore()
const route=useRoute()
const directory=useDirectoryStore()
const menu=useMenuStore()
const hall=useHallStore()
const refStore=useRefStore()
const delivery=useDeliveryStore()
const print=usePrintStore()

const sections:{key:Section,name:string}[]=[
    {key:'employees',name:'Сотрудники'},
    {key:'roles',name:'Роли и права'},
    {key:'categories',name:'Категории'},
    {key:'dishes',name:'Блюда'},
    {key:'halls',name:'Залы'},
    {key:'tables',name:'Столы'},
    {key:'deleteReasons',name:'Причины удаления'},
    {key:'payTypes',name:'Типы оплат'},
    {key:'discounts',name:'Скидки'},
    {key:'markups',name:'Наценки'},
    {key:'deliveryZones',name:'Зоны доставки'},
    {key:'printers',name:'Принтеры'},
    {key:'taxes',name:'Налоги'}
]

const section=ref<Section>('employees')
const error=ref('')
const formError=ref('')
const notice=ref('')
const open=ref(false)
const editId=ref<number|null>(null)
const draft=ref<Record<string,unknown>>({})
const employee=ref({name:'',role:'waiter' as Role,pin:'',active:true,stationId:null as number|null})
const editRole=ref<RoleRef|null>(null)
const roleRights=ref<Right[]>([])
const confirmDelete=ref(false)
const variants=ref<{id?:number,name:string,price:number}[]>([])
const myRole=computed<Role>(()=>{
    if(auth.employee){
        return auth.employee.role
    }
    return 'waiter'
})
const myId=computed(()=>{
    if(auth.employee){
        return auth.employee.id
    }
    return 0
})
const roleChoices=computed(()=>directory.roles.filter(item=>canAssignRole(myRole.value,item.id)||item.id===employee.value.role))
const roleLocked=computed(()=>!canAssignRole(myRole.value,employee.value.role))

function editable(member:StaffMember){
    return canEditMember(myRole.value,myId.value,member)
}

function categoryOptions(){
    return menu.categories.map(item=>({value:item.id,label:item.name}))
}

function stationOptions(){
    return directory.stations.map(item=>({value:item.id,label:item.name}))
}

function hallOptions(){
    return hall.halls.map(item=>({value:item.id,label:item.name}))
}

function parentOptions(){
    const list:Option[]=[{value:null,label:'Нет'}]
    for(const item of menu.categories){
        if(item.id!==editId.value){
            list.push({value:item.id,label:item.name})
        }
    }
    return list
}

const amountKinds=()=>[{value:'percent',label:'Процент'},{value:'fixed',label:'Сумма'}]

const fields:Partial<Record<RefKind,Field[]>>={
    categories:[
        {key:'name',label:'Название',type:'text'},
        {key:'parentId',label:'Родитель',type:'select',options:parentOptions},
        {key:'color',label:'Цвет',type:'color'},
        {key:'order',label:'Порядок',type:'number'}
    ],
    dishes:[
        {key:'name',label:'Название',type:'text'},
        {key:'price',label:'Цена',type:'number'},
        {key:'categoryId',label:'Категория',type:'select',options:categoryOptions},
        {key:'stationId',label:'Цех',type:'select',options:stationOptions},
        {key:'cookMinutes',label:'Готовка, мин',type:'number'},
        {key:'byWeight',label:'Весовое',type:'bool'},
        {key:'active',label:'В продаже',type:'bool'}
    ],
    halls:[
        {key:'name',label:'Название',type:'text'}
    ],
    tables:[
        {key:'hallId',label:'Зал',type:'select',options:hallOptions},
        {key:'name',label:'Номер',type:'text'},
        {key:'seats',label:'Мест',type:'number'},
        {key:'x',label:'X, %',type:'number'},
        {key:'y',label:'Y, %',type:'number'},
        {key:'w',label:'Ширина, %',type:'number'},
        {key:'h',label:'Высота, %',type:'number'}
    ],
    deleteReasons:[
        {key:'name',label:'Название',type:'text'},
        {key:'forPrinted',label:'Напечатанные',type:'bool'},
        {key:'forUnprinted',label:'Ненапечатанные',type:'bool'},
        {key:'forPrecheck',label:'После пречека',type:'bool'}
    ],
    payTypes:[
        {key:'name',label:'Название',type:'text'},
        {key:'kind',label:'Вид',type:'select',options:()=>[{value:'cash',label:'Наличные'},{value:'card',label:'Карта'},{value:'online',label:'Онлайн'}]}
    ],
    discounts:[
        {key:'name',label:'Название',type:'text'},
        {key:'kind',label:'Вид',type:'select',options:amountKinds},
        {key:'value',label:'Значение',type:'number'}
    ],
    markups:[
        {key:'name',label:'Название',type:'text'},
        {key:'kind',label:'Вид',type:'select',options:amountKinds},
        {key:'value',label:'Значение',type:'number'}
    ],
    deliveryZones:[
        {key:'name',label:'Название',type:'text'},
        {key:'fee',label:'Стоимость',type:'number'},
        {key:'minOrder',label:'Мин. заказ',type:'number'}
    ],
    printers:[
        {key:'name',label:'Название',type:'text'},
        {key:'address',label:'ID принтера',type:'text'},
        {key:'kind',label:'Вид',type:'select',options:()=>[{value:'receipt',label:'Чеки'},{value:'kitchen',label:'Кухня'}]},
        {key:'main',label:'Главная касса',type:'bool'},
        {key:'active',label:'Включён',type:'bool'}
    ],
    taxes:[
        {key:'name',label:'Название',type:'text'},
        {key:'rate',label:'Ставка, %',type:'number'},
        {key:'included',label:'Входит в цену',type:'bool'},
        {key:'active',label:'Включён',type:'bool'}
    ]
}

const isRef=computed(()=>section.value!=='employees'&&section.value!=='roles')
const kind=computed(()=>section.value as RefKind)
const currentFields=computed(()=>{
    if(!isRef.value){
        return []
    }
    const list=fields[kind.value]
    if(!list){
        return []
    }
    return list
})
const sectionName=computed(()=>{
    const found=sections.find(item=>item.key===section.value)
    if(found){
        return found.name
    }
    return ''
})

const allTables=computed(()=>{
    const list:Table[]=[]
    for(const item of hall.halls){
        for(const table of item.tables){
            list.push(table)
        }
    }
    return list
})

const rows=computed<Row[]>(()=>{
    const name=section.value
    if(name==='categories'){
        return menu.categories as unknown as Row[]
    }
    if(name==='dishes'){
        return menu.dishes as unknown as Row[]
    }
    if(name==='halls'){
        return hall.halls as unknown as Row[]
    }
    if(name==='tables'){
        return allTables.value as unknown as Row[]
    }
    if(name==='deleteReasons'){
        return refStore.deleteReasons as unknown as Row[]
    }
    if(name==='payTypes'){
        return refStore.payTypes as unknown as Row[]
    }
    if(name==='discounts'){
        return refStore.discounts as unknown as Row[]
    }
    if(name==='markups'){
        return refStore.markups as unknown as Row[]
    }
    if(name==='deliveryZones'){
        return delivery.zones as unknown as Row[]
    }
    if(name==='taxes'){
        return refStore.taxes as unknown as Row[]
    }
    if(name==='printers'){
        return print.printers as unknown as Row[]
    }
    return []
})

const planTables=computed(()=>{
    const hallId=draft.value.hallId
    return allTables.value.filter(item=>item.hallId===hallId&&item.id!==editId.value)
})

const planClash=computed(()=>{
    const x=Number(draft.value.x)
    const y=Number(draft.value.y)
    const w=Number(draft.value.w)
    const h=Number(draft.value.h)
    const hit=planTables.value.find(item=>x<item.x+item.w&&item.x<x+w&&y<item.y+item.h&&item.y<y+h)
    if(hit){
        return hit.name
    }
    return ''
})

const planCurrent=computed(()=>({left:Number(draft.value.x)+'%',top:Number(draft.value.y)+'%',width:Number(draft.value.w)+'%',height:Number(draft.value.h)+'%'}))

const plan=ref<HTMLElement|null>(null)
const drag={mode:'',pointerX:0,pointerY:0,x:0,y:0,w:0,h:0}

function clamp(value:number,min:number,max:number){
    return Math.min(Math.max(value,min),max)
}

function startDrag(event:PointerEvent,mode:'move'|'size'){
    if(!plan.value){
        return
    }
    event.preventDefault()
    const target=event.currentTarget as HTMLElement
    target.setPointerCapture(event.pointerId)
    drag.mode=mode
    drag.pointerX=event.clientX
    drag.pointerY=event.clientY
    drag.x=Number(draft.value.x)
    drag.y=Number(draft.value.y)
    drag.w=Number(draft.value.w)
    drag.h=Number(draft.value.h)
}

function moveDrag(event:PointerEvent){
    if(!drag.mode||!plan.value){
        return
    }
    const rect=plan.value.getBoundingClientRect()
    const dx=(event.clientX-drag.pointerX)/rect.width*100
    const dy=(event.clientY-drag.pointerY)/rect.height*100
    if(drag.mode==='move'){
        draft.value.x=clamp(Math.round(drag.x+dx),0,100-drag.w)
        draft.value.y=clamp(Math.round(drag.y+dy),0,100-drag.h)
        return
    }
    draft.value.w=clamp(Math.round(drag.w+dx),4,100-drag.x)
    draft.value.h=clamp(Math.round(drag.h+dy),4,100-drag.y)
}

function endDrag(){
    drag.mode=''
}

function nudge(event:KeyboardEvent){
    const steps:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
    const step=steps[event.key]
    if(!step){
        return
    }
    event.preventDefault()
    const w=Number(draft.value.w)
    const h=Number(draft.value.h)
    if(event.shiftKey){
        draft.value.w=clamp(w+step[0]!,4,100-Number(draft.value.x))
        draft.value.h=clamp(h+step[1]!,4,100-Number(draft.value.y))
        return
    }
    draft.value.x=clamp(Number(draft.value.x)+step[0]!,0,100-w)
    draft.value.y=clamp(Number(draft.value.y)+step[1]!,0,100-h)
}

function placeOf(table:Table){
    return {left:table.x+'%',top:table.y+'%',width:table.w+'%',height:table.h+'%'}
}

function cellText(field:Field,row:Row){
    const value=row[field.key]
    if(field.type==='bool'){
        if(value){
            return 'да'
        }
        return '—'
    }
    if(field.type==='select'&&field.options){
        const found=field.options().find(item=>item.value===value)
        if(found){
            return found.label
        }
        return '—'
    }
    if(field.type==='multi'&&field.options){
        const ids=value as number[]
        const names=field.options().filter(item=>ids.includes(item.value as number)).map(item=>item.label)
        if(names.length){
            return names.join(', ')
        }
        return '—'
    }
    if(value===null||value===undefined){
        return '—'
    }
    return String(value)
}

function emptyValue(field:Field){
    if(field.type==='number'){
        return 0
    }
    if(field.type==='bool'){
        return field.key==='active'||field.key==='forUnprinted'
    }
    if(field.type==='color'){
        return '#2f6fc0'
    }
    if(field.type==='multi'){
        return []
    }
    if(field.type==='select'&&field.options){
        const first=field.options()[0]
        if(first){
            return first.value
        }
        return null
    }
    return ''
}

function errorText(caught:unknown){
    if(caught instanceof ApiError&&caught.status===0){
        return 'Нет связи'
    }
    if(caught instanceof Error){
        return caught.message
    }
    return 'Не удалось выполнить действие'
}

function openRef(row:Row|null){
    formError.value=''
    confirmDelete.value=false
    const next:Record<string,unknown>={}
    for(const field of currentFields.value){
        if(row){
            const value=row[field.key]
            if(Array.isArray(value)){
                next[field.key]=value.slice()
            }else{
                next[field.key]=value
            }
        }else{
            next[field.key]=emptyValue(field)
        }
    }
    if(!row&&section.value==='tables'){
        next.w=10
        next.h=12
        next.seats=4
    }
    if(!row&&section.value==='dishes'){
        next.cookMinutes=10
        next.stationId=1
    }
    variants.value=[]
    if(row&&section.value==='dishes'&&Array.isArray(row.variants)){
        variants.value=(row.variants as {id:number,name:string,price:number}[]).map(item=>({id:item.id,name:item.name,price:item.price}))
    }
    if(row){
        editId.value=row.id
    }else{
        editId.value=null
    }
    draft.value=next
    open.value=true
}

function openEmployee(member:StaffMember|null){
    formError.value=''
    if(member){
        editId.value=member.id
        employee.value={name:member.name,role:member.role,pin:'',active:member.active,stationId:member.stationId}
    }else{
        editId.value=null
        employee.value={name:'',role:'waiter',pin:'',active:true,stationId:null}
    }
    open.value=true
}

function openRole(role:RoleRef){
    formError.value=''
    editRole.value=role
    roleRights.value=role.rights.slice()
    open.value=true
}

function openNew(){
    if(section.value==='employees'){
        openEmployee(null)
        return
    }
    openRef(null)
}

function close(){
    open.value=false
    editRole.value=null
}

function buildData(){
    const data:Record<string,unknown>={}
    for(const field of currentFields.value){
        const value=draft.value[field.key]
        if(field.type==='number'){
            data[field.key]=Number(value)
        }else if(field.type==='text'){
            data[field.key]=String(value).trim()
        }else{
            data[field.key]=value
        }
    }
    if(section.value==='dishes'){
        data.variants=variants.value.map(item=>({id:item.id,name:item.name.trim(),price:Number(item.price)}))
    }
    return data as Partial<RefInputs[RefKind]>
}

function addVariant(){
    variants.value=[...variants.value,{name:'',price:0}]
}

function removeVariant(index:number){
    variants.value=variants.value.filter((item,position)=>position!==index)
}

async function saveRef(){
    formError.value=''
    try{
        await directory.saveRef(kind.value,editId.value,buildData() as never)
        open.value=false
        notice.value='Сохранено'
    }catch(caught){
        formError.value=errorText(caught)
    }
}

async function removeRef(){
    const id=editId.value
    if(id===null){
        return
    }
    if(!confirmDelete.value){
        confirmDelete.value=true
        return
    }
    formError.value=''
    try{
        await directory.removeRef(kind.value,id)
        open.value=false
        notice.value='Удалено'
    }catch(caught){
        formError.value=errorText(caught)
        confirmDelete.value=false
    }
}

async function saveEmployee(){
    formError.value=''
    const value=employee.value
    const data:{name:string,role:Role,active:boolean,stationId:number|null,pin?:string}={name:value.name.trim(),role:value.role,active:value.active,stationId:null}
    if(value.role==='cook'){
        data.stationId=value.stationId
    }
    if(value.pin!==''){
        data.pin=value.pin
    }
    try{
        await directory.saveEmployee(editId.value,data)
        open.value=false
        notice.value='Сотрудник сохранён'
    }catch(caught){
        formError.value=errorText(caught)
    }
}

async function toggleActive(member:StaffMember){
    error.value=''
    try{
        await directory.setEmployeeActive(member.id,!member.active)
    }catch(caught){
        error.value=errorText(caught)
    }
}

async function saveRole(){
    const role=editRole.value
    if(!role){
        return
    }
    formError.value=''
    try{
        await directory.saveRole(role.id,roleRights.value)
        close()
        notice.value='Права роли сохранены'
    }catch(caught){
        formError.value=errorText(caught)
    }
}

function toggleRight(right:Right){
    if(roleRights.value.includes(right)){
        roleRights.value=roleRights.value.filter(item=>item!==right)
    }else{
        roleRights.value=[...roleRights.value,right]
    }
}

function toggleMulti(key:string,id:number){
    const list=draft.value[key] as number[]
    if(list.includes(id)){
        draft.value[key]=list.filter(item=>item!==id)
    }else{
        draft.value[key]=[...list,id]
    }
}

function choose(next:Section){
    section.value=next
    notice.value=''
    error.value=''
}

const dialogTitle=computed(()=>{
    if(editRole.value){
        return 'Права: '+editRole.value.name
    }
    if(editId.value===null){
        return sectionName.value+': новая запись'
    }
    return sectionName.value+': изменение'
})

onMounted(async()=>{
    if(!auth.can('refs.edit')){
        await navigateTo('/')
        return
    }
    const wanted=sections.find((item)=>item.key===route.query.section)
    if(wanted){
        section.value=wanted.key
    }
    try{
        await directory.load()
        await print.loadPrinters()
        await refStore.load()
    }catch(caught){
        error.value=errorText(caught)
    }
})
</script>

<template>
    <section class="win flex-1 flex flex-col p-2 min-h-0">
        <div class="win-frame flex-1">
            <div class="win-caption">
                <img src="/favicon.svg" alt="">
                <h1 class="win-caption__text">Справочники, {{sectionName}}</h1>
                <span v-if="directory.saving" role="status">Сохранение…</span>
                <span class="win-cap-btn" aria-hidden="true">_</span>
                <span class="win-cap-btn" aria-hidden="true">□</span>
                <button type="button" class="win-cap-btn win-cap-btn--close" aria-label="В меню" title="В меню" @click="navigateTo('/')">✕</button>
            </div>
            <div class="win-toolbar">
                <AppButton v-if="section!=='roles'" class="rc-btn--go" @click="openNew">+ Добавить</AppButton>
                <span class="ml-auto"></span>
                <AppButton @click="navigateTo('/manager')">Менеджер</AppButton>
            </div>
            <p v-if="error" role="alert" class="win-hint win-hint--err font-bold">{{error}}</p>
            <p v-if="notice" role="status" class="win-hint font-bold">{{notice}}</p>
            <div class="flex-1 grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-1 p-1 min-h-0">
                <nav class="win-tree" aria-label="Справочники">
                    <span class="win-tree__root">Ресторан «Набережная»</span>
                    <button v-for="item in sections" :key="item.key" type="button" class="win-tree__item" :aria-pressed="section===item.key" @click="choose(item.key)">{{item.name}}</button>
                </nav>
                <section class="rc-panel flex flex-col min-h-0" :aria-label="sectionName">
                    <h2 class="win-group">{{sectionName}}</h2>
                    <div class="overflow-auto min-h-0 flex-1">
                        <table v-if="section==='employees'" class="rc-grid-table">
                            <thead><tr><th>Имя</th><th>Роль</th><th>Цех</th><th>PIN</th><th>Активен</th><th><span class="sr-only">Изменить</span></th></tr></thead>
                            <tbody>
                                <tr v-for="member in directory.staff" :key="member.id" :class="member.active?'':'opacity-55'">
                                    <td class="font-semibold">{{member.name}}</td>
                                    <td>{{directory.roleName(member.role)}}</td>
                                    <td>{{member.role==='cook'?(directory.stationName(member.stationId)||'Все цеха'):'—'}}</td>
                                    <td>{{member.pinSet?'задан':'не задан'}}</td>
                                    <td><button type="button" class="rc-btn min-h-10 px-3" :class="member.active?'rc-btn--go':''" :aria-pressed="member.active" :aria-label="'Активен: '+member.name" :disabled="!editable(member)||member.id===myId" @click="toggleActive(member)">{{member.active?'Да':'Нет'}}</button></td>
                                    <td class="text-right"><AppButton :aria-label="'Изменить '+member.name" :disabled="!editable(member)" @click="openEmployee(member)">Изменить</AppButton></td>
                                </tr>
                            </tbody>
                        </table>
                        <table v-else-if="section==='roles'" class="rc-grid-table">
                            <thead><tr><th>Роль</th><th>Права</th><th><span class="sr-only">Изменить</span></th></tr></thead>
                            <tbody>
                                <tr v-for="role in directory.roles" :key="role.id">
                                    <td class="font-semibold whitespace-nowrap">{{role.name}}</td>
                                    <td class="text-sm">{{role.rights.map(item=>rightNames[item]).join(', ')}}</td>
                                    <td class="text-right"><AppButton :aria-label="'Права '+role.name" :disabled="!canAssignRole(myRole,role.id)" @click="openRole(role)">Права</AppButton></td>
                                </tr>
                            </tbody>
                        </table>
                        <table v-else class="rc-grid-table">
                            <thead><tr><th v-for="field in currentFields" :key="field.key">{{field.label}}</th><th><span class="sr-only">Изменить</span></th></tr></thead>
                            <tbody>
                                <tr v-if="rows.length===0"><td :colspan="currentFields.length+1" class="text-text-muted">Записей нет</td></tr>
                                <tr v-for="row in rows" :key="row.id">
                                    <td v-for="field in currentFields" :key="field.key" :class="field.type==='number'?'text-right tabular-nums':''">
                                        <span v-if="field.type==='color'" class="rc-swatch" :style="{background:String(row[field.key])}"></span>
                                        <template v-else>{{cellText(field,row)}}</template>
                                    </td>
                                    <td class="text-right"><AppButton :aria-label="'Изменить '+String(row.name)" @click="openRef(row)">Изменить</AppButton></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
            <p class="win-hint">{{sectionName}}:: справочник ресторана</p>
        </div>
        <BaseDialog :open="open" :title="dialogTitle" @close="close">
            <form v-if="editRole" class="flex flex-col gap-2" @submit.prevent="saveRole">
                <fieldset class="grid grid-cols-2 gap-1">
                    <legend class="sr-only">Права</legend>
                    <label v-for="right in allRights" :key="right" class="flex items-center gap-2 min-h-9">
                        <input type="checkbox" class="w-5 h-5" :checked="roleRights.includes(right)" @change="toggleRight(right)">
                        <span class="text-sm">{{rightNames[right]}}</span>
                    </label>
                </fieldset>
                <p v-if="formError" role="alert" class="win-bad font-semibold">{{formError}}</p>
                <div class="flex justify-end gap-2">
                    <AppButton @click="close">Отмена</AppButton>
                    <AppButton type="submit" class="rc-btn--go" :disabled="directory.saving">Сохранить</AppButton>
                </div>
            </form>
            <form v-else-if="section==='employees'" class="grid grid-cols-2 gap-2 w-lg max-w-full" @submit.prevent="saveEmployee">
                <label class="flex flex-col gap-1 col-span-2">
                    <span class="rc-eyebrow">Имя</span>
                    <input v-model="employee.name" type="text" class="rc-input" aria-label="Имя сотрудника" required>
                </label>
                <label class="flex flex-col gap-1">
                    <span class="rc-eyebrow">Роль</span>
                    <select v-model="employee.role" class="rc-input" aria-label="Роль" :disabled="roleLocked&&editId!==null">
                        <option v-for="role in roleChoices" :key="role.id" :value="role.id">{{role.name}}</option>
                    </select>
                </label>
                <label class="flex flex-col gap-1">
                    <span class="rc-eyebrow">PIN, {{editId===null?'не задан':(directory.staff.find(item=>item.id===editId)||{pinSet:false}).pinSet?'задан':'не задан'}}</span>
                    <input v-model="employee.pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" pattern="[0-9]*" class="rc-input" aria-label="PIN" :placeholder="editId===null?'4–8 цифр':'не менять'">
                </label>
                <label v-if="employee.role==='cook'" class="flex flex-col gap-1">
                    <span class="rc-eyebrow">Цех</span>
                    <select v-model="employee.stationId" class="rc-input" aria-label="Цех">
                        <option :value="null">Все цеха</option>
                        <option v-for="item in directory.stations" :key="item.id" :value="item.id">{{item.name}}</option>
                    </select>
                </label>
                <label class="flex items-center gap-2 min-h-12">
                    <input v-model="employee.active" type="checkbox" class="w-5 h-5">
                    <span>Активен</span>
                </label>
                <p v-if="formError" role="alert" class="col-span-2 win-bad font-semibold">{{formError}}</p>
                <div class="col-span-2 flex justify-end gap-2">
                    <AppButton @click="close">Отмена</AppButton>
                    <AppButton type="submit" class="rc-btn--go" :disabled="directory.saving">Сохранить</AppButton>
                </div>
            </form>
            <form v-else class="flex flex-col gap-2 w-lg max-w-full" @submit.prevent="saveRef">
                <div class="grid gap-2" :class="section==='tables'?'grid-cols-4':'grid-cols-2'">
                    <template v-for="field in currentFields" :key="field.key">
                        <label v-if="field.type==='bool'" class="flex items-center gap-2 min-h-12">
                            <input v-model="draft[field.key]" type="checkbox" class="w-5 h-5">
                            <span>{{field.label}}</span>
                        </label>
                        <fieldset v-else-if="field.type==='multi'" class="col-span-2 flex flex-wrap gap-2">
                            <legend class="rc-eyebrow pb-1">{{field.label}}</legend>
                            <label v-for="option in (field.options?field.options():[])" :key="String(option.value)" class="flex items-center gap-2 min-h-9 pr-2">
                                <input type="checkbox" class="w-5 h-5" :checked="(draft[field.key] as number[]).includes(option.value as number)" @change="toggleMulti(field.key,option.value as number)">
                                <span>{{option.label}}</span>
                            </label>
                        </fieldset>
                        <label v-else class="flex flex-col gap-1">
                            <span class="rc-eyebrow">{{field.label}}</span>
                            <select v-if="field.type==='select'" v-model="draft[field.key]" class="rc-input" :aria-label="field.label">
                                <option v-for="option in (field.options?field.options():[])" :key="String(option.value)" :value="option.value">{{option.label}}</option>
                            </select>
                            <input v-else-if="field.type==='number'" v-model="draft[field.key]" type="number" step="any" min="0" inputmode="decimal" class="rc-input" :aria-label="field.label">
                            <input v-else-if="field.type==='color'" v-model="draft[field.key]" type="color" class="rc-input p-1" :aria-label="field.label">
                            <input v-else v-model="draft[field.key]" type="text" class="rc-input" :aria-label="field.label" required>
                        </label>
                    </template>
                </div>
                <fieldset v-if="section==='dishes'" class="flex flex-col gap-1">
                    <legend class="rc-eyebrow pb-1">Варианты (размер, вес, объём)</legend>
                    <div v-for="(item,index) in variants" :key="index" class="flex gap-2">
                        <input v-model="item.name" type="text" class="rc-input flex-1" placeholder="0.5 л" :aria-label="'Вариант '+(index+1)" required>
                        <input v-model.number="item.price" type="number" min="0" step="any" class="rc-input w-28" :aria-label="'Цена варианта '+(index+1)">
                        <AppButton variant="danger" :aria-label="'Убрать вариант '+(index+1)" @click="removeVariant(index)">✕</AppButton>
                    </div>
                    <AppButton @click="addVariant">+ Вариант</AppButton>
                </fieldset>
                <div v-if="section==='tables'" class="flex flex-col gap-1">
                    <span class="rc-eyebrow">План зала</span>
                    <div ref="plan" class="rc-floor rc-plan">
                        <span v-for="item in planTables" :key="item.id" class="rc-plan__item" :style="placeOf(item)">{{item.name}}</span>
                        <span class="rc-plan__item rc-plan__item--current rc-plan__item--drag" :class="planClash?'rc-plan__item--clash':''" :style="planCurrent" tabindex="0" role="group" :aria-label="'Стол '+(draft.name||'')" @pointerdown="startDrag($event,'move')" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag" @keydown="nudge">
                            {{draft.name||'?'}}
                            <span class="rc-plan__grip" aria-hidden="true" @pointerdown.stop="startDrag($event,'size')" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag"></span>
                        </span>
                    </div>
                    <p v-if="planClash" role="status" class="win-bad text-sm">Пересекается со столом {{planClash}}</p>
                </div>
                <p v-if="formError" role="alert" class="win-bad font-semibold">{{formError}}</p>
                <div class="flex justify-end gap-2">
                    <AppButton v-if="editId!==null" variant="danger" class="mr-auto" :disabled="directory.saving" @click="removeRef">{{confirmDelete?'Точно удалить?':'Удалить'}}</AppButton>
                    <AppButton @click="close">Отмена</AppButton>
                    <AppButton type="submit" class="rc-btn--go" :disabled="directory.saving">Сохранить</AppButton>
                </div>
            </form>
        </BaseDialog>
    </section>
</template>
