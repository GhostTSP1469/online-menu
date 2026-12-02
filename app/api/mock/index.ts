import type {Api,LineModifierInput,AddLineInput,StockDocInput,ProductInput,DeliveryUpdate,OrderUpdate,CategoryInput,DishInput,ModifierGroupInput,TableInput,DiscountInput,DeleteReasonInput,PayTypeInput,DeliveryZoneInput,PrinterInput,TaxInput} from '~/types/api'
import {ApiError} from '~/types/api'
import {canAssignRole,canEditMember} from '~/utils/roles'
import type {Order,OrderLine,KitchenTicket,Dish,Category,LineModifier,Right,Shift,ShiftReport,Expense,PayTypeTotal,WaiterTotal,DeletionRecord,PeriodQuery,DishTotal,HourTotal,CategoryTotal,DayTotal,Employee,Payment,Product,Supplier,Recipe,StockDoc,StockDocLine,StockBalance,MovementLine,LowStockItem,RecipeItem,DeliveryStatus,DeliveryStep,DeliveryPayKind,DeliveryType,Delivery,Customer,CashShift,OrderDocument,OrderDocumentKind,ShiftReportKind,CustomerAddress,AppliedDiscount,AppliedMarkup,DiscountKind,Hall,Table,Printer,PrintResult,Tax,Dining,OrderRefund,RefundLine,Modifier,ModifierGroup,DeleteReason,PayType,Discount,Markup,DeliveryZone,RoleRef,Role,StaffMember,StopItem,RefKind,KitchenState} from '~/types'
import {notify} from '../sync'
import {delay,copy} from './utils'
import {employees,halls,deleteReasons,payTypes,modifierGroups,dishModifierGroups,discounts,expenseCategories,markups,cashStation,weightDishIds,roles,kitchenStations,coldCategoryNames,allRightsList,printers,taxes} from './seed'
import type {MockEmployee} from './seed'
import {warehouses,deliveryZones,deliveryCancelReasons,seedSuppliers,seedProducts,seedStartStock,supplierOfCategory,seedRecipes} from './stock'
import menu from './menu.json'

type Db={
    orders:Order[],
    nextOrderId:number,
    nextNumber:number,
    nextLineId:number,
    sentAt:Record<string,string>,
    shifts:Shift[],
    nextShiftId:number,
    nextMoveId:number,
    zReports:ShiftReport[],
    expenses:Expense[],
    nextExpenseId:number,
    products:Product[],
    nextProductId:number,
    suppliers:Supplier[],
    nextSupplierId:number,
    recipes:Recipe[],
    stockDocs:StockDoc[],
    nextDocId:number,
    nextDocNumber:number,
    deliveries:DeliveryRecord[],
    nextDeliveryId:number,
    nextDeliveryNumber:number,
    customers:CustomerRecord[],
    nextCustomerId:number,
    cashShifts:CashShift[],
    nextCashShiftId:number,
    generalReports:ShiftReport[],
    documents:OrderDocument[],
    nextDocumentId:number,
    bumps:BumpRecord[]
}

type BumpRecord={orderId:number,packageNo:number,stationId:number|null,states:Record<number,KitchenState>,at:string,by:number}

type DeliveryRecord={id:number,number:number,type:DeliveryType,orderId:number,customerId:number,customerName:string,phone:string,address:string,comment:string,zoneId:number,desiredAt:string|null,payKind:DeliveryPayKind,changeFrom:number|null,status:DeliveryStatus,courierId:number|null,createdAt:string,deliveredAt:string|null,cashCollected:number,cancelReasonId:number|null,cancelReason:string,history:DeliveryStep[]}
type CustomerRecord={id:number,name:string,phone:string,address:string,addresses:CustomerAddress[]}

const storageKey='rc-mock-db'
const weightVariantIds=[37,75]
const categories=menu.categories as Category[]
const dishes:Dish[]=(menu.dishes as unknown as Omit<Dish,'modifierGroupIds'>[]).map(item=>{
    let groupIds=dishModifierGroups[item.id]
    if(!groupIds){
        groupIds=[]
    }
    return {...item,modifierGroupIds:groupIds.slice(),byWeight:weightDishIds.includes(item.id)}
})
applySizeVariants(dishes)

function applySizeVariants(list:Dish[]){
    const pattern=/^(.*?)\s+(\d+(?:[.,]\d+)?\s*(?:л|мл))$/
    const groups:Record<string,Dish[]>={}
    for(const dish of list){
        const match=pattern.exec(dish.name)
        if(match){
            const key=dish.categoryId+'|'+match[1]
            if(!groups[key]){
                groups[key]=[]
            }
            groups[key]!.push(dish)
        }
    }
    for(const key of Object.keys(groups)){
        const group=groups[key]!
        if(group.length<2){
            continue
        }
        group.sort((a,b)=>a.price-b.price)
        const base=group[0]!
        const match=pattern.exec(base.name)
        if(!match){
            continue
        }
        base.variants=group.map((dish,index)=>{
            const found=pattern.exec(dish.name)
            let size=dish.name
            if(found){
                size=found[2]!
            }
            return {id:index+1,name:size,price:dish.price}
        })
        base.name=match[1]!
        for(const dish of group.slice(1)){
            list.splice(list.indexOf(dish),1)
        }
    }
    for(const dish of list){
        if(weightVariantIds.includes(dish.id)&&!(dish.variants&&dish.variants.length)){
            dish.variants=[{id:1,name:'0.5 кг',price:dish.price},{id:2,name:'1 кг',price:Math.round(dish.price*1.9)}]
        }
    }
}

function stationOfDish(dish:{station:string,categoryId:number}){
    if(dish.station==='bar'){
        return 3
    }
    const category=categories.find(item=>item.id===dish.categoryId)
    if(category&&coldCategoryNames.includes(category.name)){
        return 2
    }
    return 1
}

function defaultCookMinutes(stationId:number){
    if(stationId===3){
        return 3
    }
    if(stationId===2){
        return 10
    }
    return 15
}

categories.forEach((item,index)=>{
    item.order=index+1
})
for(const dish of dishes){
    dish.stationId=stationOfDish(dish)
    dish.cookMinutes=defaultCookMinutes(dish.stationId)
    dish.active=true
    dish.remaining=null
}

type Refs={
    employees:MockEmployee[],
    roles:RoleRef[],
    halls:Hall[],
    categories:Category[],
    dishes:Dish[],
    modifierGroups:ModifierGroup[],
    deleteReasons:DeleteReason[],
    payTypes:PayType[],
    discounts:Discount[],
    markups:Markup[],
    deliveryZones:DeliveryZone[],
    printers:Printer[],
    taxes:Tax[]
}

const refsKey='rc-mock-refs'
let refsVersion=''

function currentRefs():Refs{
    return {employees,roles,halls,categories,dishes,modifierGroups,deleteReasons,payTypes,discounts,markups,deliveryZones,printers,taxes}
}

const pristine:Refs=copy(currentRefs())

function replaceList<T>(target:T[],source:T[]){
    target.splice(0,target.length,...source)
}

function applyRefs(source:Refs){
    const data=copy(source)
    replaceList(employees,data.employees)
    replaceList(roles,data.roles)
    replaceList(halls,data.halls)
    replaceList(categories,data.categories)
    replaceList(dishes,data.dishes)
    applySizeVariants(dishes)
    for(const dish of dishes){
        dish.modifierGroupIds=[]
    }
    replaceList(modifierGroups,data.modifierGroups)
    replaceList(deleteReasons,data.deleteReasons)
    replaceList(payTypes,data.payTypes)
    replaceList(discounts,data.discounts)
    replaceList(markups,data.markups)
    replaceList(deliveryZones,data.deliveryZones)
    if(data.printers){
        replaceList(printers,data.printers)
    }
    if(data.taxes){
        replaceList(taxes,data.taxes)
    }
    for(const dish of dishes){
        const byName=pristine.dishes.find(item=>item.name===dish.name)
        const base=byName||pristine.dishes.find(item=>item.id===dish.id)
        if(base&&base.image&&!dish.image&&base.name.split(' ')[0]===dish.name.split(' ')[0]){
            dish.image=base.image
        }
    }
    const hookahs=pristine.categories.find(item=>item.name==='Кальяны')
    if(hookahs&&!categories.some(item=>item.name==='Кальяны')){
        const category=copy(hookahs)
        category.id=nextIdOf(categories)
        category.order=categories.length+1
        categories.push(category)
        for(const base of pristine.dishes.filter(item=>item.categoryId===hookahs.id)){
            const dish=copy(base)
            dish.id=nextIdOf(dishes)
            dish.categoryId=category.id
            dishes.push(dish)
        }
    }
    const ownerRole=pristine.roles.find(item=>item.id==='owner')
    if(ownerRole&&!roles.some(item=>item.id==='owner')){
        roles.unshift(copy(ownerRole))
    }
    const owner=pristine.employees.find(item=>item.role==='owner')
    if(owner&&!employees.some(item=>item.role==='owner')){
        const added=copy(owner)
        added.id=nextIdOf(employees)
        if(employees.some(item=>item.pin===added.pin)){
            added.pin=''
        }
        employees.push(added)
    }
}

function syncRefs(){
    let raw:string|null=null
    try{
        raw=localStorage.getItem(refsKey)
    }catch(error){
        return
    }
    let version=''
    let saved:{version:string,refs:Refs}|null=null
    if(raw){
        try{
            saved=JSON.parse(raw)
        }catch(error){
            saved=null
        }
    }
    if(saved){
        version=saved.version
    }
    if(version===refsVersion){
        return
    }
    if(saved){
        applyRefs(saved.refs)
    }else{
        applyRefs(pristine)
    }
    refsVersion=version
}

function saveRefs(){
    refsVersion=Date.now()+'-'+Math.random()
    try{
        localStorage.setItem(refsKey,JSON.stringify({version:refsVersion,refs:currentRefs()}))
    }catch(error){
        return
    }
}

async function wait(){
    await delay()
    syncRefs()
}

function commitRefs(kind:RefKind|'employees'|'roles'){
    saveRefs()
    notify({type:'refs',kind})
}

function commitStop(){
    saveRefs()
    notify({type:'stoplist'})
}

function nextIdOf(list:{id:number}[]){
    let max=0
    for(const item of list){
        if(item.id>max){
            max=item.id
        }
    }
    return max+1
}

function allTables(){
    const list:Table[]=[]
    for(const hall of halls){
        for(const table of hall.tables){
            list.push(table)
        }
    }
    return list
}

function allModifiers(){
    const list:Modifier[]=[]
    for(const group of modifierGroups){
        for(const modifier of group.modifiers){
            list.push(modifier)
        }
    }
    return list
}

function requireText(value:unknown,message:string){
    if(typeof value!=='string'||!value.trim()){
        throw new ApiError(400,message)
    }
    return value.trim()
}

function requireNumber(value:unknown,min:number,message:string){
    if(typeof value!=='number'||!Number.isFinite(value)||value<min){
        throw new ApiError(400,message)
    }
    return value
}

function rightsOfRole(role:Role){
    const found=roles.find(item=>item.id===role)
    if(!found){
        return []
    }
    return found.rights.slice()
}

function staffView(item:MockEmployee):StaffMember{
    return {id:item.id,name:item.name,role:item.role,rights:item.rights.slice(),active:item.active,pinSet:!!item.pin,stationId:item.stationId}
}

function checkPin(pin:unknown,selfId:number){
    if(typeof pin!=='string'||!/^\d{4,8}$/.test(pin)){
        throw new ApiError(400,'PIN от 4 до 8 цифр')
    }
    if(employees.some(item=>item.pin===pin&&item.id!==selfId)){
        throw new ApiError(409,'Такой PIN уже занят')
    }
    return pin
}

function actorRole():Role{
    const found=employees.find(item=>item.id===currentUserId())
    if(found){
        return found.role
    }
    return 'waiter'
}

function checkAssign(role:Role){
    if(!canAssignRole(actorRole(),role)){
        throw new ApiError(403,'Назначить роль «'+roleTitle(role)+'» может только тот, кто выше по должности')
    }
}

function roleTitle(role:Role){
    const found=roles.find(item=>item.id===role)
    if(found){
        return found.name
    }
    return role
}

function checkRole(role:unknown){
    if(!roles.find(item=>item.id===role)){
        throw new ApiError(400,'Неверная роль')
    }
    return role as Role
}

function checkStation(stationId:unknown){
    if(stationId===null||stationId===undefined){
        return null
    }
    if(!kitchenStations.find(item=>item.id===stationId)){
        throw new ApiError(400,'Неверный цех')
    }
    return stationId as number
}

function stopView(dish:Dish):StopItem{
    return {dishId:dish.id,name:dish.name,categoryId:dish.categoryId,stop:dish.stop,remaining:dish.remaining}
}

function portionsOf(dish:Dish,qty:number){
    if(dish.byWeight){
        return 1
    }
    return qty
}

function reservePortions(lines:OrderLine[]){
    const need:Record<number,number>={}
    for(const line of lines){
        const dish=dishes.find(item=>item.id===line.dishId)
        if(dish&&dish.remaining!==null){
            let value=need[dish.id]
            if(value===undefined){
                value=0
            }
            need[dish.id]=value+portionsOf(dish,line.qty)
        }
    }
    const ids=Object.keys(need).map(Number)
    for(const id of ids){
        const dish=dishes.find(item=>item.id===id)!
        if(dish.remaining!==null&&dish.remaining<need[id]!){
            throw new ApiError(409,'Осталось порций: '+dish.remaining+', '+dish.name)
        }
    }
    for(const id of ids){
        const dish=dishes.find(item=>item.id===id)!
        if(dish.remaining!==null){
            dish.remaining=dish.remaining-need[id]!
            if(dish.remaining<=0){
                dish.remaining=0
                dish.stop=true
            }
        }
    }
    return ids.length>0
}

function returnPortions(line:OrderLine){
    const dish=dishes.find(item=>item.id===line.dishId)
    if(!dish||dish.remaining===null){
        return false
    }
    dish.remaining=dish.remaining+portionsOf(dish,line.qty)
    dish.stop=false
    return true
}

function dishInOpenOrders(dishId:number){
    return load().orders.some(order=>order.status!=='closed'&&order.lines.some(line=>line.dishId===dishId&&!line.deleted))
}

function tableHasOrders(tableId:number){
    return load().orders.some(order=>order.status!=='closed'&&order.tableId===tableId)
}

function findIn<T extends {id:number}>(list:T[],id:number,message:string){
    const found=list.find(item=>item.id===id)
    if(!found){
        throw new ApiError(404,message)
    }
    return found
}

function buildCategory(data:Partial<CategoryInput>,base:Category|null):Category{
    let name=''
    let parentId:number|null=null
    let color='#6b6f8f'
    let order=categories.length+1
    let id=nextIdOf(categories)
    if(base){
        name=base.name
        parentId=base.parentId
        color=base.color
        order=base.order
        id=base.id
    }
    if(data.name!==undefined||!base){
        name=requireText(data.name,'Нужно название')
    }
    if(data.parentId!==undefined){
        parentId=data.parentId
    }
    if(parentId!==null){
        if(!categories.find(item=>item.id===parentId)){
            throw new ApiError(400,'Нет родительской категории')
        }
        let cursor:number|null=parentId
        while(cursor!==null){
            if(cursor===id){
                throw new ApiError(400,'Категория не может быть внутри себя')
            }
            const parent:Category|undefined=categories.find(item=>item.id===cursor)
            if(parent){
                cursor=parent.parentId
            }else{
                cursor=null
            }
        }
    }
    if(data.color!==undefined){
        color=requireText(data.color,'Нужен цвет')
    }
    if(data.order!==undefined){
        order=requireNumber(data.order,0,'Неверный порядок')
    }
    return {id,name,parentId,color,order}
}

function buildDish(data:Partial<DishInput>,base:Dish|null):Dish{
    let dish:Dish={id:nextIdOf(dishes),categoryId:0,name:'',price:0,stop:false,station:'kitchen',modifierGroupIds:[],byWeight:false,stationId:1,cookMinutes:15,active:true,remaining:null}
    if(base){
        dish=copy(base)
    }
    if(data.name!==undefined||!base){
        dish.name=requireText(data.name,'Нужно название')
    }
    if(data.price!==undefined||!base){
        dish.price=requireNumber(data.price,0,'Неверная цена')
    }
    if(data.categoryId!==undefined||!base){
        findIn(categories,Number(data.categoryId),'Категория не найдена')
        dish.categoryId=Number(data.categoryId)
    }
    if(data.byWeight!==undefined){
        dish.byWeight=!!data.byWeight
    }
    if(data.modifierGroupIds!==undefined){
        for(const id of data.modifierGroupIds){
            findIn(modifierGroups,id,'Схема модификаторов не найдена')
        }
        dish.modifierGroupIds=data.modifierGroupIds.slice()
    }
    if(data.stationId!==undefined||!base){
        const stationId=checkStation(data.stationId)
        if(stationId===null){
            throw new ApiError(400,'Нужен цех')
        }
        dish.stationId=stationId
    }
    dish.station='kitchen'
    if(dish.stationId===3){
        dish.station='bar'
    }
    if(data.cookMinutes!==undefined){
        dish.cookMinutes=requireNumber(data.cookMinutes,0,'Неверное время готовки')
    }else if(!base){
        dish.cookMinutes=defaultCookMinutes(dish.stationId)
    }
    if(data.active!==undefined){
        dish.active=!!data.active
    }
    if(data.variants!==undefined){
        const list=[]
        let next=1
        for(const item of data.variants){
            if(item.id&&item.id>=next){
                next=item.id+1
            }
        }
        for(const item of data.variants){
            const name=requireText(item.name,'Нужно название варианта')
            const price=requireNumber(item.price,0,'Цена варианта от 0')
            let id=item.id
            if(!id){
                id=next
                next++
            }
            list.push({id,name,price})
        }
        dish.variants=list
    }
    return dish
}

function buildTax(data:Partial<TaxInput>,base:Tax|null):Tax{
    let item:Tax={id:nextIdOf(taxes),name:'',rate:0,included:false,active:true}
    if(base){
        item={...base}
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.rate!==undefined||!base){
        item.rate=requireNumber(data.rate,0,'Ставка от 0')
        if(item.rate>100){
            throw new ApiError(400,'Ставка не больше 100')
        }
    }
    if(data.included!==undefined){
        item.included=!!data.included
    }
    if(data.active!==undefined){
        item.active=!!data.active
    }
    return item
}

function buildGroup(data:Partial<ModifierGroupInput>,base:ModifierGroup|null):ModifierGroup{
    let group:ModifierGroup={id:nextIdOf(modifierGroups),name:'',min:0,max:1,modifiers:[]}
    if(base){
        group=copy(base)
    }
    if(data.name!==undefined||!base){
        group.name=requireText(data.name,'Нужно название')
    }
    if(data.min!==undefined){
        group.min=requireNumber(data.min,0,'Неверный минимум')
    }
    if(data.max!==undefined){
        group.max=requireNumber(data.max,1,'Неверный максимум')
    }
    if(data.modifiers!==undefined){
        let nextId=nextIdOf(allModifiers())
        const list:Modifier[]=[]
        for(const item of data.modifiers){
            let id=nextId
            if(item.id!==undefined&&group.modifiers.find(entry=>entry.id===item.id)){
                id=item.id
            }else{
                nextId++
            }
            list.push({id,groupId:group.id,name:requireText(item.name,'Нужно название модификатора'),price:requireNumber(item.price,0,'Неверная цена модификатора')})
        }
        group.modifiers=list
    }
    if(group.min>group.max){
        throw new ApiError(400,'Минимум больше максимума')
    }
    if(group.min>group.modifiers.length){
        throw new ApiError(400,'Модификаторов меньше минимума')
    }
    return group
}

function buildTable(data:Partial<TableInput>,base:Table|null):Table{
    let table:Table={id:nextIdOf(allTables()),hallId:0,name:'',x:0,y:0,w:14,h:18,seats:4}
    if(base){
        table=copy(base)
    }
    if(data.hallId!==undefined||!base){
        findIn(halls,Number(data.hallId),'Зал не найден')
        table.hallId=Number(data.hallId)
    }
    if(data.name!==undefined||!base){
        table.name=requireText(data.name,'Нужен номер стола')
    }
    if(data.seats!==undefined){
        table.seats=requireNumber(data.seats,1,'Мест не меньше одного')
    }
    if(data.x!==undefined){
        table.x=requireNumber(data.x,0,'Неверная позиция')
    }
    if(data.y!==undefined){
        table.y=requireNumber(data.y,0,'Неверная позиция')
    }
    if(data.w!==undefined){
        table.w=requireNumber(data.w,1,'Неверный размер')
    }
    if(data.h!==undefined){
        table.h=requireNumber(data.h,1,'Неверный размер')
    }
    if(allTables().some(item=>item.name===table.name&&item.id!==table.id)){
        throw new ApiError(409,'Стол с таким номером уже есть')
    }
    return table
}

function buildDiscount(data:Partial<DiscountInput>,base:Discount|null,id:number):Discount{
    let item:Discount={id,name:'',kind:'percent',value:0}
    if(base){
        item=copy(base)
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.kind!==undefined){
        if(data.kind!=='percent'&&data.kind!=='fixed'){
            throw new ApiError(400,'Неверный вид')
        }
        item.kind=data.kind
    }
    if(data.value!==undefined||!base){
        item.value=requireNumber(data.value,0,'Неверное значение')
    }
    if(!(item.value>0)||(item.kind==='percent'&&item.value>100)){
        throw new ApiError(400,'Неверное значение')
    }
    return item
}

function buildReason(data:Partial<DeleteReasonInput>,base:DeleteReason|null):DeleteReason{
    let item:DeleteReason={id:nextIdOf(deleteReasons),name:'',forPrinted:true,forUnprinted:true,forPrecheck:true}
    if(base){
        item=copy(base)
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.forPrinted!==undefined){
        item.forPrinted=!!data.forPrinted
    }
    if(data.forUnprinted!==undefined){
        item.forUnprinted=!!data.forUnprinted
    }
    if(data.forPrecheck!==undefined){
        item.forPrecheck=!!data.forPrecheck
    }
    return item
}

function buildPayType(data:Partial<PayTypeInput>,base:PayType|null):PayType{
    let item:PayType={id:nextIdOf(payTypes),name:'',kind:'card'}
    if(base){
        item=copy(base)
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.kind!==undefined){
        if(!['cash','card','online'].includes(data.kind)){
            throw new ApiError(400,'Неверный вид оплаты')
        }
        item.kind=data.kind
    }
    return item
}

function buildZone(data:Partial<DeliveryZoneInput>,base:DeliveryZone|null):DeliveryZone{
    let item:DeliveryZone={id:nextIdOf(deliveryZones),name:'',fee:0,minOrder:0}
    if(base){
        item=copy(base)
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.fee!==undefined){
        item.fee=requireNumber(data.fee,0,'Неверная стоимость доставки')
    }
    if(data.minOrder!==undefined){
        item.minOrder=requireNumber(data.minOrder,0,'Неверная минимальная сумма')
    }
    return item
}

function buildPrinter(data:Partial<PrinterInput>,base:Printer|null):Printer{
    let item:Printer={id:nextIdOf(printers),name:'',address:'',kind:'receipt',main:false,active:true}
    if(base){
        item={...base}
    }
    if(data.name!==undefined||!base){
        item.name=requireText(data.name,'Нужно название')
    }
    if(data.address!==undefined||!base){
        item.address=requireText(data.address,'Нужен ID принтера')
    }
    if(data.kind!==undefined){
        if(data.kind!=='receipt'&&data.kind!=='kitchen'){
            throw new ApiError(400,'Неверный вид принтера')
        }
        item.kind=data.kind
    }
    if(data.main!==undefined){
        item.main=!!data.main
    }
    if(data.active!==undefined){
        item.active=!!data.active
    }
    if(item.main&&item.kind!=='receipt'){
        throw new ApiError(400,'Главным может быть только принтер чеков')
    }
    if(printers.some(other=>other.address===item.address&&other.id!==item.id)){
        throw new ApiError(409,'Принтер с таким ID уже есть')
    }
    if(item.main){
        for(const other of printers){
            if(other.id!==item.id){
                other.main=false
            }
        }
    }
    return item
}

function putItem<T extends {id:number}>(list:T[],item:T){
    const index=list.findIndex(entry=>entry.id===item.id)
    if(index===-1){
        list.push(item)
    }else{
        list.splice(index,1,item)
    }
    return item
}

function saveRef(kind:RefKind,id:number|null,data:any):unknown{
    if(kind==='categories'){
        let base:Category|null=null
        if(id!==null){
            base=findIn(categories,id,'Категория не найдена')
        }
        const item=putItem(categories,buildCategory(data,base))
        categories.sort((a,b)=>a.order-b.order)
        return item
    }
    if(kind==='dishes'){
        let base:Dish|null=null
        if(id!==null){
            base=findIn(dishes,id,'Блюдо не найдено')
        }
        return putItem(dishes,buildDish(data,base))
    }
    if(kind==='modifierGroups'){
        let base:ModifierGroup|null=null
        if(id!==null){
            base=findIn(modifierGroups,id,'Схема не найдена')
        }
        return putItem(modifierGroups,buildGroup(data,base))
    }
    if(kind==='halls'){
        let hall:Hall={id:nextIdOf(halls),name:'',tables:[]}
        if(id!==null){
            hall=findIn(halls,id,'Зал не найден')
        }
        if(data.name!==undefined||id===null){
            hall.name=requireText(data.name,'Нужно название')
        }
        return putItem(halls,hall)
    }
    if(kind==='tables'){
        let base:Table|null=null
        if(id!==null){
            base=allTables().find(item=>item.id===id)||null
            if(!base){
                throw new ApiError(404,'Стол не найден')
            }
        }
        const table=buildTable(data,base)
        for(const hall of halls){
            const index=hall.tables.findIndex(item=>item.id===table.id)
            if(index!==-1){
                hall.tables.splice(index,1)
            }
        }
        findIn(halls,table.hallId,'Зал не найден').tables.push(table)
        return table
    }
    if(kind==='deleteReasons'){
        let base:DeleteReason|null=null
        if(id!==null){
            base=findIn(deleteReasons,id,'Причина не найдена')
        }
        return putItem(deleteReasons,buildReason(data,base))
    }
    if(kind==='payTypes'){
        let base:PayType|null=null
        if(id!==null){
            base=findIn(payTypes,id,'Тип оплаты не найден')
        }
        const item=buildPayType(data,base)
        if(base&&base.kind==='cash'&&item.kind!=='cash'&&payTypes.filter(entry=>entry.kind==='cash').length===1){
            throw new ApiError(409,'Нужен хотя бы один тип «Наличные»')
        }
        return putItem(payTypes,item)
    }
    if(kind==='discounts'||kind==='markups'){
        let list:Discount[]=discounts
        if(kind==='markups'){
            list=markups
        }
        let base:Discount|null=null
        if(id!==null){
            base=findIn(list,id,'Не найдено')
        }
        return putItem(list,buildDiscount(data,base,nextIdOf(list)))
    }
    if(kind==='deliveryZones'){
        let base:DeliveryZone|null=null
        if(id!==null){
            base=findIn(deliveryZones,id,'Зона не найдена')
        }
        return putItem(deliveryZones,buildZone(data,base))
    }
    if(kind==='taxes'){
        let base:Tax|null=null
        if(id!==null){
            base=findIn(taxes,id,'Налог не найден')
        }
        return putItem(taxes,buildTax(data,base))
    }
    if(kind==='printers'){
        let base:Printer|null=null
        if(id!==null){
            base=findIn(printers,id,'Принтер не найден')
        }
        return putItem(printers,buildPrinter(data,base))
    }
    throw new ApiError(400,'Неизвестный справочник')
}

function removeFrom<T extends {id:number}>(list:T[],id:number,message:string){
    const item=findIn(list,id,message)
    list.splice(list.indexOf(item),1)
}

function deleteRefItem(kind:RefKind,id:number){
    if(kind==='categories'){
        if(categories.some(item=>item.parentId===id)||dishes.some(item=>item.categoryId===id)){
            throw new ApiError(409,'В категории есть блюда или подкатегории')
        }
        removeFrom(categories,id,'Категория не найдена')
        return
    }
    if(kind==='dishes'){
        if(dishInOpenOrders(id)){
            throw new ApiError(409,'Блюдо есть в открытых заказах')
        }
        removeFrom(dishes,id,'Блюдо не найдено')
        return
    }
    if(kind==='modifierGroups'){
        if(dishes.some(item=>item.modifierGroupIds.includes(id))){
            throw new ApiError(409,'Схема привязана к блюдам')
        }
        removeFrom(modifierGroups,id,'Схема не найдена')
        return
    }
    if(kind==='halls'){
        const hall=findIn(halls,id,'Зал не найден')
        if(hall.tables.length){
            throw new ApiError(409,'В зале есть столы')
        }
        removeFrom(halls,id,'Зал не найден')
        return
    }
    if(kind==='tables'){
        if(tableHasOrders(id)){
            throw new ApiError(409,'На столе открыт заказ')
        }
        for(const hall of halls){
            const index=hall.tables.findIndex(item=>item.id===id)
            if(index!==-1){
                hall.tables.splice(index,1)
                return
            }
        }
        throw new ApiError(404,'Стол не найден')
    }
    if(kind==='deleteReasons'){
        removeFrom(deleteReasons,id,'Причина не найдена')
        return
    }
    if(kind==='payTypes'){
        const item=findIn(payTypes,id,'Тип оплаты не найден')
        if(item.kind==='cash'&&payTypes.filter(entry=>entry.kind==='cash').length===1){
            throw new ApiError(409,'Нужен хотя бы один тип «Наличные»')
        }
        removeFrom(payTypes,id,'Тип оплаты не найден')
        return
    }
    if(kind==='discounts'){
        removeFrom(discounts,id,'Скидка не найдена')
        return
    }
    if(kind==='markups'){
        removeFrom(markups,id,'Наценка не найдена')
        return
    }
    if(kind==='deliveryZones'){
        if(load().deliveries.some(item=>item.zoneId===id&&!isFinal(item.status))){
            throw new ApiError(409,'В зоне есть активные доставки')
        }
        removeFrom(deliveryZones,id,'Зона не найдена')
        return
    }
    if(kind==='printers'){
        removeFrom(printers,id,'Принтер не найден')
        return
    }
    if(kind==='taxes'){
        removeFrom(taxes,id,'Налог не найден')
        return
    }
    throw new ApiError(400,'Неизвестный справочник')
}

function stationLines(lines:OrderLine[],stationId:number|null|undefined){
    if(stationId===undefined||stationId===null){
        return lines
    }
    return lines.filter(line=>{
        const dish=dishes.find(item=>item.id===line.dishId)
        if(!dish){
            return stationId===1
        }
        return dish.stationId===stationId
    })
}

function ticketMinutes(lines:OrderLine[]){
    let max=0
    for(const line of lines){
        const dish=dishes.find(item=>item.id===line.dishId)
        if(dish&&dish.cookMinutes>max){
            max=dish.cookMinutes
        }
    }
    return max
}

function daysAgo(days:number){
    const date=new Date()
    date.setDate(date.getDate()-days)
    date.setHours(10,0,0,0)
    return date.toISOString()
}

function seedShift():Shift{
    const now=new Date().toISOString()
    return {id:1,number:1,status:'open',openedAt:now,openedBy:3,closedAt:null,closedBy:null,startCash:0,cashMoves:[{id:1,kind:'in',amount:5000,comment:'Размен',at:now,by:3,cashShiftId:1}]}
}

function seedCashShift():CashShift{
    return {id:1,number:1,station:cashStation,status:'open',shiftId:1,openedAt:new Date().toISOString(),openedBy:3,closedAt:null,closedBy:null}
}

function seedExpenses():Expense[]{
    return [
        {id:1,category:'Продукты',amount:18500,comment:'Мясо и овощи',date:daysAgo(1),createdBy:4},
        {id:2,category:'Хозтовары',amount:2300,comment:'Салфетки',date:daysAgo(2),createdBy:4},
        {id:3,category:'Аренда',amount:120000,comment:'Аренда за месяц',date:daysAgo(5),createdBy:4}
    ]
}

function seedStockDocs(products:Product[]):StockDoc[]{
    const docs:StockDoc[]=[]
    const start=seedStartStock()
    for(const supplierId of [1,2,3,4]){
        const lines:StockDocLine[]=[]
        for(const item of start){
            const product=products.find(entry=>entry.id===item.productId)
            if(product&&supplierOfCategory(product.category)===supplierId){
                lines.push({productId:item.productId,qty:item.qty,price:item.price,expected:null})
            }
        }
        const id=docs.length+1
        docs.push({id,number:id,kind:'receipt',status:'posted',date:daysAgo(3),warehouseId:1,toWarehouseId:null,supplierId,reason:'',comment:'Начальные остатки',orderId:null,lines,amount:docAmount(lines),createdBy:4,createdAt:daysAgo(3),postedAt:daysAgo(3)})
    }
    const barLines:StockDocLine[]=[{productId:34,qty:24,price:1.2,expected:null},{productId:36,qty:12,price:1.1,expected:null},{productId:40,qty:24,price:0.5,expected:null}]
    docs.push({id:5,number:5,kind:'transfer',status:'posted',date:daysAgo(2),warehouseId:1,toWarehouseId:2,supplierId:null,reason:'',comment:'Напитки в бар',orderId:null,lines:barLines,amount:docAmount(barLines),createdBy:6,createdAt:daysAgo(2),postedAt:daysAgo(2)})
    const draftLines:StockDocLine[]=[{productId:19,qty:5,price:40,expected:null},{productId:17,qty:2,price:90,expected:null}]
    docs.push({id:6,number:6,kind:'receipt',status:'draft',date:daysAgo(0),warehouseId:1,toWarehouseId:null,supplierId:3,reason:'',comment:'Сыры',orderId:null,lines:draftLines,amount:docAmount(draftLines),createdBy:6,createdAt:daysAgo(0),postedAt:null})
    return docs
}

function seedCustomers():CustomerRecord[]{
    return [
        {id:1,name:'Фарход',phone:'+992901112233',address:'ул. Рудаки, 45, кв. 12',addresses:[{id:1,text:'ул. Рудаки, 45, кв. 12'},{id:2,text:'ул. Айни, 14, офис 5'}]},
        {id:2,name:'Мадина',phone:'+992934445566',address:'пр. Исмоили Сомони, 8, офис 3',addresses:[{id:1,text:'пр. Исмоили Сомони, 8, офис 3'}]}
    ]
}

function seedWarehouse(db:Db){
    db.products=seedProducts()
    db.nextProductId=db.products.length+1
    db.suppliers=seedSuppliers()
    db.nextSupplierId=db.suppliers.length+1
    db.recipes=seedRecipes()
    db.stockDocs=seedStockDocs(db.products)
    db.nextDocId=db.stockDocs.length+1
    db.nextDocNumber=db.stockDocs.length+1
}

function seedDelivery(db:Db){
    db.deliveries=[]
    db.nextDeliveryId=1
    db.nextDeliveryNumber=1
    db.customers=seedCustomers()
    db.nextCustomerId=db.customers.length+1
}

function emptyDb():Db{
    const db={orders:[],nextOrderId:1,nextNumber:1,nextLineId:1,sentAt:{},shifts:[seedShift()],nextShiftId:2,nextMoveId:2,zReports:[],expenses:seedExpenses(),nextExpenseId:4,cashShifts:[seedCashShift()],nextCashShiftId:2,generalReports:[],documents:[],nextDocumentId:1,bumps:[]} as unknown as Db
    seedWarehouse(db)
    seedDelivery(db)
    return db
}

function normalize(db:Db){
    if(!db.shifts){
        db.shifts=[seedShift()]
        db.nextShiftId=2
        db.nextMoveId=1
        db.zReports=[]
    }
    if(!db.expenses){
        db.expenses=seedExpenses()
        db.nextExpenseId=4
    }
    if(!db.products){
        seedWarehouse(db)
    }
    if(!db.deliveries){
        seedDelivery(db)
    }
    migrateDeliveries(db)
    for(const customer of db.customers){
        if(!customer.addresses){
            customer.addresses=[]
            if(customer.address){
                customer.addresses.push({id:1,text:customer.address})
            }
        }
    }
    if(!db.cashShifts){
        db.cashShifts=[]
        db.nextCashShiftId=1
    }
    if(!db.generalReports){
        db.generalReports=[]
    }
    if(!db.bumps){
        db.bumps=[]
    }
    if(!db.documents){
        db.documents=[]
        db.nextDocumentId=1
    }
    for(const shift of db.shifts){
        for(const move of shift.cashMoves){
            if(move.cashShiftId===undefined){
                move.cashShiftId=null
            }
        }
    }
    for(const report of db.zReports){
        normalizeReport(report,'Z')
    }
    for(const report of db.generalReports){
        normalizeReport(report,'general')
    }
    for(const order of db.orders){
        if(order.markup===undefined){
            order.markup=null
        }
        if(order.cashShiftId===undefined){
            order.cashShiftId=null
        }
        if(!order.type){
            order.type='hall'
        }
        if(order.deliveryFee===undefined){
            order.deliveryFee=0
        }
        if(!order.calledCourses){
            order.calledCourses=[]
        }
        if(order.discount===undefined){
            order.discount=null
        }
        if(!order.shiftId){
            order.shiftId=1
        }
        for(const line of order.lines){
            if(!line.modifiers){
                line.modifiers=[]
            }
            if(!line.course){
                line.course=1
            }
            if(!line.seat){
                line.seat=1
            }
            if(line.discount===undefined){
                line.discount=null
            }
            if(line.markup===undefined){
                line.markup=null
            }
        }
        recount(order,false)
    }
    return db
}

function normalizeReport(report:ShiftReport,kind:ShiftReportKind){
    if(!report.kind){
        report.kind=kind
    }
    if(!report.markups){
        report.markups={count:0,amount:0}
    }
    if(report.movedOrders===undefined){
        report.movedOrders=0
    }
    if(report.station===undefined){
        report.station=null
    }
    if(report.cashShift===undefined){
        report.cashShift=null
    }
}

function load():Db{
    try{
        const raw=localStorage.getItem(storageKey)
        if(raw){
            return normalize(JSON.parse(raw))
        }
    }catch(error){
        return emptyDb()
    }
    return emptyDb()
}

function save(db:Db){
    try{
        localStorage.setItem(storageKey,JSON.stringify(db))
    }catch(error){
        return
    }
}

function round(value:number){
    return Math.round(value*100)/100
}

function findOrder(db:Db,id:number){
    const order=db.orders.find(item=>item.id===id)
    if(!order){
        throw new ApiError(404,'Заказ не найден')
    }
    return order
}

function findLine(order:Order,lineId:number){
    const line=order.lines.find(item=>item.id===lineId)
    if(!line){
        throw new ApiError(404,'Строка не найдена')
    }
    return line
}

function findTable(tableId:number){
    for(const hall of halls){
        const table=hall.tables.find(item=>item.id===tableId)
        if(table){
            return table
        }
    }
    return null
}

function assertEditable(order:Order){
    if(order.status==='precheck'){
        throw new ApiError(423,'Заказ заблокирован пречеком')
    }
    if(order.status==='closed'){
        throw new ApiError(409,'Заказ закрыт')
    }
}

function lineAmount(line:OrderLine){
    let unit=line.price
    for(const modifier of line.modifiers){
        unit+=modifier.price
    }
    return unit*line.qty
}

function adjustAmount(kind:DiscountKind,value:number,base:number,limit:boolean){
    if(kind==='percent'){
        return round(base*value/100)
    }
    if(limit){
        return Math.min(value,base)
    }
    return value
}

function recount(order:Order,guard=true){
    let subtotal=0
    let lineDiscounts=0
    let lineMarkups=0
    for(const line of order.lines){
        line.discountAmount=0
        line.markupAmount=0
        if(line.deleted){
            continue
        }
        const gross=round(lineAmount(line))
        subtotal+=gross
        if(line.discount){
            line.discountAmount=adjustAmount(line.discount.kind,line.discount.value,gross,true)
        }
        if(line.markup){
            line.markupAmount=adjustAmount(line.markup.kind,line.markup.value,gross,false)
        }
        lineDiscounts+=line.discountAmount
        lineMarkups+=line.markupAmount
    }
    subtotal=round(subtotal)
    const base=round(subtotal-lineDiscounts+lineMarkups)
    let discountAmount=0
    if(order.discount){
        discountAmount=adjustAmount(order.discount.kind,order.discount.value,base,true)
    }
    let markupAmount=0
    if(order.markup){
        markupAmount=adjustAmount(order.markup.kind,order.markup.value,base,false)
    }
    order.subtotal=subtotal
    order.discountAmount=round(discountAmount+lineDiscounts)
    order.markupAmount=round(markupAmount+lineMarkups)
    const taxBase=round(subtotal-order.discountAmount+order.markupAmount)
    let added=0
    let included=0
    for(const tax of taxes){
        if(!tax.active){
            continue
        }
        if(tax.included){
            included+=taxBase-taxBase/(1+tax.rate/100)
        }else{
            added+=taxBase*tax.rate/100
        }
    }
    order.taxAmount=round(added+included)
    order.total=round(taxBase+added+order.deliveryFee)
    if(guard&&order.status!=='closed'&&order.prepaid&&order.prepaid.length){
        let prepaid=0
        for(const payment of order.prepaid){
            prepaid+=payment.amount
        }
        if(round(prepaid)>order.total){
            throw new ApiError(409,'Сумма заказа станет меньше предоплаты '+round(prepaid))
        }
    }
}

function resetSeats(lines:OrderLine[]){
    for(const line of lines){
        line.seat=1
    }
}

function adjustTarget(order:Order,lineId:number|null|undefined){
    if(lineId===undefined||lineId===null){
        return null
    }
    const line=findLine(order,lineId)
    if(line.deleted){
        throw new ApiError(409,'Строка удалена')
    }
    return line
}

function docAmount(lines:StockDocLine[]){
    let sum=0
    for(const line of lines){
        sum+=line.qty*line.price
    }
    return round(sum)
}

function tableName(tableId:number|null){
    if(tableId===null){
        return 'Доставка'
    }
    const table=findTable(tableId)
    if(table){
        return table.name
    }
    return String(tableId)
}

function ticketPlace(order:Order){
    if(order.tableId===null&&order.type!=='delivery'){
        return 'С собой'
    }
    return tableName(order.tableId)
}

function packageKey(orderId:number,packageNo:number){
    return orderId+'-'+packageNo
}

function currentUser():Employee|null{
    try{
        const raw=localStorage.getItem('rc-auth')
        if(raw){
            const saved=JSON.parse(raw)
            if(saved&&saved.employee){
                return saved.employee as Employee
            }
        }
    }catch(error){
        return null
    }
    return null
}

function currentUserId(){
    const user=currentUser()
    if(user){
        return Number(user.id)
    }
    return 0
}

function hasRight(right:Right){
    const user=currentUser()
    if(!user){
        return false
    }
    const found=employees.find(item=>item.id===user.id)
    if(!found){
        return false
    }
    return found.rights.includes(right)
}

function requireRight(right:Right){
    if(!hasRight(right)){
        throw new ApiError(403,'Нет права: '+right)
    }
}

function openShiftOf(db:Db){
    const shift=db.shifts.find(item=>item.status==='open')
    if(shift){
        return shift
    }
    return null
}

function requireShift(db:Db){
    const shift=openShiftOf(db)
    if(!shift){
        throw new ApiError(409,'Смена не открыта')
    }
    return shift
}

function nextNumberOf(list:{number:number}[]){
    let number=1
    for(const item of list){
        if(item.number>=number){
            number=item.number+1
        }
    }
    return number
}

function createShift(db:Db){
    const shift:Shift={id:db.nextShiftId,number:nextNumberOf(db.shifts),status:'open',openedAt:new Date().toISOString(),openedBy:currentUserId(),closedAt:null,closedBy:null,startCash:0,cashMoves:[]}
    db.nextShiftId++
    db.shifts.push(shift)
    return shift
}

function ensureShift(db:Db){
    const shift=openShiftOf(db)
    if(shift){
        return shift
    }
    return createShift(db)
}

function openCashOf(db:Db){
    const cash=db.cashShifts.find(item=>item.status==='open'&&item.station===cashStation)
    if(cash){
        return cash
    }
    return null
}

function ensureCashShift(db:Db){
    const shift=ensureShift(db)
    const open=openCashOf(db)
    if(open){
        return open
    }
    const cash:CashShift={id:db.nextCashShiftId,number:nextNumberOf(db.cashShifts),station:cashStation,status:'open',shiftId:shift.id,openedAt:new Date().toISOString(),openedBy:currentUserId(),closedAt:null,closedBy:null}
    db.nextCashShiftId++
    db.cashShifts.push(cash)
    return cash
}

function checkSeat(seat:number){
    if(!Number.isInteger(seat)||seat<1){
        throw new ApiError(400,'Неверное место')
    }
}

const documentTitles:Record<OrderDocumentKind,string>={precheck:'Пречек',precheckCancel:'Отмена пречека',service:'Сервис-печать',receipt:'Чек',void:'Аннулирование чека',prepay:'Предоплата',refund:'Возврат'}

function linesAmount(lines:OrderLine[]){
    let sum=0
    for(const line of lines){
        if(!line.deleted){
            sum+=lineAmount(line)
        }
    }
    return round(sum)
}

function addDocument(db:Db,order:Order,kind:OrderDocumentKind,lines:OrderLine[],amount:number,packageNo:number|null,seat:number|null){
    let title=documentTitles[kind]
    if(packageNo!==null){
        title+=', пакет '+packageNo
    }
    if(seat!==null){
        title+=', место '+seat
    }
    const by=currentUserId()
    const document:OrderDocument={id:db.nextDocumentId,orderId:order.id,orderNumber:order.number,kind,title,at:new Date().toISOString(),by,byName:employeeName(by),amount,packageNo,seat,lines:copy(lines)}
    if(kind==='receipt'||kind==='prepay'||kind==='void'){
        document.payments=copy(order.payments)
    }
    if(order.taxAmount&&kind!=='refund'&&kind!=='service'){
        document.tax=order.taxAmount
    }
    if(order.dining){
        document.dining=order.dining
    }
    db.documents.push(document)
    db.nextDocumentId++
}

function seatsOf(order:Order){
    const list:number[]=[]
    for(const line of order.lines){
        if(!line.deleted&&!list.includes(line.seat)){
            list.push(line.seat)
        }
    }
    list.sort((a,b)=>a-b)
    return list
}

function employeeName(id:number){
    const found=employees.find(item=>item.id===id)
    if(found){
        return found.name
    }
    return String(id)
}

function commit(db:Db,order:Order|null,kitchen:boolean){
    save(db)
    if(order){
        notify({type:'order',id:order.id})
    }
    if(kitchen){
        notify({type:'kitchen'})
    }
}

function buildModifiers(dish:Dish,input:LineModifierInput[]):LineModifier[]{
    const result:LineModifier[]=[]
    const groups=modifierGroups.filter(item=>dish.modifierGroupIds.includes(item.id))
    for(const item of input){
        let found:LineModifier|null=null
        for(const group of groups){
            const modifier=group.modifiers.find(entry=>entry.id===item.modifierId)
            if(modifier){
                found={modifierId:modifier.id,groupId:group.id,name:modifier.name,price:modifier.price}
            }
        }
        if(!found){
            throw new ApiError(400,'Модификатор не подходит к блюду')
        }
        result.push(found)
    }
    for(const group of groups){
        const count=result.filter(item=>item.groupId===group.id).length
        if(count<group.min){
            throw new ApiError(400,'Выберите: '+group.name)
        }
        if(count>group.max){
            throw new ApiError(400,'Слишком много: '+group.name)
        }
    }
    return result
}

function checkCourse(course:number){
    if(!Number.isInteger(course)||course<1){
        throw new ApiError(400,'Неверный курс')
    }
}

function buildTicket(db:Db,order:Order,packageNo:number,lines:OrderLine[],stationId?:number|null):KitchenTicket{
    let sentAt=db.sentAt[packageKey(order.id,packageNo)]
    if(!sentAt){
        sentAt=order.openedAt
    }
    let station:number|null=null
    if(stationId!==undefined){
        station=stationId
    }
    const cookMinutes=ticketMinutes(lines)
    const dueAt=new Date(new Date(sentAt).getTime()+cookMinutes*60000).toISOString()
    const late=Date.now()>new Date(dueAt).getTime()&&lines.some(item=>item.kitchenState==='sent'||item.kitchenState==='started')
    return {
        orderId:order.id,
        orderNumber:order.number,
        orderType:order.type,
        tableName:ticketPlace(order),
        packageNo,
        sentAt,
        lines:copy(lines),
        calledCourses:order.calledCourses.slice(),
        stationId:station,
        cookMinutes,
        dueAt,
        late
    }
}

function newOrder(db:Db,tableId:number|null,guests:number,waiterId:number,shiftId:number):Order{
    const order:Order={
        id:db.nextOrderId,
        number:db.nextNumber,
        type:'hall',
        tableId,
        deliveryFee:0,
        guests,
        waiterId,
        status:'open',
        lines:[],
        payments:[],
        subtotal:0,
        discount:null,
        discountAmount:0,
        markup:null,
        markupAmount:0,
        total:0,
        calledCourses:[],
        shiftId,
        cashShiftId:null,
        openedAt:new Date().toISOString(),
        closedAt:null
    }
    db.nextOrderId++
    db.nextNumber++
    db.orders.push(order)
    return order
}

function addTotal(list:PayTypeTotal[],payTypeId:number,amount:number){
    let entry=list.find(item=>item.payTypeId===payTypeId)
    if(!entry){
        let name=String(payTypeId)
        const type=payTypes.find(item=>item.id===payTypeId)
        if(type){
            name=type.name
        }
        entry={payTypeId,name,amount:0}
        list.push(entry)
    }
    entry.amount=round(entry.amount+amount)
}

function paidByType(order:Order){
    const result:PayTypeTotal[]=[]
    let excess=0
    for(const payment of order.payments){
        excess+=payment.amount
    }
    excess=round(excess-order.total)
    const amounts=order.payments.map(item=>item.amount)
    for(const cashFirst of [true,false]){
        order.payments.forEach((payment,index)=>{
            const type=payTypes.find(item=>item.id===payment.payTypeId)
            const isCash=!!type&&type.kind==='cash'
            if(excess>0&&isCash===cashFirst){
                const cut=Math.min(excess,amounts[index]!)
                amounts[index]=round(amounts[index]!-cut)
                excess=round(excess-cut)
            }
        })
    }
    order.payments.forEach((payment,index)=>{
        addTotal(result,payment.payTypeId,amounts[index]!)
    })
    return result
}

function buildShiftReport(db:Db,shift:Shift,kind:ShiftReportKind,cash?:CashShift|null):ShiftReport{
    let cashShift:CashShift|null=null
    if(cash){
        cashShift=cash
    }
    let orders=db.orders.filter(item=>item.shiftId===shift.id)
    let moves=shift.cashMoves
    let startCash=shift.startCash
    let station:string|null=null
    if(cashShift){
        const cashId=cashShift.id
        orders=db.orders.filter(item=>item.cashShiftId===cashId)
        moves=[]
        for(const entry of db.shifts){
            for(const move of entry.cashMoves){
                if(move.cashShiftId===cashId){
                    moves.push(move)
                }
            }
        }
        startCash=0
        station=cashShift.station
    }
    const closed=orders.filter(item=>item.status==='closed'&&!item.voided&&!item.cancelled)
    const voided=orders.filter(item=>item.status==='closed'&&item.voided)
    let voidAmount=0
    for(const order of voided){
        voidAmount+=order.total
    }
    const byPayType:PayTypeTotal[]=[]
    const byWaiter:WaiterTotal[]=[]
    let revenue=0
    let subtotal=0
    let discountCount=0
    let discountAmount=0
    let markupCount=0
    let markupAmount=0
    let refundCount=0
    let refundAmount=0
    for(const order of closed){
        const back=refundOf(order)
        if(back>0&&order.refunds){
            refundCount+=order.refunds.length
            refundAmount+=back
            for(const item of order.refunds){
                for(const pay of item.payments){
                    addTotal(byPayType,pay.payTypeId,-pay.amount)
                }
            }
        }
        revenue+=order.total-back
        subtotal+=order.subtotal
        if(order.discount){
            discountCount++
            discountAmount+=order.discountAmount
        }
        if(order.markup){
            markupCount++
            markupAmount+=order.markupAmount
        }
        for(const entry of paidByType(order)){
            addTotal(byPayType,entry.payTypeId,entry.amount)
        }
        let waiter=byWaiter.find(item=>item.waiterId===order.waiterId)
        if(!waiter){
            waiter={waiterId:order.waiterId,name:employeeName(order.waiterId),orders:0,amount:0}
            byWaiter.push(waiter)
        }
        waiter.orders++
        waiter.amount=round(waiter.amount+order.total-refundOf(order))
    }
    const lines:DeletionRecord[]=[]
    let deletedAmount=0
    for(const order of orders){
        for(const line of order.lines){
            if(line.deleted){
                let reason=''
                const found=deleteReasons.find(item=>item.id===line.deleteReasonId)
                if(found){
                    reason=found.name
                }
                const amount=round(lineAmount(line))
                deletedAmount+=amount
                lines.push({orderId:order.id,orderNumber:order.number,name:line.name,qty:line.qty,amount,reasonId:line.deleteReasonId,reason})
            }
        }
    }
    let cashIn=0
    let cashOut=0
    for(const move of moves){
        if(move.kind==='in'){
            cashIn+=move.amount
        }else{
            cashOut+=move.amount
        }
    }
    let prepaidCount=0
    let prepaidAmount=0
    let prepaidCash=0
    for(const order of orders){
        if(order.status!=='closed'&&order.prepaid&&order.prepaid.length){
            prepaidCount++
            for(const payment of order.prepaid){
                prepaidAmount+=payment.amount
                const type=payTypes.find(item=>item.id===payment.payTypeId)
                if(type&&type.kind==='cash'){
                    prepaidCash+=payment.amount
                }
            }
        }
    }
    let cashSales=0
    for(const entry of byPayType){
        const type=payTypes.find(item=>item.id===entry.payTypeId)
        if(type&&type.kind==='cash'){
            cashSales+=entry.amount
        }
    }
    let avgCheck=0
    if(closed.length){
        avgCheck=round(revenue/closed.length)
    }
    return {
        kind,
        shift:copy(shift),
        cashShift:copy(cashShift),
        station,
        createdAt:new Date().toISOString(),
        orders:closed.length,
        openOrders:orders.filter(item=>item.status!=='closed').length,
        revenue:round(revenue),
        subtotal:round(subtotal),
        avgCheck,
        byPayType,
        byWaiter,
        discounts:{count:discountCount,amount:round(discountAmount)},
        markups:{count:markupCount,amount:round(markupAmount)},
        movedOrders:0,
        deletions:{count:lines.length,amount:round(deletedAmount),lines},
        voids:{count:voided.length,amount:round(voidAmount)},
        refunds:{count:refundCount,amount:round(refundAmount)},
        cashIn:round(cashIn),
        cashOut:round(cashOut),
        prepaid:{count:prepaidCount,amount:round(prepaidAmount)},
        cashInDrawer:round(startCash+cashSales+prepaidCash+cashIn-cashOut)
    }
}

function dayKey(value:string){
    const date=new Date(value)
    const month=String(date.getMonth()+1).padStart(2,'0')
    const day=String(date.getDate()).padStart(2,'0')
    return date.getFullYear()+'-'+month+'-'+day
}

function buildDays(query:PeriodQuery){
    const days:DayTotal[]=[]
    const cursor=new Date(query.from)
    cursor.setHours(0,0,0,0)
    const last=dayKey(query.to)
    while(dayKey(cursor.toISOString())<=last&&days.length<400){
        days.push({date:dayKey(cursor.toISOString()),orders:0,revenue:0,expenses:0,profit:0})
        cursor.setDate(cursor.getDate()+1)
    }
    return days
}

function dayOf(days:DayTotal[],value:string){
    const key=dayKey(value)
    let found=days.find(item=>item.date===key)
    if(!found){
        found={date:key,orders:0,revenue:0,expenses:0,profit:0}
        days.push(found)
    }
    return found
}

function inPeriod(date:string,query:PeriodQuery){
    return date>=query.from&&date<=query.to
}

function checkPeriod(query:PeriodQuery){
    if(!query.from||!query.to||query.from>query.to){
        throw new ApiError(400,'Неверный период')
    }
}

type Effect={productId:number,warehouseId:number,qty:number}

function findProduct(db:Db,id:number){
    const product=db.products.find(item=>item.id===id)
    if(!product){
        throw new ApiError(404,'Товар не найден')
    }
    return product
}

function findWarehouse(id:number){
    const warehouse=warehouses.find(item=>item.id===id)
    if(!warehouse){
        throw new ApiError(404,'Склад не найден')
    }
    return warehouse
}

function findDoc(db:Db,id:number){
    const doc=db.stockDocs.find(item=>item.id===id)
    if(!doc){
        throw new ApiError(404,'Документ не найден')
    }
    return doc
}

function docEffects(doc:StockDoc):Effect[]{
    const result:Effect[]=[]
    for(const line of doc.lines){
        if(doc.kind==='receipt'||doc.kind==='refund'){
            result.push({productId:line.productId,warehouseId:doc.warehouseId,qty:line.qty})
        }
        if(doc.kind==='writeoff'||doc.kind==='sale'||doc.kind==='expense_invoice'||doc.kind==='supplier_return'||doc.kind==='processing'){
            result.push({productId:line.productId,warehouseId:doc.warehouseId,qty:-line.qty})
        }
        if(doc.kind==='transfer'&&doc.toWarehouseId!==null){
            result.push({productId:line.productId,warehouseId:doc.warehouseId,qty:-line.qty})
            result.push({productId:line.productId,warehouseId:doc.toWarehouseId,qty:line.qty})
        }
        if(doc.kind==='inventory'&&line.expected!==null){
            result.push({productId:line.productId,warehouseId:doc.warehouseId,qty:round3(line.qty-line.expected)})
        }
    }
    if(doc.kind==='processing'&&doc.outputProductId&&doc.outputQty){
        result.push({productId:doc.outputProductId,warehouseId:doc.warehouseId,qty:doc.outputQty})
    }
    return result
}

function round3(value:number){
    return Math.round(value*1000)/1000
}

function sortedPosted(db:Db){
    const list=db.stockDocs.filter(item=>item.status==='posted')
    list.sort((a,b)=>{
        const byDate=a.date.localeCompare(b.date)
        if(byDate!==0){
            return byDate
        }
        return a.id-b.id
    })
    return list
}

function balanceOf(db:Db,productId:number,warehouseId:number|null){
    let qty=0
    for(const doc of db.stockDocs){
        if(doc.status==='posted'){
            for(const effect of docEffects(doc)){
                if(effect.productId===productId&&(warehouseId===null||effect.warehouseId===warehouseId)){
                    qty+=effect.qty
                }
            }
        }
    }
    return round3(qty)
}

function balanceMap(db:Db){
    const map:Record<string,number>={}
    for(const doc of db.stockDocs){
        if(doc.status==='posted'){
            for(const effect of docEffects(doc)){
                for(const key of [effect.productId+'-'+effect.warehouseId,effect.productId+'-all']){
                    let current=map[key]
                    if(current===undefined){
                        current=0
                    }
                    map[key]=round3(current+effect.qty)
                }
            }
        }
    }
    return map
}

function readBalance(map:Record<string,number>,productId:number,warehouseId:number|null){
    let key=productId+'-all'
    if(warehouseId!==null){
        key=productId+'-'+warehouseId
    }
    const value=map[key]
    if(value===undefined){
        return 0
    }
    return value
}

function buildDocLines(db:Db,data:StockDocInput):StockDocLine[]{
    if(!data.lines||!data.lines.length){
        throw new ApiError(400,'Нет строк в документе')
    }
    const result:StockDocLine[]=[]
    for(const item of data.lines){
        const product=findProduct(db,item.productId)
        if(!(item.qty>0)&&!(data.kind==='inventory'&&item.qty===0)){
            throw new ApiError(400,'Неверное количество: '+product.name)
        }
        if(result.some(line=>line.productId===item.productId)){
            throw new ApiError(400,'Товар повторяется: '+product.name)
        }
        let price=product.cost
        if(item.price!==undefined&&item.price!==null){
            if(item.price<0){
                throw new ApiError(400,'Неверная цена: '+product.name)
            }
            price=item.price
        }
        result.push({productId:product.id,qty:round3(item.qty),price:round(price),expected:null})
    }
    return result
}

function checkDocInput(data:StockDocInput){
    if(!['receipt','expense_invoice','transfer','inventory','writeoff','supplier_return','supplier_order','processing'].includes(data.kind)){
        throw new ApiError(400,'Неверный вид документа')
    }
    if(!data.date){
        throw new ApiError(400,'Нужна дата')
    }
    findWarehouse(data.warehouseId)
    if((data.kind==='receipt'||data.kind==='supplier_return'||data.kind==='supplier_order')&&!data.supplierId){
        throw new ApiError(400,'Нужен поставщик')
    }
    if(data.kind==='processing'){
        if(!data.outputProductId){
            throw new ApiError(400,'Нужен товар-результат переработки')
        }
        if(!(Number(data.outputQty)>0)){
            throw new ApiError(400,'Нужен выход переработки')
        }
        if(data.lines.some(item=>item.productId===data.outputProductId)){
            throw new ApiError(400,'Результат не может быть среди сырья')
        }
    }
    if(data.kind==='writeoff'&&!data.reason){
        throw new ApiError(400,'Нужна причина списания')
    }
    if(data.kind==='transfer'){
        if(!data.toWarehouseId){
            throw new ApiError(400,'Нужен склад-получатель')
        }
        findWarehouse(data.toWarehouseId)
        if(data.toWarehouseId===data.warehouseId){
            throw new ApiError(400,'Склады должны различаться')
        }
    }
}

function fillDoc(db:Db,doc:StockDoc,data:StockDocInput){
    checkDocInput(data)
    if((data.kind==='receipt'||data.kind==='supplier_return'||data.kind==='supplier_order')&&!db.suppliers.find(item=>item.id===data.supplierId)){
        throw new ApiError(404,'Поставщик не найден')
    }
    doc.kind=data.kind
    doc.date=data.date
    doc.warehouseId=data.warehouseId
    doc.toWarehouseId=null
    if(data.kind==='transfer'&&data.toWarehouseId){
        doc.toWarehouseId=data.toWarehouseId
    }
    doc.supplierId=null
    if((data.kind==='receipt'||data.kind==='supplier_return'||data.kind==='supplier_order')&&data.supplierId){
        doc.supplierId=data.supplierId
    }
    doc.reason=''
    if(data.reason){
        doc.reason=data.reason
    }
    doc.comment=''
    if(data.comment){
        doc.comment=data.comment
    }
    doc.responsible=''
    if(data.responsible){
        doc.responsible=data.responsible.trim()
    }
    doc.lines=buildDocLines(db,data)
    doc.amount=docAmount(doc.lines)
    doc.outputProductId=null
    doc.outputQty=0
    if(data.kind==='processing'&&data.outputProductId){
        findProduct(db,data.outputProductId)
        doc.outputProductId=data.outputProductId
        doc.outputQty=round3(Number(data.outputQty))
    }
}

function lastReceiptPrice(db:Db,productId:number){
    let price:number|null=null
    for(const doc of sortedPosted(db)){
        if(doc.kind==='receipt'){
            const line=doc.lines.find(item=>item.productId===productId)
            if(line){
                price=line.price
            }
        }
    }
    return price
}

function refreshCosts(db:Db,doc:StockDoc){
    for(const line of doc.lines){
        const price=lastReceiptPrice(db,line.productId)
        if(price!==null){
            findProduct(db,line.productId).cost=price
        }
    }
}

function isLater(doc:StockDoc,base:StockDoc){
    if(doc.date!==base.date){
        return doc.date>base.date
    }
    return doc.id>base.id
}

function checkUnpost(db:Db,doc:StockDoc){
    const effects=docEffects(doc)
    for(const other of db.stockDocs){
        if(other.status==='posted'&&other.kind==='inventory'&&other.id!==doc.id&&isLater(other,doc)){
            if(effects.some(effect=>effect.warehouseId===other.warehouseId&&other.lines.some(line=>line.productId===effect.productId))){
                throw new ApiError(409,'Позже проведена инвентаризация №'+other.number+', сначала отмените её')
            }
        }
    }
    const list=sortedPosted(db)
    for(const effect of effects){
        if(effect.qty<=0){
            continue
        }
        let withDoc=0
        let without=0
        for(const other of list){
            for(const item of docEffects(other)){
                if(item.productId===effect.productId&&item.warehouseId===effect.warehouseId){
                    withDoc+=item.qty
                    if(other.id!==doc.id){
                        without+=item.qty
                    }
                }
            }
            if(isLater(other,doc)&&round3(without)<0&&round3(withDoc)>=0){
                throw new ApiError(409,'Отмена уведёт в минус «'+findProduct(db,effect.productId).name+'» в документе №'+other.number)
            }
        }
    }
}

function postDoc(db:Db,doc:StockDoc){
    if(doc.kind==='inventory'){
        for(const line of doc.lines){
            line.expected=balanceOf(db,line.productId,doc.warehouseId)
            const product=findProduct(db,line.productId)
            line.price=product.cost
        }
        doc.amount=docAmount(doc.lines.map(line=>({productId:line.productId,qty:round3(line.qty-Number(line.expected)),price:line.price,expected:null})))
    }
    doc.status='posted'
    doc.postedAt=new Date().toISOString()
    if(doc.kind==='receipt'){
        refreshCosts(db,doc)
    }
}

function refundOf(order:Order){
    let sum=0
    if(order.refunds){
        for(const item of order.refunds){
            sum+=item.amount
        }
    }
    return round(sum)
}

function refundedQty(order:Order,lineId:number){
    let qty=0
    if(order.refunds){
        for(const item of order.refunds){
            for(const line of item.lines){
                if(line.lineId===lineId){
                    qty+=line.qty
                }
            }
        }
    }
    return round3(qty)
}

function writeRefundStock(db:Db,order:Order,lines:OrderLine[]){
    const totals:Record<number,number>={}
    for(const line of lines){
        const recipe=db.recipes.find(item=>item.dishId===line.dishId)
        if(recipe){
            for(const item of recipe.items){
                let current=totals[item.productId]
                if(current===undefined){
                    current=0
                }
                totals[item.productId]=current+item.qty*line.qty
            }
        }
    }
    const docLines:StockDocLine[]=[]
    for(const key of Object.keys(totals)){
        const product=db.products.find(item=>item.id===Number(key))
        if(product){
            docLines.push({productId:product.id,qty:round3(totals[product.id]!),price:product.cost,expected:null})
        }
    }
    if(!docLines.length){
        return false
    }
    const now=new Date().toISOString()
    db.stockDocs.push({id:db.nextDocId,number:db.nextDocNumber,kind:'refund',status:'posted',date:now,warehouseId:1,toWarehouseId:null,supplierId:null,reason:'Возврат',comment:'Заказ №'+order.number,orderId:order.id,lines:docLines,amount:docAmount(docLines),createdBy:currentUserId(),createdAt:now,postedAt:now})
    db.nextDocId++
    db.nextDocNumber++
    return true
}

function writeSale(db:Db,order:Order){
    const totals:Record<number,number>={}
    for(const line of order.lines){
        if(!line.deleted){
            const recipe=db.recipes.find(item=>item.dishId===line.dishId)
            if(recipe){
                for(const item of recipe.items){
                    let current=totals[item.productId]
                    if(current===undefined){
                        current=0
                    }
                    totals[item.productId]=current+item.qty*line.qty
                }
            }
        }
    }
    const lines:StockDocLine[]=[]
    for(const key of Object.keys(totals)){
        const product=db.products.find(item=>item.id===Number(key))
        if(product){
            lines.push({productId:product.id,qty:round3(totals[product.id]!),price:product.cost,expected:null})
        }
    }
    if(!lines.length){
        return false
    }
    const now=new Date().toISOString()
    db.stockDocs.push({id:db.nextDocId,number:db.nextDocNumber,kind:'sale',status:'posted',date:now,warehouseId:1,toWarehouseId:null,supplierId:null,reason:'Продажа',comment:'Заказ №'+order.number,orderId:order.id,lines,amount:docAmount(lines),createdBy:currentUserId(),createdAt:now,postedAt:now})
    db.nextDocId++
    db.nextDocNumber++
    return true
}

function prepaidOf(order:Order){
    let sum=0
    if(order.prepaid){
        for(const payment of order.prepaid){
            sum+=payment.amount
        }
    }
    return round(sum)
}

function dueOf(order:Order){
    return Math.max(0,round(order.total-prepaidOf(order)))
}

function checkPayments(order:Order,payments:Payment[]){
    let sum=0
    let cashless=0
    for(const payment of payments){
        const type=payTypes.find(item=>item.id===payment.payTypeId)
        if(!type||payment.amount<0){
            throw new ApiError(400,'Неверный платёж')
        }
        sum+=payment.amount
        if(type.kind!=='cash'){
            cashless+=payment.amount
        }
    }
    if(round(cashless)>dueOf(order)){
        throw new ApiError(400,'Безналичная оплата больше суммы заказа')
    }
    if(round(sum)<dueOf(order)){
        throw new ApiError(402,'Недостаточно средств')
    }
}

function closeOrder(db:Db,order:Order,payments:Payment[]){
    let all:Payment[]=[]
    if(order.prepaid){
        all=copy(order.prepaid)
    }
    order.payments=all.concat(copy(payments))
    order.cashShiftId=ensureCashShift(db).id
    order.status='closed'
    order.closedAt=new Date().toISOString()
    return writeSale(db,order)
}

function sendLines(db:Db,order:Order){
    const unsent=order.lines.filter(item=>item.packageNo===null&&!item.deleted)
    if(!unsent.length){
        return false
    }
    let packageNo=1
    for(const line of order.lines){
        if(line.packageNo!==null&&line.packageNo>=packageNo){
            packageNo=line.packageNo+1
        }
    }
    for(const line of unsent){
        line.packageNo=packageNo
        line.kitchenState='sent'
    }
    addDocument(db,order,'service',unsent,linesAmount(unsent),packageNo,null)
    db.sentAt[packageKey(order.id,packageNo)]=new Date().toISOString()
    return true
}

function makeLine(db:Db,data:AddLineInput):OrderLine{
    const dish=dishes.find(item=>item.id===data.dishId)
    if(!dish){
        throw new ApiError(404,'Блюдо не найдено')
    }
    if(dish.stop){
        throw new ApiError(409,'Блюдо в стоп-листе')
    }
    if(!dish.active){
        throw new ApiError(409,'Блюдо снято с продажи')
    }
    if(!(data.qty>0)){
        throw new ApiError(400,'Неверное количество')
    }
    if(!dish.byWeight&&!Number.isInteger(data.qty)){
        throw new ApiError(400,'Дробное количество только для весовых блюд')
    }
    let modifiers:LineModifier[]=[]
    if(data.modifiers){
        modifiers=buildModifiers(dish,data.modifiers)
    }
    let name=dish.name
    let price=dish.price
    let variantId:number|null=null
    if(dish.variants&&dish.variants.length){
        const variant=dish.variants.find(item=>item.id===data.variantId)
        if(!variant){
            throw new ApiError(400,'Выберите вариант: '+dish.name)
        }
        name=dish.name+' '+variant.name
        price=variant.price
        variantId=variant.id
    }
    let course=1
    if(data.course!==undefined){
        checkCourse(data.course)
        course=data.course
    }
    let seat=1
    if(data.seat!==undefined){
        checkSeat(data.seat)
        seat=data.seat
    }
    const line:OrderLine={id:db.nextLineId,dishId:dish.id,name,price,variantId,qty:data.qty,packageNo:null,kitchenState:'new',deleted:false,deleteReasonId:null,createdBy:currentUserId(),modifiers,course,seat,discount:null,discountAmount:0,markup:null,markupAmount:0}
    db.nextLineId++
    return line
}

function notifyStock(){
    notify({type:'stock'})
}

const statusOrder:DeliveryStatus[]=['new','accepted','confirmed','to_kitchen','cooking','cooked','assembling','assembled','courier','on_way','delivered','done']
const optionalStatuses:DeliveryStatus[]=['accepted','confirmed','delivered']
const courierStatuses:DeliveryStatus[]=['courier','on_way','delivered']

const statusNames:Record<DeliveryStatus,string>={new:'Новый',accepted:'Принят',confirmed:'Подтверждён',to_kitchen:'Передан на кухню',cooking:'Готовится',cooked:'Приготовлен',assembling:'Комплектуется',assembled:'Скомплектован',courier:'У курьера',on_way:'В пути',delivered:'Доставлен',done:'Выполнен',cancelled:'Отменён'}

function statusIndex(status:DeliveryStatus){
    return statusOrder.indexOf(status)
}

function allowedNext(status:DeliveryStatus,type:DeliveryType){
    const result:DeliveryStatus[]=[]
    if(isFinal(status)){
        return result
    }
    for(let index=statusIndex(status)+1;index<statusOrder.length;index++){
        const next=statusOrder[index]!
        if(type==='pickup'&&courierStatuses.includes(next)){
            continue
        }
        result.push(next)
        if(!optionalStatuses.includes(next)){
            break
        }
    }
    result.push('cancelled')
    return result
}

function migrateDeliveries(db:Db){
    const renamed:Record<string,DeliveryStatus>={ready:'cooked'}
    for(const record of db.deliveries){
        if(!record.type){
            record.type='delivery'
        }
        if(record.cancelReasonId===undefined){
            record.cancelReasonId=null
            record.cancelReason=''
        }
        const fixed=renamed[record.status]
        if(fixed){
            record.status=fixed
        }
    }
}

function findZone(id:number){
    const zone=deliveryZones.find(item=>item.id===id)
    if(!zone){
        throw new ApiError(404,'Зона доставки не найдена')
    }
    return zone
}

function findDelivery(db:Db,id:number){
    const record=db.deliveries.find(item=>item.id===id)
    if(!record){
        throw new ApiError(404,'Доставка не найдена')
    }
    return record
}

function phoneKey(phone:string){
    return phone.replace(/\D/g,'')
}

function isAvailable(record:DeliveryRecord){
    if(record.type!=='delivery'||record.courierId!==null){
        return false
    }
    const index=statusIndex(record.status)
    return index>=statusIndex('to_kitchen')&&index<=statusIndex('courier')
}

function isFinal(status:DeliveryStatus){
    return status==='done'||status==='cancelled'
}

function toDelivery(db:Db,record:DeliveryRecord):Delivery{
    const order=findOrder(db,record.orderId)
    let zoneName='Самовывоз'
    const zone=deliveryZones.find(item=>item.id===record.zoneId)
    if(zone){
        zoneName=zone.name
    }
    let courierName=''
    if(record.courierId!==null){
        courierName=employeeName(record.courierId)
    }
    return {...copy(record),zoneName,courierName,fee:order.deliveryFee,total:order.total,order:copy(order)}
}

const bonusRate=0.05
const bonusShare=0.5

function levelOf(spent:number){
    if(spent>=20000){
        return 'VIP'
    }
    if(spent>=5000){
        return 'Постоянный'
    }
    return 'Новый'
}

function customerView(db:Db,customer:CustomerRecord):Customer{
    let orders=0
    let spent=0
    let used=0
    let lastOrderAt:string|null=null
    for(const record of db.deliveries){
        if(record.customerId===customer.id){
            if(lastOrderAt===null||record.createdAt>lastOrderAt){
                lastOrderAt=record.createdAt
            }
            if(record.status!=='cancelled'){
                const paid=db.orders.find(item=>item.id===record.orderId)
                if(paid&&paid.discount&&paid.discount.discountId===0){
                    used+=paid.discountAmount
                }
            }
            if(record.deliveredAt!==null&&record.status!=='cancelled'){
                const order=db.orders.find(item=>item.id===record.orderId)
                if(order&&!order.voided){
                    orders++
                    spent+=order.total
                }
            }
        }
    }
    const earned=Math.floor(spent*bonusRate)
    const bonus=Math.max(0,round(earned-used))
    return {...copy(customer),orders,spent:round(spent),lastOrderAt,bonus,bonusEarned:earned,bonusUsed:round(used),level:levelOf(spent)}
}

function customerByPhone(db:Db,phone:string){
    const key=phoneKey(phone)
    const found=db.customers.find(item=>phoneKey(item.phone)===key)
    if(found){
        return found
    }
    return null
}

function resolveAddress(db:Db,phone:string,address:string|undefined,addressId:number|null|undefined){
    if(addressId!==undefined&&addressId!==null){
        const customer=customerByPhone(db,phone)
        if(!customer){
            throw new ApiError(404,'Гость не найден')
        }
        const found=customer.addresses.find(item=>item.id===addressId)
        if(!found){
            throw new ApiError(404,'Адрес не найден')
        }
        return found.text
    }
    return String(address||'').trim()
}

function rememberAddress(customer:CustomerRecord,address:string){
    if(!address){
        return
    }
    customer.address=address
    const lower=address.toLowerCase()
    if(customer.addresses.some(item=>item.text.toLowerCase()===lower)){
        return
    }
    let next=1
    for(const item of customer.addresses){
        if(item.id>=next){
            next=item.id+1
        }
    }
    customer.addresses.push({id:next,text:address})
}

function upsertCustomer(db:Db,name:string,phone:string,address:string){
    let customer=customerByPhone(db,phone)
    if(customer){
        customer.name=name
        rememberAddress(customer,address)
        return customer
    }
    customer={id:db.nextCustomerId,name,phone,address,addresses:[]}
    rememberAddress(customer,address)
    db.nextCustomerId++
    db.customers.push(customer)
    return customer
}

function checkContact(name:string,phone:string,address:string,type:DeliveryType){
    if(!name||!name.trim()){
        throw new ApiError(400,'Нужно имя гостя')
    }
    if(!phone||phoneKey(phone).length<7){
        throw new ApiError(400,'Неверный телефон')
    }
    if(type==='delivery'&&(!address||!address.trim())){
        throw new ApiError(400,'Нужен адрес')
    }
}

function checkMinOrder(order:Order,zoneId:number){
    const zone=findZone(zoneId)
    if(order.subtotal<zone.minOrder){
        throw new ApiError(400,'Минимальный заказ для зоны «'+zone.name+'»: '+zone.minOrder)
    }
    return zone
}

function cancelDeliveryOrder(order:Order){
    order.lines=order.lines.filter(item=>item.packageNo!==null)
    for(const line of order.lines){
        if(!line.deleted){
            line.deleted=true
            line.deleteReasonId=2
        }
    }
    order.deliveryFee=0
    recount(order,false)
    order.payments=[]
    order.status='closed'
    order.closedAt=new Date().toISOString()
}

function payTypeOf(kind:DeliveryPayKind){
    if(kind==='cash'){
        return 1
    }
    if(kind==='online'){
        return 3
    }
    return 2
}

function commitDelivery(db:Db,record:DeliveryRecord,kitchen:boolean,stock:boolean){
    save(db)
    notify({type:'delivery',id:record.id})
    notify({type:'order',id:record.orderId})
    if(kitchen){
        notify({type:'kitchen'})
    }
    if(stock){
        notifyStock()
    }
}

function checkProduct(data:ProductInput){
    if(!data.name||!data.name.trim()){
        throw new ApiError(400,'Нужно название товара')
    }
    if(!['кг','л','шт'].includes(data.unit)){
        throw new ApiError(400,'Неверная единица')
    }
    if(!(data.minStock>=0)||!(data.cost>=0)){
        throw new ApiError(400,'Неверные числа')
    }
}

function pick<T>(value:T|undefined,fallback:T):T{
    if(value===undefined){
        return fallback
    }
    return value
}

function applyDeliveryUpdate(db:Db,record:DeliveryRecord,order:Order,data:DeliveryUpdate){
    const name=pick(data.customerName,record.customerName)
    const phone=pick(data.phone,record.phone)
    let address=pick(data.address,record.address)
    if(data.addressId!==undefined&&data.addressId!==null){
        address=resolveAddress(db,phone,undefined,data.addressId)
    }
    checkContact(name,phone,address,record.type)
    if(record.type==='delivery'&&data.zoneId!==undefined&&data.zoneId!==record.zoneId){
        const zone=checkMinOrder(order,data.zoneId)
        order.deliveryFee=zone.fee
        record.zoneId=zone.id
        recount(order)
    }
    if(data.payKind!==undefined){
        if(!['cash','card','online'].includes(data.payKind)){
            throw new ApiError(400,'Неверный способ оплаты')
        }
        record.payKind=data.payKind
    }
    if(data.changeFrom!==undefined){
        record.changeFrom=data.changeFrom
    }
    if(record.payKind!=='cash'){
        record.changeFrom=null
    }
    if(data.comment!==undefined){
        record.comment=data.comment
    }
    if(data.desiredAt!==undefined){
        record.desiredAt=data.desiredAt
    }
    const customer=upsertCustomer(db,name.trim(),phone,address.trim())
    record.customerId=customer.id
    record.customerName=customer.name
    record.phone=phone
    record.address=address.trim()
}

function deliveryTotals(db:Db,query:PeriodQuery){
    let count=0
    let revenue=0
    let fees=0
    let minutes=0
    let cancelled=0
    for(const record of db.deliveries){
        if(!inPeriod(record.createdAt,query)){
            continue
        }
        if(record.status==='cancelled'){
            cancelled++
        }
        if(record.status!=='cancelled'&&record.deliveredAt){
            const order=db.orders.find(item=>item.id===record.orderId)
            if(order&&!order.voided){
                count++
                revenue+=order.total
                fees+=order.deliveryFee
                minutes+=(new Date(record.deliveredAt).getTime()-new Date(record.createdAt).getTime())/60000
            }
        }
    }
    let avgCheck=0
    let avgMinutes=0
    if(count){
        avgCheck=round(revenue/count)
        avgMinutes=Math.round(minutes/count)
    }
    return {count,revenue:round(revenue),fees:round(fees),avgCheck,avgMinutes,cancelled}
}

function closeGeneral(){
    requireRight('shift.closeGeneral')
    const db=load()
    const shift=requireShift(db)
    const orders=db.orders.filter(item=>item.shiftId===shift.id)
    const prechecked=orders.filter(item=>item.status==='precheck')
    if(prechecked.length){
        throw new ApiError(409,'Есть заказы с пречеком ('+prechecked.length+'). Оплатите их или отмените пречек')
    }
    const open=orders.filter(item=>item.status==='open')
    if(open.length&&!hasRight('shift.closeWithOpen')){
        throw new ApiError(409,'Есть открытые заказы ('+open.length+'). Закройте их или перенесите в следующую смену')
    }
    const now=new Date().toISOString()
    for(const cash of db.cashShifts){
        if(cash.status==='open'){
            cash.status='closed'
            cash.closedAt=now
            cash.closedBy=currentUserId()
            db.zReports.push(buildShiftReport(db,shift,'Z',cash))
        }
    }
    shift.status='closed'
    shift.closedAt=now
    shift.closedBy=currentUserId()
    const report=buildShiftReport(db,shift,'general')
    report.movedOrders=open.length
    db.generalReports.push(report)
    if(open.length){
        const next=createShift(db)
        for(const order of open){
            order.shiftId=next.id
        }
    }
    save(db)
    notify({type:'shift'})
    for(const order of open){
        notify({type:'order',id:order.id})
    }
    return copy(report)
}

function startOfToday(){
    const date=new Date()
    date.setHours(0,0,0,0)
    return date.toISOString()
}

export function createMockApi():Api{
    return {
        async login(pin){
            await wait()
            const found=employees.find(item=>item.pin===pin)
            if(!found){
                throw new ApiError(401,'Неверный PIN')
            }
            if(!found.active){
                throw new ApiError(401,'Сотрудник отключён')
            }
            const employee={id:found.id,name:found.name,role:found.role,rights:found.rights.slice(),stationId:found.stationId}
            return {token:'mock-'+found.id+'-'+Date.now(),employee}
        },
        async getHalls(){
            await wait()
            return copy(halls)
        },
        async getMenu(){
            await wait()
            return {categories:copy(categories),dishes:copy(dishes),modifierGroups:copy(modifierGroups)}
        },
        async getDeleteReasons(){
            await wait()
            return copy(deleteReasons)
        },
        async getPayTypes(){
            await wait()
            return copy(payTypes)
        },
        async getDiscounts(){
            await wait()
            return copy(discounts)
        },
        async getOpenOrders(){
            await wait()
            const db=load()
            return copy(db.orders.filter(item=>item.status!=='closed'))
        },
        async getOrder(id){
            await wait()
            return copy(findOrder(load(),id))
        },
        async createOrder(data){
            await wait()
            const db=load()
            let dining:Dining='inside'
            if(data.dining==='takeaway'){
                dining='takeaway'
            }
            if(data.tableId===null){
                if(dining!=='takeaway'){
                    throw new ApiError(400,'Без стола можно только «С собой»')
                }
            }else if(!findTable(data.tableId)){
                throw new ApiError(404,'Стол не найден')
            }
            const opened=!openShiftOf(db)
            const shift=ensureShift(db)
            const order=newOrder(db,data.tableId,data.guests,currentUserId(),shift.id)
            order.dining=dining
            commit(db,order,false)
            if(opened){
                notify({type:'shift'})
            }
            return copy(order)
        },
        async addLine(orderId,data){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=makeLine(db,data)
            const stopped=reservePortions([line])
            order.lines.push(line)
            recount(order)
            commit(db,order,false)
            if(stopped){
                commitStop()
            }
            return copy(order)
        },
        async updateLine(orderId,lineId,data){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=findLine(order,lineId)
            if(line.packageNo!==null||line.deleted){
                throw new ApiError(409,'Отправленную строку нельзя менять')
            }
            if(data.qty!==undefined){
                if(data.qty<=0){
                    throw new ApiError(400,'Неверное количество')
                }
                const dish=dishes.find(item=>item.id===line.dishId)
                if(dish&&!dish.byWeight&&!Number.isInteger(data.qty)){
                    throw new ApiError(400,'Дробное количество только для весовых блюд')
                }
                line.qty=data.qty
            }
            if(data.modifiers){
                const dish=dishes.find(item=>item.id===line.dishId)
                if(!dish){
                    throw new ApiError(404,'Блюдо не найдено')
                }
                line.modifiers=buildModifiers(dish,data.modifiers)
            }
            if(data.course!==undefined){
                checkCourse(data.course)
                line.course=data.course
            }
            recount(order)
            commit(db,order,false)
            return copy(order)
        },
        async deleteLine(orderId,lineId,reasonId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=findLine(order,lineId)
            let kitchen=false
            let returned=false
            if(line.packageNo===null){
                order.lines.splice(order.lines.indexOf(line),1)
                returned=returnPortions(line)
            }else{
                if(!deleteReasons.find(item=>item.id===reasonId)){
                    throw new ApiError(400,'Нужна причина удаления')
                }
                line.deleted=true
                line.deleteReasonId=reasonId
                kitchen=true
            }
            recount(order)
            commit(db,order,kitchen)
            if(returned){
                commitStop()
            }
            return copy(order)
        },
        async sendOrder(orderId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            if(!sendLines(db,order)){
                return copy(order)
            }
            commit(db,order,true)
            return copy(order)
        },
        async serveCourse(orderId,course){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ закрыт')
            }
            checkCourse(course)
            if(!order.lines.some(item=>item.course===course&&item.packageNo!==null&&!item.deleted)){
                throw new ApiError(409,'В курсе нет отправленных блюд')
            }
            if(!order.calledCourses.includes(course)){
                order.calledCourses.push(course)
                order.calledCourses.sort((a,b)=>a-b)
            }
            commit(db,order,true)
            return copy(order)
        },
        async applyDiscount(orderId,discountId,managerPin,lineId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const discount=discounts.find(item=>item.id===discountId)
            if(!discount){
                throw new ApiError(404,'Скидка не найдена')
            }
            let appliedBy=currentUserId()
            if(!hasRight('discount.apply')){
                const manager=employees.find(item=>item.pin===managerPin)
                if(!manager||!manager.rights.includes('discount.apply')){
                    throw new ApiError(403,'Нужно подтверждение менеджера')
                }
                appliedBy=manager.id
            }
            const applied:AppliedDiscount={discountId:discount.id,name:discount.name,kind:discount.kind,value:discount.value,appliedBy}
            const line=adjustTarget(order,lineId)
            if(line){
                line.discount=applied
            }else{
                order.discount=applied
            }
            recount(order)
            commit(db,order,false)
            return copy(order)
        },
        async removeDiscount(orderId,lineId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=adjustTarget(order,lineId)
            if(line){
                line.discount=null
            }else{
                order.discount=null
            }
            recount(order)
            commit(db,order,false)
            return copy(order)
        },
        async getMarkups(){
            await wait()
            return copy(markups)
        },
        async applyMarkup(orderId,markupId,managerPin,lineId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const markup=markups.find(item=>item.id===markupId)
            if(!markup){
                throw new ApiError(404,'Наценка не найдена')
            }
            let appliedBy=currentUserId()
            if(!hasRight('markup.apply')){
                const manager=employees.find(item=>item.pin===managerPin)
                if(!manager||!manager.rights.includes('markup.apply')){
                    throw new ApiError(403,'Нужно подтверждение менеджера')
                }
                appliedBy=manager.id
            }
            const applied:AppliedMarkup={markupId:markup.id,name:markup.name,kind:markup.kind,value:markup.value,appliedBy}
            const line=adjustTarget(order,lineId)
            if(line){
                line.markup=applied
            }else{
                order.markup=applied
            }
            recount(order)
            commit(db,order,false)
            return copy(order)
        },
        async removeMarkup(orderId,lineId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=adjustTarget(order,lineId)
            if(line){
                line.markup=null
            }else{
                order.markup=null
            }
            recount(order)
            commit(db,order,false)
            return copy(order)
        },
        async updateOrder(orderId,data:OrderUpdate){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ закрыт')
            }
            let kitchen=false
            if(data.tableId!==undefined&&data.tableId!==order.tableId){
                requireRight('order.move')
                if(order.type==='delivery'){
                    throw new ApiError(409,'У заказа доставки нет стола')
                }
                if(!findTable(data.tableId)){
                    throw new ApiError(404,'Стол не найден')
                }
                order.tableId=data.tableId
                if(order.dining==='takeaway'){
                    order.dining='inside'
                }
                kitchen=true
            }
            if(data.dining!==undefined){
                if(!['inside','takeaway','delivery'].includes(data.dining)){
                    throw new ApiError(400,'Неверный способ обслуживания')
                }
                if(order.type==='delivery'&&data.dining!=='delivery'){
                    throw new ApiError(409,'У доставки способ обслуживания не меняется')
                }
                if(data.dining==='takeaway'&&order.tableId!==null){
                    throw new ApiError(409,'Заказ за столом не может быть с собой')
                }
                if(data.dining==='inside'&&order.tableId===null){
                    throw new ApiError(409,'Для «В зале» выберите стол')
                }
                order.dining=data.dining
            }
            if(data.guests!==undefined){
                if(!Number.isInteger(data.guests)||data.guests<1){
                    throw new ApiError(400,'Неверное число гостей')
                }
                order.guests=data.guests
            }
            if(data.waiterId!==undefined&&data.waiterId!==order.waiterId){
                requireRight('order.any')
                const waiter=employees.find(item=>item.id===data.waiterId&&item.rights.includes('order.create'))
                if(!waiter){
                    throw new ApiError(404,'Официант не найден')
                }
                order.waiterId=waiter.id
            }
            commit(db,order,kitchen)
            return copy(order)
        },
        async setLineSeat(orderId,lineId,seat){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            const line=findLine(order,lineId)
            if(line.deleted){
                throw new ApiError(409,'Строка удалена')
            }
            checkSeat(seat)
            line.seat=seat
            if(seat>order.guests){
                order.guests=seat
            }
            commit(db,order,false)
            return copy(order)
        },
        async splitBySeats(orderId,seats){
            await wait()
            requireRight('order.split')
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            if(order.type==='delivery'){
                throw new ApiError(409,'Заказ доставки не делится')
            }
            if(!seats.length){
                throw new ApiError(400,'Не выбраны места')
            }
            const moved=order.lines.filter(item=>!item.deleted&&seats.includes(item.seat))
            if(!moved.length){
                throw new ApiError(409,'На выбранных местах нет блюд')
            }
            if(!order.lines.some(item=>!item.deleted&&!seats.includes(item.seat))){
                throw new ApiError(409,'Нельзя перенести все места, перенесите заказ')
            }
            order.lines=order.lines.filter(item=>!moved.includes(item))
            const target=newOrder(db,order.tableId,1,order.waiterId,order.shiftId)
            resetSeats(moved)
            target.lines=moved
            target.calledCourses=order.calledCourses.slice()
            for(const line of moved){
                if(line.packageNo!==null){
                    const key=packageKey(order.id,line.packageNo)
                    if(db.sentAt[key]){
                        db.sentAt[packageKey(target.id,line.packageNo)]=db.sentAt[key]
                    }
                }
            }
            recount(order)
            recount(target)
            save(db)
            notify({type:'order',id:order.id})
            notify({type:'order',id:target.id})
            notify({type:'kitchen'})
            return {from:copy(order),to:copy(target)}
        },
        async getOrderDocuments(orderId){
            await wait()
            const db=load()
            findOrder(db,orderId)
            return copy(db.documents.filter(item=>item.orderId===orderId))
        },
        async splitOrder(orderId,items){
            await wait()
            requireRight('order.split')
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            if(order.type==='delivery'){
                throw new ApiError(409,'Заказ доставки не делится')
            }
            if(!items.length){
                throw new ApiError(400,'Не выбраны блюда')
            }
            const moved:OrderLine[]=[]
            for(const item of items){
                const line=findLine(order,item.lineId)
                if(line.deleted){
                    throw new ApiError(409,'Строка удалена')
                }
                if(item.qty<=0||item.qty>line.qty){
                    throw new ApiError(400,'Неверное количество')
                }
                if(item.qty===line.qty){
                    order.lines.splice(order.lines.indexOf(line),1)
                    moved.push(line)
                }else{
                    const part:OrderLine=copy(line)
                    part.id=db.nextLineId
                    part.qty=item.qty
                    db.nextLineId++
                    line.qty=round(line.qty-item.qty)
                    moved.push(part)
                }
            }
            if(!order.lines.some(item=>!item.deleted)){
                throw new ApiError(409,'Нельзя перенести все блюда, перенесите заказ')
            }
            const target=newOrder(db,order.tableId,1,order.waiterId,order.shiftId)
            resetSeats(moved)
            target.lines=moved
            target.calledCourses=order.calledCourses.slice()
            for(const line of moved){
                if(line.packageNo!==null){
                    const key=packageKey(order.id,line.packageNo)
                    if(db.sentAt[key]){
                        db.sentAt[packageKey(target.id,line.packageNo)]=db.sentAt[key]
                    }
                }
            }
            recount(order)
            recount(target)
            save(db)
            notify({type:'order',id:order.id})
            notify({type:'order',id:target.id})
            notify({type:'kitchen'})
            return {from:copy(order),to:copy(target)}
        },
        async moveOrder(orderId,tableId){
            await wait()
            requireRight('order.move')
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ закрыт')
            }
            if(order.type==='delivery'){
                throw new ApiError(409,'Заказ доставки нельзя пересадить')
            }
            if(!findTable(tableId)){
                throw new ApiError(404,'Стол не найден')
            }
            order.tableId=tableId
            commit(db,order,true)
            return copy(order)
        },
        async precheck(orderId,bySeat){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            assertEditable(order)
            if(order.lines.some(item=>item.packageNo===null&&!item.deleted)){
                throw new ApiError(409,'Есть неотправленные блюда')
            }
            order.status='precheck'
            const live=order.lines.filter(item=>!item.deleted)
            if(bySeat){
                for(const seat of seatsOf(order)){
                    const lines=live.filter(item=>item.seat===seat)
                    addDocument(db,order,'precheck',lines,linesAmount(lines),null,seat)
                }
            }else{
                addDocument(db,order,'precheck',live,order.total,null,null)
            }
            commit(db,order,false)
            return copy(order)
        },
        async cancelPrecheck(orderId,reasonId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status!=='precheck'){
                throw new ApiError(409,'Пречек не напечатан')
            }
            if(!deleteReasons.find(item=>item.id===reasonId)){
                throw new ApiError(400,'Нужна причина отмены')
            }
            order.status='open'
            addDocument(db,order,'precheckCancel',order.lines.filter(item=>!item.deleted),order.total,null,null)
            commit(db,order,false)
            return copy(order)
        },
        async pay(orderId,payments){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ уже закрыт')
            }
            checkPayments(order,payments)
            const kitchen=sendLines(db,order)
            const stock=closeOrder(db,order,payments)
            addDocument(db,order,'receipt',order.lines.filter(item=>!item.deleted),order.total,null,null)
            commit(db,order,kitchen)
            notify({type:'shift'})
            if(stock){
                notifyStock()
            }
            return copy(order)
        },
        async prepay(orderId,payments){
            await wait()
            requireRight('pay')
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ уже закрыт')
            }
            let sum=0
            for(const payment of payments){
                const type=payTypes.find(item=>item.id===payment.payTypeId)
                if(!type||!(payment.amount>0)){
                    throw new ApiError(400,'Неверный платёж')
                }
                sum+=payment.amount
            }
            if(!(sum>0)){
                throw new ApiError(400,'Введите сумму предоплаты')
            }
            if(round(sum)>dueOf(order)){
                throw new ApiError(400,'Предоплата больше суммы заказа')
            }
            let list:Payment[]=[]
            if(order.prepaid){
                list=order.prepaid
            }
            order.prepaid=list.concat(copy(payments))
            addDocument(db,order,'prepay',order.lines.filter(item=>!item.deleted),round(sum),null,null)
            commit(db,order,false)
            notify({type:'shift'})
            return copy(order)
        },
        async getPrinters(){
            await wait()
            return copy(printers)
        },
        async printDocument(printerId,document){
            await wait()
            const printer=printers.find(item=>item.id===printerId)
            if(!printer){
                throw new ApiError(404,'Принтер не найден')
            }
            if(!printer.active){
                throw new ApiError(503,'Принтер «'+printer.name+'» не отвечает')
            }
            if(!document||!document.title){
                throw new ApiError(400,'Нечего печатать')
            }
            const result:PrintResult={printerId:printer.id,printerName:printer.name}
            return result
        },
        async getTaxes(){
            await wait()
            return copy(taxes)
        },
        async refundOrder(orderId,items,reasonId,managerPin){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status!=='closed'){
                throw new ApiError(409,'Чек ещё не оплачен')
            }
            if(order.voided){
                throw new ApiError(409,'Чек аннулирован')
            }
            const reason=deleteReasons.find(item=>item.id===reasonId)
            if(!reason){
                throw new ApiError(400,'Нужна причина возврата')
            }
            let by=currentUserId()
            if(!hasRight('order.void')){
                const manager=employees.find(item=>item.pin===managerPin)
                if(!manager||!manager.rights.includes('order.void')){
                    throw new ApiError(403,'Нужно подтверждение менеджера')
                }
                by=manager.id
            }
            if(!items||!items.length){
                throw new ApiError(400,'Выберите блюда для возврата')
            }
            const goods=round(order.total-order.deliveryFee)
            let factor=1
            if(order.subtotal>0){
                factor=goods/order.subtotal
            }
            const lines:RefundLine[]=[]
            const back:OrderLine[]=[]
            let amount=0
            for(const item of items){
                const line=order.lines.find(entry=>entry.id===item.lineId&&!entry.deleted)
                if(!line){
                    throw new ApiError(404,'Строка не найдена')
                }
                const left=round3(line.qty-refundedQty(order,line.id))
                if(!(item.qty>0)||item.qty>left){
                    throw new ApiError(400,'Можно вернуть не больше '+left+': '+line.name)
                }
                const sum=round(lineAmount(line)/line.qty*item.qty*factor)
                amount+=sum
                lines.push({lineId:line.id,name:line.name,qty:item.qty,amount:sum})
                const copyLine={...line,qty:item.qty}
                back.push(copyLine)
                returnPortions(copyLine)
            }
            amount=round(amount)
            const left=round(order.total-refundOf(order))
            if(amount>left){
                amount=left
            }
            let cashType=payTypes.find(item=>item.kind==='cash')
            if(!cashType){
                cashType=payTypes[0]
            }
            const payments:Payment[]=[]
            if(cashType){
                payments.push({payTypeId:cashType.id,amount})
            }
            let list:OrderRefund[]=[]
            if(order.refunds){
                list=order.refunds
            }
            const refund:OrderRefund={id:list.length+1,at:new Date().toISOString(),by,byName:employeeName(by),reasonId:reason.id,reason:reason.name,lines,amount,payments}
            order.refunds=list.concat([refund])
            const stock=writeRefundStock(db,order,back)
            const docLines=back.map(item=>({...item}))
            addDocument(db,order,'refund',docLines,-amount,null,null)
            const last=db.documents[db.documents.length-1]
            if(last){
                last.payments=copy(payments)
            }
            commit(db,order,false)
            commitStop()
            notify({type:'shift'})
            if(stock){
                notifyStock()
            }
            return copy(order)
        },
        async cancelOrder(orderId,reasonId){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status==='closed'){
                throw new ApiError(409,'Заказ уже закрыт')
            }
            if(order.type==='delivery'){
                throw new ApiError(409,'Доставку отменяют в разделе «Доставка»')
            }
            if(order.status==='precheck'){
                throw new ApiError(409,'Сначала отмените пречек')
            }
            if(order.prepaid&&order.prepaid.length){
                throw new ApiError(409,'По заказу есть предоплата, его нужно оплатить')
            }
            const lines=order.lines.filter(item=>!item.deleted)
            const printed=lines.some(item=>item.packageNo!==null)
            if(lines.length){
                const reason=deleteReasons.find(item=>item.id===reasonId)
                if(!reason){
                    throw new ApiError(400,'Нужна причина удаления')
                }
            }
            let stopped=false
            for(const line of lines){
                line.deleted=true
                line.deleteReasonId=reasonId
                if(line.packageNo===null){
                    if(returnPortions(line)){
                        stopped=true
                    }
                }
            }
            recount(order,false)
            order.payments=[]
            order.status='closed'
            order.cancelled=true
            order.closedAt=new Date().toISOString()
            commit(db,order,printed)
            notify({type:'shift'})
            if(stopped){
                commitStop()
            }
            return copy(order)
        },
        async getClosedOrders(){
            await wait()
            const db=load()
            const shift=db.shifts.find(item=>item.status==='open')
            if(!shift){
                return []
            }
            const list=db.orders.filter(item=>item.status==='closed'&&!item.cancelled&&item.shiftId===shift.id)
            list.sort((a,b)=>String(b.closedAt).localeCompare(String(a.closedAt)))
            return copy(list)
        },
        async voidOrder(orderId,reasonId,managerPin){
            await wait()
            const db=load()
            const order=findOrder(db,orderId)
            if(order.status!=='closed'){
                throw new ApiError(409,'Чек ещё не оплачен')
            }
            if(order.voided){
                throw new ApiError(409,'Чек уже аннулирован')
            }
            if(order.refunds&&order.refunds.length){
                throw new ApiError(409,'По чеку уже был возврат, оформите возврат остального')
            }
            const shift=db.shifts.find(item=>item.id===order.shiftId)
            if(!shift||shift.status!=='open'){
                throw new ApiError(409,'Смена чека закрыта, аннулировать нельзя')
            }
            const cash=db.cashShifts.find(item=>item.id===order.cashShiftId)
            if(cash&&cash.status!=='open'){
                throw new ApiError(409,'Кассовая смена чека закрыта, аннулировать нельзя')
            }
            const reason=deleteReasons.find(item=>item.id===reasonId)
            if(!reason){
                throw new ApiError(400,'Нужна причина аннулирования')
            }
            let by=currentUserId()
            if(!hasRight('order.void')){
                const manager=employees.find(item=>item.pin===managerPin)
                if(!manager||!manager.rights.includes('order.void')){
                    throw new ApiError(403,'Нужно подтверждение менеджера')
                }
                by=manager.id
            }
            const lines=order.lines.filter(item=>!item.deleted)
            for(const line of lines){
                returnPortions(line)
            }
            let stock=false
            for(const doc of db.stockDocs){
                if(doc.kind==='sale'&&doc.orderId===order.id&&doc.status==='posted'){
                    doc.status='draft'
                    doc.postedAt=null
                    doc.comment=doc.comment+', чек аннулирован'
                    stock=true
                }
            }
            order.voided={at:new Date().toISOString(),by,byName:employeeName(by),reasonId:reason.id,reason:reason.name,amount:order.total}
            addDocument(db,order,'void',lines,-order.total,null,null)
            commit(db,order,false)
            commitStop()
            notify({type:'shift'})
            if(stock){
                notifyStock()
            }
            return copy(order)
        },
        async getKitchenQueue(stationId){
            await wait()
            const db=load()
            const tickets:KitchenTicket[]=[]
            for(const order of db.orders){
                if(order.voided||(order.type==='delivery'&&order.status==='closed')){
                    continue
                }
                const groups:Record<number,OrderLine[]>={}
                for(const line of stationLines(order.lines,stationId)){
                    if(line.packageNo!==null&&!line.deleted&&line.kitchenState!=='taken'&&line.kitchenState!=='new'){
                        if(!groups[line.packageNo]){
                            groups[line.packageNo]=[]
                        }
                        groups[line.packageNo]!.push(line)
                    }
                }
                for(const key of Object.keys(groups)){
                    const packageNo=Number(key)
                    tickets.push(buildTicket(db,order,packageNo,groups[packageNo]!,stationId))
                }
            }
            tickets.sort((a,b)=>a.sentAt.localeCompare(b.sentAt))
            return tickets
        },
        async setLineKitchenState(lineId,state){
            await wait()
            const db=load()
            for(const order of db.orders){
                const line=order.lines.find(item=>item.id===lineId)
                if(line){
                    if(line.packageNo===null||line.deleted){
                        throw new ApiError(409,'Строка не на кухне')
                    }
                    line.kitchenState=state
                    const packageNo=line.packageNo
                    const lines=order.lines.filter(item=>item.packageNo===packageNo&&!item.deleted)
                    commit(db,order,true)
                    return buildTicket(db,order,packageNo,lines)
                }
            }
            throw new ApiError(404,'Строка не найдена')
        },
        async getCurrentShift(){
            await wait()
            const shift=openShiftOf(load())
            if(!shift){
                return null
            }
            return copy(shift)
        },
        async openShift(startCash){
            await wait()
            if(!hasRight('shift.manage')&&!hasRight('shift.closeGeneral')){
                throw new ApiError(403,'Нет права: shift.manage')
            }
            const db=load()
            if(openShiftOf(db)){
                throw new ApiError(409,'Смена уже открыта')
            }
            let amount=0
            if(startCash!==undefined&&startCash!==null){
                amount=Number(startCash)
            }
            if(!(amount>=0)){
                throw new ApiError(400,'Неверная сумма')
            }
            const shift=createShift(db)
            if(amount>0){
                const cash=ensureCashShift(db)
                shift.cashMoves.push({id:db.nextMoveId,kind:'in',amount,comment:'Начальная сумма',at:new Date().toISOString(),by:currentUserId(),cashShiftId:cash.id})
                db.nextMoveId++
            }
            save(db)
            notify({type:'shift'})
            return copy(shift)
        },
        async getCashShift(){
            await wait()
            const cash=openCashOf(load())
            if(!cash){
                return null
            }
            return copy(cash)
        },
        async cashMove(kind,amount,comment){
            await wait()
            requireRight('shift.manage')
            const db=load()
            if(!(amount>0)){
                throw new ApiError(400,'Неверная сумма')
            }
            const shift=ensureShift(db)
            if(kind==='out'){
                const report=buildShiftReport(db,shift,'X')
                if(amount>report.cashInDrawer){
                    throw new ApiError(409,'В кассе недостаточно наличных')
                }
            }
            const cash=ensureCashShift(db)
            shift.cashMoves.push({id:db.nextMoveId,kind,amount,comment,at:new Date().toISOString(),by:currentUserId(),cashShiftId:cash.id})
            db.nextMoveId++
            save(db)
            notify({type:'shift'})
            return copy(shift)
        },
        async getXReport(){
            await wait()
            requireRight('reports')
            const db=load()
            return buildShiftReport(db,requireShift(db),'X')
        },
        async closeCashShift(){
            await wait()
            requireRight('shift.closeCash')
            const db=load()
            const cash=openCashOf(db)
            if(!cash){
                throw new ApiError(409,'Кассовая смена не открыта')
            }
            const shift=db.shifts.find(item=>item.id===cash.shiftId)
            if(!shift){
                throw new ApiError(404,'Общая смена не найдена')
            }
            cash.status='closed'
            cash.closedAt=new Date().toISOString()
            cash.closedBy=currentUserId()
            const report=buildShiftReport(db,shift,'Z',cash)
            db.zReports.push(report)
            save(db)
            notify({type:'shift'})
            return copy(report)
        },
        async closeGeneralShift(){
            await wait()
            return closeGeneral()
        },
        async closeShift(){
            await wait()
            return closeGeneral()
        },
        async getGeneralReports(){
            await wait()
            requireRight('reports')
            const db=load()
            return copy(db.generalReports.slice().reverse())
        },
        async getZReports(){
            await wait()
            requireRight('reports')
            const db=load()
            return copy(db.zReports.slice().reverse())
        },
        async getExpenseCategories(){
            await wait()
            return expenseCategories.slice()
        },
        async getExpenses(query){
            await wait()
            requireRight('expenses')
            checkPeriod(query)
            const list=load().expenses.filter(item=>inPeriod(item.date,query))
            list.sort((a,b)=>b.date.localeCompare(a.date))
            return copy(list)
        },
        async createExpense(data){
            await wait()
            requireRight('expenses')
            if(!data.category){
                throw new ApiError(400,'Нужна категория')
            }
            if(!(data.amount>0)){
                throw new ApiError(400,'Неверная сумма')
            }
            if(!data.date){
                throw new ApiError(400,'Нужна дата')
            }
            const db=load()
            const expense:Expense={id:db.nextExpenseId,category:data.category,amount:round(data.amount),comment:data.comment,date:data.date,createdBy:currentUserId()}
            db.nextExpenseId++
            db.expenses.push(expense)
            save(db)
            notify({type:'expense'})
            return copy(expense)
        },
        async deleteExpense(id){
            await wait()
            requireRight('expenses')
            const db=load()
            const index=db.expenses.findIndex(item=>item.id===id)
            if(index===-1){
                throw new ApiError(404,'Расход не найден')
            }
            db.expenses.splice(index,1)
            save(db)
            notify({type:'expense'})
        },
        async getPeriodReport(query){
            await wait()
            requireRight('reports')
            checkPeriod(query)
            const db=load()
            const cancelledIds=db.deliveries.filter(item=>item.status==='cancelled').map(item=>item.orderId)
            const closed=db.orders.filter(item=>item.status==='closed'&&!item.voided&&!item.cancelled&&item.closedAt&&inPeriod(item.closedAt,query)&&!cancelledIds.includes(item.id))
            const voidedInPeriod=db.orders.filter(item=>item.status==='closed'&&item.voided&&inPeriod(item.voided.at,query))
            const dishTotals:DishTotal[]=[]
            const byHour:HourTotal[]=[]
            for(let hour=0;hour<24;hour++){
                byHour.push({hour,orders:0,amount:0})
            }
            const byPayType:PayTypeTotal[]=[]
            const byDay=buildDays(query)
            let revenue=0
            let discountSum=0
            for(const order of closed){
                const back=refundOf(order)
                revenue+=order.total-back
                const day=dayOf(byDay,String(order.closedAt))
                day.orders++
                day.revenue=round(day.revenue+order.total-back)
                discountSum+=order.discountAmount
                const hour=byHour[new Date(String(order.closedAt)).getHours()]!
                hour.orders++
                hour.amount=round(hour.amount+order.total)
                for(const entry of paidByType(order)){
                    addTotal(byPayType,entry.payTypeId,entry.amount)
                }
                for(const line of order.lines){
                    if(!line.deleted){
                        let entry=dishTotals.find(item=>item.dishId===line.dishId)
                        if(!entry){
                            entry={dishId:line.dishId,name:line.name,qty:0,amount:0}
                            dishTotals.push(entry)
                        }
                        entry.qty=round(entry.qty+line.qty)
                        entry.amount=round(entry.amount+lineAmount(line))
                    }
                }
            }
            dishTotals.sort((a,b)=>b.amount-a.amount)
            const expensesByCategory:CategoryTotal[]=[]
            let expenseSum=0
            for(const expense of db.expenses){
                if(inPeriod(expense.date,query)){
                    expenseSum+=expense.amount
                    const day=dayOf(byDay,expense.date)
                    day.expenses=round(day.expenses+expense.amount)
                    let entry=expensesByCategory.find(item=>item.category===expense.category)
                    if(!entry){
                        entry={category:expense.category,amount:0}
                        expensesByCategory.push(entry)
                    }
                    entry.amount=round(entry.amount+expense.amount)
                }
            }
            expensesByCategory.sort((a,b)=>b.amount-a.amount)
            for(const day of byDay){
                day.profit=round(day.revenue-day.expenses)
            }
            byDay.sort((a,b)=>b.date.localeCompare(a.date))
            let avgCheck=0
            if(closed.length){
                avgCheck=round(revenue/closed.length)
            }
            return {
                from:query.from,
                to:query.to,
                orders:closed.length,
                revenue:round(revenue),
                avgCheck,
                discounts:round(discountSum),
                voids:voidedInPeriod.length,
                voidsAmount:round(voidedInPeriod.reduce((acc,item)=>acc+item.total,0)),
                expenses:round(expenseSum),
                profit:round(revenue-expenseSum),
                topDishes:dishTotals.slice(0,10),
                byHour,
                byPayType,
                expensesByCategory,
                byDay,
                delivery:deliveryTotals(db,query)
            }
        },
        async getProducts(){
            await wait()
            requireRight('warehouse.view')
            return copy(load().products)
        },
        async createProduct(data){
            await wait()
            requireRight('warehouse.edit')
            checkProduct(data)
            const db=load()
            const product:Product={id:db.nextProductId,name:data.name.trim(),unit:data.unit,category:data.category,minStock:data.minStock,cost:round(data.cost)}
            db.nextProductId++
            db.products.push(product)
            save(db)
            notifyStock()
            return copy(product)
        },
        async updateProduct(id,data){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const product=findProduct(db,id)
            const next={...product,...data}
            checkProduct(next)
            product.name=next.name.trim()
            product.unit=next.unit
            product.category=next.category
            product.minStock=next.minStock
            product.cost=round(next.cost)
            save(db)
            notifyStock()
            return copy(product)
        },
        async getWarehouses(){
            await wait()
            return copy(warehouses)
        },
        async getSuppliers(){
            await wait()
            requireRight('warehouse.view')
            return copy(load().suppliers)
        },
        async createSupplier(data){
            await wait()
            requireRight('warehouse.edit')
            if(!data.name||!data.name.trim()){
                throw new ApiError(400,'Нужно название поставщика')
            }
            const db=load()
            const supplier:Supplier={id:db.nextSupplierId,name:data.name.trim(),phone:data.phone,inn:data.inn}
            db.nextSupplierId++
            db.suppliers.push(supplier)
            save(db)
            notifyStock()
            return copy(supplier)
        },
        async getRecipes(){
            await wait()
            requireRight('warehouse.view')
            return copy(load().recipes)
        },
        async saveRecipe(dishId,items){
            await wait()
            requireRight('warehouse.edit')
            if(!dishes.find(item=>item.id===dishId)){
                throw new ApiError(404,'Блюдо не найдено')
            }
            const db=load()
            const clean:RecipeItem[]=[]
            for(const item of items){
                findProduct(db,item.productId)
                if(!(item.qty>0)){
                    throw new ApiError(400,'Неверное количество в техкарте')
                }
                if(clean.some(entry=>entry.productId===item.productId)){
                    throw new ApiError(400,'Товар повторяется в техкарте')
                }
                clean.push({productId:item.productId,qty:round3(item.qty)})
            }
            const recipe:Recipe={dishId,items:clean}
            db.recipes=db.recipes.filter(item=>item.dishId!==dishId)
            if(clean.length){
                db.recipes.push(recipe)
            }
            save(db)
            notifyStock()
            return copy(recipe)
        },
        async getStockDocs(query){
            await wait()
            requireRight('warehouse.view')
            checkPeriod(query)
            const list=load().stockDocs.filter(item=>inPeriod(item.date,query)&&(!query.kind||item.kind===query.kind))
            list.sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
            return copy(list)
        },
        async getStockDoc(id){
            await wait()
            requireRight('warehouse.view')
            return copy(findDoc(load(),id))
        },
        async createStockDoc(data){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const now=new Date().toISOString()
            const doc:StockDoc={id:db.nextDocId,number:db.nextDocNumber,kind:data.kind,status:'draft',date:data.date,warehouseId:data.warehouseId,toWarehouseId:null,supplierId:null,reason:'',comment:'',orderId:null,lines:[],amount:0,createdBy:currentUserId(),createdAt:now,postedAt:null}
            fillDoc(db,doc,data)
            db.nextDocId++
            db.nextDocNumber++
            db.stockDocs.push(doc)
            save(db)
            notifyStock()
            return copy(doc)
        },
        async updateStockDoc(id,data){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const doc=findDoc(db,id)
            if(doc.status!=='draft'){
                throw new ApiError(409,'Документ проведён, сначала отмените проведение')
            }
            fillDoc(db,doc,data)
            save(db)
            notifyStock()
            return copy(doc)
        },
        async deleteStockDoc(id){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const doc=findDoc(db,id)
            if(doc.status!=='draft'){
                throw new ApiError(409,'Удалить можно только черновик')
            }
            db.stockDocs.splice(db.stockDocs.indexOf(doc),1)
            save(db)
            notifyStock()
        },
        async postStockDoc(id){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const doc=findDoc(db,id)
            if(doc.status==='posted'){
                throw new ApiError(409,'Документ уже проведён')
            }
            postDoc(db,doc)
            save(db)
            notifyStock()
            return copy(doc)
        },
        async unpostStockDoc(id){
            await wait()
            requireRight('warehouse.edit')
            const db=load()
            const doc=findDoc(db,id)
            if(doc.status!=='posted'){
                throw new ApiError(409,'Документ не проведён')
            }
            if(doc.kind==='sale'||doc.kind==='refund'){
                throw new ApiError(409,'Списание продажи создаётся оплатой заказа')
            }
            checkUnpost(db,doc)
            doc.status='draft'
            doc.postedAt=null
            if(doc.kind==='receipt'){
                refreshCosts(db,doc)
            }
            if(doc.kind==='inventory'){
                for(const line of doc.lines){
                    line.expected=null
                }
                doc.amount=0
            }
            save(db)
            notifyStock()
            return copy(doc)
        },
        async getStock(warehouseId){
            await wait()
            requireRight('warehouse.view')
            if(warehouseId!==null){
                findWarehouse(warehouseId)
            }
            const db=load()
            const map=balanceMap(db)
            const result:StockBalance[]=[]
            for(const product of db.products){
                const qty=readBalance(map,product.id,warehouseId)
                result.push({productId:product.id,name:product.name,unit:product.unit,category:product.category,warehouseId,qty,cost:product.cost,amount:round(qty*product.cost)})
            }
            return result
        },
        async getLowStock(){
            await wait()
            requireRight('warehouse.view')
            const db=load()
            const map=balanceMap(db)
            const result:LowStockItem[]=[]
            for(const product of db.products){
                const qty=readBalance(map,product.id,null)
                if(qty<product.minStock){
                    result.push({productId:product.id,name:product.name,unit:product.unit,qty,minStock:product.minStock,shortage:round3(product.minStock-qty)})
                }
            }
            result.sort((a,b)=>a.qty/a.minStock-b.qty/b.minStock)
            return result
        },
        async getMovementReport(query){
            await wait()
            requireRight('warehouse.view')
            checkPeriod(query)
            const db=load()
            const product=findProduct(db,query.productId)
            let warehouseId:number|null=null
            if(query.warehouseId!==undefined&&query.warehouseId!==null){
                findWarehouse(query.warehouseId)
                warehouseId=query.warehouseId
            }
            let opening=0
            let incoming=0
            let outgoing=0
            const moves:MovementLine[]=[]
            for(const doc of sortedPosted(db)){
                if(doc.date>query.to){
                    continue
                }
                for(const effect of docEffects(doc)){
                    if(effect.productId!==product.id||(warehouseId!==null&&effect.warehouseId!==warehouseId)){
                        continue
                    }
                    if(doc.date<query.from){
                        opening+=effect.qty
                        continue
                    }
                    if(warehouseId===null&&doc.kind==='transfer'){
                        continue
                    }
                    if(effect.qty>0){
                        incoming+=effect.qty
                    }else{
                        outgoing-=effect.qty
                    }
                    moves.push({docId:doc.id,number:doc.number,kind:doc.kind,date:doc.date,warehouseId:effect.warehouseId,qty:effect.qty,balance:0})
                }
            }
            let balance=round3(opening)
            for(const move of moves){
                balance=round3(balance+move.qty)
                move.balance=balance
            }
            return {productId:product.id,name:product.name,unit:product.unit,warehouseId,from:query.from,to:query.to,opening:round3(opening),incoming:round3(incoming),outgoing:round3(outgoing),closing:balance,moves}
        },
        async getDeliveryCancelReasons(){
            await wait()
            return copy(deliveryCancelReasons)
        },
        async getDeliveryZones(){
            await wait()
            return copy(deliveryZones)
        },
        async getCouriers(){
            await wait()
            return employees.filter(item=>item.role==='courier'&&item.active).map(item=>({id:item.id,name:item.name,role:item.role,rights:item.rights.slice()}))
        },
        async findCustomers(text){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const digits=phoneKey(text)
            const lower=text.trim().toLowerCase()
            const found=db.customers.filter(item=>{
                if(digits.length>=3){
                    return phoneKey(item.phone).includes(digits)
                }
                return lower.length>0&&item.name.toLowerCase().includes(lower)
            })
            return found.slice(0,10).map(item=>customerView(db,item))
        },
        async findCustomerByPhone(phone){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            if(phoneKey(phone).length<7){
                throw new ApiError(400,'Неверный телефон')
            }
            const found=customerByPhone(db,phone)
            if(!found){
                return null
            }
            return customerView(db,found)
        },
        async getCustomerHistory(customerId){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const list=db.deliveries.filter(item=>item.customerId===customerId)
            list.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
            return list.map(item=>toDelivery(db,item))
        },
        async getDeliveries(query){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const list=db.deliveries.filter(item=>{
                if(query.active&&isFinal(item.status)){
                    return false
                }
                if(query.from&&item.createdAt<query.from){
                    return false
                }
                if(query.to&&item.createdAt>query.to){
                    return false
                }
                return true
            })
            list.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
            return list.map(item=>toDelivery(db,item))
        },
        async getDelivery(id){
            await wait()
            if(!hasRight('delivery.manage')){
                requireRight('delivery.courier')
            }
            const db=load()
            return toDelivery(db,findDelivery(db,id))
        },
        async createDelivery(data){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const opened=!openShiftOf(db)
            const shift=ensureShift(db)
            if(opened){
                notify({type:'shift'})
            }
            let type:DeliveryType='delivery'
            if(data.type==='pickup'){
                type='pickup'
            }
            const address=resolveAddress(db,data.phone,data.address,data.addressId)
            checkContact(data.customerName,data.phone,address,type)
            let zoneId=0
            let fee=0
            if(type==='delivery'){
                const zone=findZone(data.zoneId)
                zoneId=zone.id
                fee=zone.fee
            }
            if(!['cash','card','online'].includes(data.payKind)){
                throw new ApiError(400,'Неверный способ оплаты')
            }
            if(!data.lines||!data.lines.length){
                throw new ApiError(400,'Нет блюд в заказе')
            }
            const lines:OrderLine[]=[]
            for(const item of data.lines){
                lines.push(makeLine(db,item))
            }
            const stopped=reservePortions(lines)
            const order=newOrder(db,null,1,currentUserId(),shift.id)
            order.type='delivery'
            order.dining='delivery'
            order.lines=lines
            order.deliveryFee=fee
            recount(order)
            if(type==='delivery'){
                checkMinOrder(order,zoneId)
            }
            if(data.payKind==='cash'&&data.changeFrom!==null&&data.changeFrom<order.total){
                throw new ApiError(400,'Сдача с суммы меньше заказа')
            }
            let saved=address
            if(type==='pickup'){
                saved=''
            }
            const customer=upsertCustomer(db,data.customerName.trim(),data.phone,saved)
            if(data.useBonus&&data.useBonus>0){
                const card=customerView(db,customer)
                const amount=Math.floor(Math.min(data.useBonus,card.bonus,order.total*bonusShare))
                if(amount>0){
                    order.discount={discountId:0,name:'Бонусы гостя',kind:'fixed',value:amount,appliedBy:currentUserId()}
                    recount(order)
                }
            }
            const now=new Date().toISOString()
            let changeFrom:number|null=null
            if(data.payKind==='cash'){
                changeFrom=data.changeFrom
            }
            const record:DeliveryRecord={id:db.nextDeliveryId,number:db.nextDeliveryNumber,type,orderId:order.id,customerId:customer.id,customerName:customer.name,phone:data.phone,address:saved,comment:data.comment,zoneId,desiredAt:data.desiredAt,payKind:data.payKind,changeFrom,status:'new',courierId:null,createdAt:now,deliveredAt:null,cashCollected:0,cancelReasonId:null,cancelReason:'',history:[{status:'new',at:now,by:currentUserId()}]}
            db.nextDeliveryId++
            db.nextDeliveryNumber++
            db.deliveries.push(record)
            commitDelivery(db,record,false,false)
            if(stopped){
                commitStop()
            }
            return toDelivery(db,record)
        },
        async updateDelivery(id,data){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const record=findDelivery(db,id)
            if(statusIndex(record.status)>statusIndex('cooking')||isFinal(record.status)){
                throw new ApiError(409,'Доставку уже нельзя менять')
            }
            const order=findOrder(db,record.orderId)
            applyDeliveryUpdate(db,record,order,data)
            commitDelivery(db,record,false,false)
            return toDelivery(db,record)
        },
        async setDeliveryStatus(id,status,cancelReasonId){
            await wait()
            const db=load()
            const record=findDelivery(db,id)
            if(!hasRight('delivery.manage')){
                requireRight('delivery.courier')
                if(status==='cancelled'){
                    throw new ApiError(403,'Курьер не может отменить доставку')
                }
                if(!['on_way','delivered','done'].includes(status)){
                    throw new ApiError(403,'Курьер меняет только «В пути», «Доставлен» и «Выполнен»')
                }
                if(record.courierId!==currentUserId()){
                    throw new ApiError(403,'Это не ваша доставка')
                }
            }
            if(!allowedNext(record.status,record.type).includes(status)){
                throw new ApiError(409,'Нельзя перейти из статуса «'+statusNames[record.status]+'» в «'+statusNames[status]+'»')
            }
            const order=findOrder(db,record.orderId)
            let kitchen=false
            let stock=false
            if(status==='cancelled'){
                const reason=deliveryCancelReasons.find(item=>item.id===cancelReasonId)
                if(!reason){
                    throw new ApiError(400,'Нужна причина отмены')
                }
                if(order.status==='closed'){
                    throw new ApiError(409,'Заказ уже оплачен')
                }
                kitchen=order.lines.some(item=>item.packageNo!==null)
                cancelDeliveryOrder(order)
                record.cancelReasonId=reason.id
                record.cancelReason=reason.name
                notify({type:'shift'})
            }else{
                const target=statusIndex(status)
                if(target>=statusIndex('to_kitchen')&&order.lines.some(item=>item.packageNo===null&&!item.deleted)){
                    if(!order.lines.some(item=>!item.deleted)){
                        throw new ApiError(409,'Нет блюд в заказе')
                    }
                    if(order.status==='precheck'){
                        order.status='open'
                    }
                    kitchen=sendLines(db,order)
                }
                if(target>=statusIndex('to_kitchen')&&!order.lines.some(item=>!item.deleted)){
                    throw new ApiError(409,'Нет блюд в заказе')
                }
                if(record.type==='delivery'&&target>=statusIndex('courier')&&record.courierId===null){
                    throw new ApiError(409,'Назначьте курьера')
                }
                if((status==='delivered'||status==='done')&&order.status!=='closed'){
                    stock=closeOrder(db,order,[{payTypeId:payTypeOf(record.payKind),amount:order.total}])
                    record.deliveredAt=new Date().toISOString()
                    if(record.payKind==='cash'){
                        record.cashCollected=order.total
                    }
                    notify({type:'shift'})
                }
            }
            record.status=status
            record.history.push({status,at:new Date().toISOString(),by:currentUserId()})
            commitDelivery(db,record,kitchen,stock)
            return toDelivery(db,record)
        },
        async assignCourier(id,courierId){
            await wait()
            requireRight('delivery.manage')
            const db=load()
            const record=findDelivery(db,id)
            if(isFinal(record.status)){
                throw new ApiError(409,'Доставка завершена')
            }
            if(record.type==='pickup'){
                throw new ApiError(409,'Самовывоз без курьера')
            }
            if(statusIndex(record.status)>=statusIndex('on_way')){
                throw new ApiError(409,'Курьер уже в пути')
            }
            if(courierId!==null&&!employees.find(item=>item.id===courierId&&item.role==='courier')){
                throw new ApiError(404,'Курьер не найден')
            }
            record.courierId=courierId
            commitDelivery(db,record,false,false)
            return toDelivery(db,record)
        },
        async getMyDeliveries(){
            await wait()
            requireRight('delivery.courier')
            const db=load()
            const me=currentUserId()
            const today=startOfToday()
            const mine=db.deliveries.filter(item=>item.courierId===me)
            const active=mine.filter(item=>!isFinal(item.status))
            active.sort((a,b)=>a.createdAt.localeCompare(b.createdAt))
            const done=mine.filter(item=>item.status!=='cancelled'&&item.deliveredAt!==null&&item.deliveredAt>=today)
            done.sort((a,b)=>String(b.deliveredAt).localeCompare(String(a.deliveredAt)))
            const cancelled=mine.filter(item=>item.status==='cancelled'&&item.createdAt>=today)
            cancelled.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
            let cash=0
            for(const item of done){
                cash+=item.cashCollected
            }
            return {active:active.map(item=>toDelivery(db,item)),done:done.map(item=>toDelivery(db,item)),cancelled:cancelled.map(item=>toDelivery(db,item)),cashCollected:round(cash)}
        },
        async getAvailableDeliveries(){
            await wait()
            requireRight('delivery.courier')
            const db=load()
            const list=db.deliveries.filter(item=>isAvailable(item))
            list.sort((a,b)=>a.createdAt.localeCompare(b.createdAt))
            return list.map(item=>toDelivery(db,item))
        },
        async takeDelivery(id){
            await wait()
            requireRight('delivery.courier')
            const db=load()
            const record=findDelivery(db,id)
            const me=employees.find(item=>item.id===currentUserId()&&item.role==='courier')
            if(!me){
                throw new ApiError(403,'Взять доставку может только курьер')
            }
            if(!isAvailable(record)){
                throw new ApiError(409,'Доставка недоступна')
            }
            record.courierId=me.id
            commitDelivery(db,record,false,false)
            return toDelivery(db,record)
        },
        async getStaff(){
            await wait()
            requireRight('refs.edit')
            return employees.map(staffView)
        },
        async createEmployee(data){
            await wait()
            requireRight('refs.edit')
            const id=nextIdOf(employees)
            const name=requireText(data.name,'Нужно имя')
            const role=checkRole(data.role)
            checkAssign(role)
            const pin=checkPin(data.pin,id)
            let active=true
            if(data.active!==undefined){
                active=!!data.active
            }
            const item:MockEmployee={id,name,role,pin,rights:rightsOfRole(role),active,stationId:checkStation(data.stationId)}
            employees.push(item)
            commitRefs('employees')
            return staffView(item)
        },
        async updateEmployee(id,data){
            await wait()
            requireRight('refs.edit')
            const item=findIn(employees,id,'Сотрудник не найден')
            if(!canEditMember(actorRole(),currentUserId(),item)){
                throw new ApiError(403,'Этого сотрудника может менять только тот, кто выше по должности')
            }
            if(data.name!==undefined){
                item.name=requireText(data.name,'Нужно имя')
            }
            if(data.role!==undefined&&data.role!==item.role){
                if(item.role==='owner'){
                    throw new ApiError(409,'Владельца нельзя понизить')
                }
                const next=checkRole(data.role)
                checkAssign(next)
                item.role=next
                item.rights=rightsOfRole(item.role)
            }
            if(data.pin!==undefined&&data.pin!==''){
                item.pin=checkPin(data.pin,id)
            }
            if(data.active!==undefined){
                if(!data.active&&id===currentUserId()){
                    throw new ApiError(409,'Нельзя отключить себя')
                }
                item.active=!!data.active
            }
            if(data.stationId!==undefined){
                item.stationId=checkStation(data.stationId)
            }
            commitRefs('employees')
            return staffView(item)
        },
        async getRoles(){
            await wait()
            return copy(roles)
        },
        async updateRole(id,rights){
            await wait()
            requireRight('refs.edit')
            const role=roles.find(item=>item.id===id)
            if(!role){
                throw new ApiError(404,'Роль не найдена')
            }
            if(id==='owner'){
                throw new ApiError(409,'Права владельца не меняются')
            }
            if(!canAssignRole(actorRole(),id)){
                throw new ApiError(403,'Права этой роли меняет только тот, кто выше по должности')
            }
            const list:Right[]=[]
            for(const right of rights){
                if(!allRightsList.includes(right)){
                    throw new ApiError(400,'Неизвестное право: '+right)
                }
                if(!list.includes(right)){
                    list.push(right)
                }
            }
            if(id==='manager'&&!list.includes('refs.edit')){
                throw new ApiError(409,'У менеджера должно остаться право refs.edit')
            }
            role.rights=list
            for(const item of employees){
                if(item.role===id){
                    item.rights=list.slice()
                }
            }
            commitRefs('roles')
            return copy(role)
        },
        async getKitchenStations(){
            await wait()
            return copy(kitchenStations)
        },
        async createRef(kind,data){
            await wait()
            requireRight('refs.edit')
            const item=saveRef(kind,null,data)
            commitRefs(kind)
            return copy(item) as any
        },
        async updateRef(kind,id,data){
            await wait()
            requireRight('refs.edit')
            const item=saveRef(kind,id,data)
            commitRefs(kind)
            return copy(item) as any
        },
        async deleteRef(kind,id){
            await wait()
            requireRight('refs.edit')
            deleteRefItem(kind,id)
            commitRefs(kind)
        },
        async getStopList(){
            await wait()
            return dishes.filter(item=>item.stop||item.remaining!==null).map(stopView)
        },
        async setStop(dishId,data){
            await wait()
            requireRight('stoplist.edit')
            const dish=findIn(dishes,dishId,'Блюдо не найдено')
            let remaining:number|null=null
            if(data.remaining!==null&&data.remaining!==undefined){
                if(!Number.isInteger(data.remaining)||data.remaining<0){
                    throw new ApiError(400,'Остаток: целое число от 0')
                }
                remaining=data.remaining
            }
            dish.remaining=remaining
            dish.stop=!!data.stop
            if(remaining===0){
                dish.stop=true
            }
            commitStop()
            return stopView(dish)
        },
        async bumpTicket(data){
            await wait()
            requireRight('kitchen')
            const db=load()
            const order=findOrder(db,data.orderId)
            const lines=stationLines(order.lines.filter(item=>item.packageNo===data.packageNo&&!item.deleted&&item.kitchenState!=='taken'&&item.kitchenState!=='new'),data.stationId)
            if(!lines.length){
                throw new ApiError(409,'Нечего отдавать')
            }
            let stationId:number|null=null
            if(data.stationId!==undefined){
                stationId=data.stationId
            }
            const states:Record<number,KitchenState>={}
            for(const line of lines){
                states[line.id]=line.kitchenState
                line.kitchenState='taken'
            }
            db.bumps.push({orderId:order.id,packageNo:data.packageNo,stationId,states,at:new Date().toISOString(),by:currentUserId()})
            if(db.bumps.length>50){
                db.bumps.splice(0,db.bumps.length-50)
            }
            commit(db,order,true)
            return buildTicket(db,order,data.packageNo,lines,stationId)
        },
        async recallTicket(stationId){
            await wait()
            requireRight('kitchen')
            const db=load()
            let station:number|null=null
            if(stationId!==undefined){
                station=stationId
            }
            let index=db.bumps.length-1
            while(index>=0&&db.bumps[index]!.stationId!==station){
                index--
            }
            if(index<0){
                throw new ApiError(404,'Нет отданных заказов')
            }
            const bump=db.bumps[index]!
            db.bumps.splice(index,1)
            const order=findOrder(db,bump.orderId)
            const lines:OrderLine[]=[]
            for(const key of Object.keys(bump.states)){
                const line=order.lines.find(item=>item.id===Number(key))
                if(line&&!line.deleted){
                    line.kitchenState=bump.states[Number(key)]!
                    lines.push(line)
                }
            }
            commit(db,order,true)
            return buildTicket(db,order,bump.packageNo,lines,station)
        }
    }
}
