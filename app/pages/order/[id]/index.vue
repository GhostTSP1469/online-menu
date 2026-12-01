<script setup lang="ts">
import type {Right,SplitItem,Dish} from '~/types'
import {ApiError} from '~/types/api'

definePageMeta({chrome:'own'})

const route=useRoute()
const auth=useAuthStore()
const menu=useMenuStore()
const order=useOrderStore()
const refs=useRefStore()
const hall=useHallStore()

const orderId=computed(()=>Number(route.params.id))
const categoryId=ref<number|null>(null)
const panel=ref<'menu'|'seat'|'course'>('menu')
const frameDishId=ref<number|null>(null)
const splitMode=ref<'lines'|'seats'>('lines')
const selectedLineId=ref<number|null>(null)
const error=ref('')
const qtyOpen=ref(false)
const reasonOpen=ref(false)
const managerOpen=ref(false)
const sendFirstOpen=ref(false)
const leaveOpen=ref(false)
const managerRight=ref<Right>('line.delete')
const mode=ref<'line'|'precheck'|'order'>('line')
const discountOpen=ref(false)
const pendingDiscountId=ref<number|null>(null)
const markupOpen=ref(false)
const pendingMarkupId=ref<number|null>(null)
const pendingLineId=ref<number|null>(null)
const qtyMode=ref<'line'|'preset'|'weight'>('line')
const presetQty=ref<number|null>(null)
const weightDishId=ref<number|null>(null)
const docsOpen=ref(false)
const precheckBySeat=ref(false)
const splitOpen=ref(false)
const boardOpen=ref(false)
const moveOpen=ref(false)
const busy=ref(false)
const notice=ref('')
const leaveTarget=ref('')
const leaveAllowed=ref(false)

const courseList=computed(()=>{
    const list=order.courses.slice()
    if(!list.includes(order.currentCourse)){
        list.push(order.currentCourse)
    }
    if(!list.includes(1)){
        list.push(1)
    }
    list.sort((a,b)=>a-b)
    return list
})
const seatList=computed(()=>{
    const list:number[]=[]
    let count=1
    if(order.current&&order.current.guests>1){
        count=order.current.guests
    }
    for(let seat=1;seat<=count;seat++){
        list.push(seat)
    }
    return list
})
const canServe=computed(()=>{
    if(!order.current||order.isCourseCalled(order.currentCourse)){
        return false
    }
    const course=order.currentCourse
    return order.current.lines.some((line)=>line.course===course&&line.packageNo!==null&&!line.deleted)
})
const splitLines=computed(()=>{
    if(!order.current){
        return []
    }
    return order.current.lines.filter((line)=>!line.deleted)
})

const place=computed(()=>{
    if(!order.current){
        return ''
    }
    if(order.current.type==='delivery'){
        return 'Доставка'
    }
    const tableId=order.current.tableId
    if(tableId===null){
        return 'С собой'
    }
    for(const item of hall.halls){
        const found=item.tables.find((table)=>table.id===tableId)
        if(found){
            return 'Стол '+found.name
        }
    }
    return 'Стол'
})
const waiter=computed(()=>{
    if(auth.employee){
        return auth.employee.name
    }
    return ''
})
const seatLabel=computed(()=>{
    if(order.seats.length>1){
        return 'Место '+order.currentSeat
    }
    return 'не выбрано'
})
const courseLabel=computed(()=>{
    let text=String(order.currentCourse)
    if(order.isCourseCalled(order.currentCourse)){
        text+=' (подана)'
    }
    return text
})
const menuPath=computed(()=>{
    const names:string[]=[]
    let cursor=categoryId.value
    while(cursor!==null){
        const found=menu.categories.find((item)=>item.id===cursor)
        if(!found){
            break
        }
        names.unshift(found.name)
        cursor=found.parentId
    }
    names.unshift('Меню')
    return names.join('\\')
})
const hint=computed(()=>{
    if(reasonOpen.value){
        return reasonTitle.value
    }
    if(order.isLocked){
        return 'Напечатан пречек'
    }
    if(panel.value==='seat'){
        return 'Выбор места'
    }
    if(panel.value==='course'){
        return 'Порядок подачи'
    }
    return menuPath.value
})
const selectedLine=computed(()=>{
    if(!order.current){
        return null
    }
    const found=order.current.lines.find((line)=>line.id===selectedLineId.value)
    if(found){
        return found
    }
    return null
})
const weightDish=computed(()=>{
    if(weightDishId.value===null){
        return null
    }
    const found=menu.dishById(weightDishId.value)
    if(found){
        return found
    }
    return null
})
const qtyWeight=computed(()=>{
    if(qtyMode.value==='weight'){
        return true
    }
    if(qtyMode.value==='preset'){
        return true
    }
    if(selectedLine.value){
        const dish=menu.dishById(selectedLine.value.dishId)
        if(dish&&dish.byWeight){
            return true
        }
    }
    return false
})
const qtyValue=computed(()=>{
    if(qtyMode.value==='line'&&selectedLine.value){
        return selectedLine.value.qty
    }
    return 1
})
const qtyName=computed(()=>{
    if(qtyMode.value==='weight'&&weightDish.value){
        return weightDish.value.name
    }
    if(qtyMode.value==='line'&&selectedLine.value){
        return selectedLine.value.name
    }
    return 'следующее блюдо'
})
const reasons=computed(()=>{
    if(mode.value==='precheck'){
        return refs.reasonsFor('precheck')
    }
    if(mode.value==='order'){
        if(order.current&&order.current.lines.some(line=>!line.deleted&&line.packageNo!==null)){
            return refs.reasonsFor('printed')
        }
        return refs.reasonsFor('unprinted')
    }
    if(selectedLine.value&&selectedLine.value.packageNo!==null){
        return refs.reasonsFor('printed')
    }
    return refs.reasonsFor('unprinted')
})
const reasonTitle=computed(()=>{
    if(mode.value==='precheck'){
        return 'Причина отмены пречека'
    }
    if(mode.value==='order'){
        return 'Причина удаления заказа'
    }
    return 'Причина удаления'
})

async function run(action:()=>Promise<unknown>){
    error.value=''
    notice.value=''
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            notice.value='Нет связи'
        }else if(caught instanceof Error){
            error.value=caught.message
        }else{
            error.value='Не удалось выполнить действие'
        }
    }
}

function takePreset(){
    const qty=presetQty.value
    presetQty.value=null
    if(qty===null){
        return {}
    }
    return {qty}
}

const variantDish=ref<Dish|null>(null)

async function chooseVariant(variantId:number){
    const dish=variantDish.value
    variantDish.value=null
    if(!dish){
        return
    }
    const options=takePreset()
    await run(()=>order.add(dish.id,{...options,variantId}))
}

async function addDish(dishId:number){
    if(order.isLocked){
        return
    }
    error.value=''
    notice.value=''
    frameDishId.value=dishId
    const dish=menu.dishById(dishId)
    if(dish&&dish.byWeight&&presetQty.value===null){
        weightDishId.value=dishId
        qtyMode.value='weight'
        qtyOpen.value=true
        return
    }
    if(dish&&dish.variants&&dish.variants.length){
        variantDish.value=dish
        return
    }
    const options=takePreset()
    await run(()=>order.add(dishId,options))
}

function openQty(){
    qtyMode.value='preset'
    if(selectedLine.value){
        qtyMode.value='line'
    }
    qtyOpen.value=true
}

function toggleSeats(){
    reasonOpen.value=false
    if(panel.value==='seat'){
        panel.value='menu'
        return
    }
    panel.value='seat'
}

function showCourses(){
    reasonOpen.value=false
    panel.value='course'
}

async function addSeat(){
    await run(()=>order.addSeat())
    panel.value='seat'
}

function openSplit(value:'lines'|'seats'){
    if(value==='lines'){
        boardOpen.value=true
        return
    }
    splitMode.value=value
    splitOpen.value=true
}

function toMenu(){
    reasonOpen.value=false
    panel.value='menu'
    categoryId.value=null
}

function hideAlert(){
    error.value=''
    notice.value=''
}

async function serve(){
    const course=order.currentCourse
    await run(()=>order.serveCourse(course))
    if(!error.value){
        notice.value='Подача '+course+' отправлена на кухню'
    }
}

async function chooseDiscount(discountId:number,lineId:number|null){
    busy.value=true
    error.value=''
    try{
        await order.applyDiscount(discountId,undefined,lineId)
        discountOpen.value=false
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===403){
            pendingDiscountId.value=discountId
            pendingLineId.value=lineId
            discountOpen.value=false
            managerRight.value='discount.apply'
            managerOpen.value=true
        }else if(caught instanceof Error){
            error.value=caught.message
            discountOpen.value=false
        }
    }
    busy.value=false
}

async function chooseMarkup(markupId:number,lineId:number|null){
    busy.value=true
    error.value=''
    try{
        await order.applyMarkup(markupId,undefined,lineId)
        markupOpen.value=false
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===403){
            pendingMarkupId.value=markupId
            pendingLineId.value=lineId
            markupOpen.value=false
            managerRight.value='markup.apply'
            managerOpen.value=true
        }else if(caught instanceof Error){
            error.value=caught.message
            markupOpen.value=false
        }
    }
    busy.value=false
}

async function removeMarkup(lineId:number|null){
    markupOpen.value=false
    await run(()=>order.removeMarkup(lineId))
}

async function lineToSeat(){
    if(!selectedLine.value){
        return
    }
    const lineId=selectedLine.value.id
    const seat=order.currentSeat
    await run(()=>order.setLineSeat(lineId,seat))
}

async function openDocuments(){
    await run(()=>order.loadDocuments())
    docsOpen.value=true
}

async function doSplitSeats(list:number[]){
    busy.value=true
    splitOpen.value=false
    selectedLineId.value=null
    await run(async()=>{
        const created=await order.splitBySeats(list)
        notice.value='Создан заказ № '+created.number+' на этом столе'
    })
    busy.value=false
}

async function doGuests(guests:number){
    busy.value=true
    await run(()=>order.update({guests}))
    busy.value=false
}

async function removeDiscount(lineId:number|null){
    discountOpen.value=false
    await run(()=>order.removeDiscount(lineId))
}

async function doSplit(items:SplitItem[]){
    busy.value=true
    splitOpen.value=false
    selectedLineId.value=null
    await run(async()=>{
        const created=await order.split(items)
        notice.value='Создан заказ № '+created.number+' на этом столе'
    })
    busy.value=false
}

async function doSplitGroups(groups:SplitItem[][]){
    busy.value=true
    selectedLineId.value=null
    await run(async()=>{
        const numbers:number[]=[]
        for(const items of groups){
            const created=await order.split(items)
            numbers.push(created.number)
        }
        boardOpen.value=false
        notice.value='Созданы заказы № '+numbers.join(', ')
    })
    busy.value=false
}

async function doMove(tableId:number){
    busy.value=true
    moveOpen.value=false
    await run(async()=>{
        await order.update({tableId})
        notice.value='Заказ пересажен на стол '+tableId
    })
    busy.value=false
}

const isDelivery=computed(()=>order.current!==null&&order.current.type==='delivery')

function leavePath(){
    if(isDelivery.value){
        return '/delivery'
    }
    return '/hall'
}

async function leave(){
    let target=leaveTarget.value
    leaveTarget.value=''
    if(!target){
        target=leavePath()
    }
    leaveAllowed.value=true
    if(target==='/login'){
        await auth.logout()
    }
    await navigateTo(target)
}

async function send(){
    await run(()=>order.send())
    if(!error.value){
        await leave()
    }
}

async function confirmAndLeave(){
    leaveOpen.value=false
    await send()
}

async function dropAndLeave(){
    leaveOpen.value=false
    const reason=refs.reasonsFor('unprinted')[0]
    if(!reason){
        error.value='Нет причины удаления для неподтверждённых блюд'
        return
    }
    const ids=order.unsentLines.map((line)=>line.id)
    await run(async()=>{
        for(const id of ids){
            await order.remove(id,reason.id)
        }
    })
    if(!error.value){
        await leave()
    }
}

async function saveQty(qty:number){
    qtyOpen.value=false
    if(qtyMode.value==='preset'){
        presetQty.value=qty
        return
    }
    if(qtyMode.value==='weight'){
        const dishId=weightDishId.value
        weightDishId.value=null
        if(dishId!==null){
            await run(()=>order.add(dishId,{qty}))
        }
        return
    }
    if(!selectedLine.value){
        return
    }
    const lineId=selectedLine.value.id
    await run(()=>order.setQty(lineId,qty))
}

function startRemove(){
    if(!selectedLine.value){
        return
    }
    mode.value='line'
    let right:Right='line.delete'
    if(selectedLine.value.packageNo!==null){
        right='line.deletePrinted'
    }
    if(auth.can(right)){
        reasonOpen.value=true
        return
    }
    managerRight.value=right
    managerOpen.value=true
}

async function startCancelOrder(){
    if(!order.current){
        return
    }
    const lines=order.current.lines.filter(line=>!line.deleted)
    if(lines.length===0){
        await removeOrder(null)
        return
    }
    mode.value='order'
    let right:Right='line.delete'
    if(lines.some(line=>line.packageNo!==null)){
        right='line.deletePrinted'
    }
    if(auth.can(right)){
        reasonOpen.value=true
        return
    }
    managerRight.value=right
    managerOpen.value=true
}

async function removeOrder(reasonId:number|null){
    let done=false
    await run(async()=>{
        await order.cancel(reasonId)
        done=true
    })
    if(done){
        await navigateTo(leavePath())
    }
}

function startCancelPrecheck(){
    mode.value='precheck'
    if(auth.can('precheck.cancel')){
        reasonOpen.value=true
        return
    }
    managerRight.value='precheck.cancel'
    managerOpen.value=true
}

async function onApproved(pin:string){
    managerOpen.value=false
    if(managerRight.value==='markup.apply'){
        const markupId=pendingMarkupId.value
        pendingMarkupId.value=null
        if(markupId!==null){
            const lineId=pendingLineId.value
            pendingLineId.value=null
            await run(()=>order.applyMarkup(markupId,pin,lineId))
        }
        return
    }
    if(managerRight.value==='discount.apply'){
        const discountId=pendingDiscountId.value
        pendingDiscountId.value=null
        if(discountId!==null){
            const lineId=pendingLineId.value
            pendingLineId.value=null
            await run(()=>order.applyDiscount(discountId,pin,lineId))
        }
        return
    }
    reasonOpen.value=true
}

async function onReason(reasonId:number){
    reasonOpen.value=false
    if(mode.value==='precheck'){
        await run(()=>order.cancelPrecheck(reasonId))
        return
    }
    if(mode.value==='order'){
        await removeOrder(reasonId)
        return
    }
    if(!selectedLine.value){
        return
    }
    const lineId=selectedLine.value.id
    selectedLineId.value=null
    await run(()=>order.remove(lineId,reasonId))
}

async function startPrecheck(bySeat:boolean){
    precheckBySeat.value=bySeat
    if(order.unsentLines.length>0){
        sendFirstOpen.value=true
        return
    }
    selectedLineId.value=null
    await run(()=>order.precheck(bySeat))
}

async function sendAndPrecheck(){
    sendFirstOpen.value=false
    selectedLineId.value=null
    await run(async()=>{
        await order.send()
        await order.precheck(precheckBySeat.value)
    })
}

async function goPrepay(){
    await navigateTo('/order/'+orderId.value+'/pay?mode=prepay')
}

async function goPay(){
    await navigateTo('/order/'+orderId.value+'/pay')
}

async function back(){
    if(order.unsentLines.length>0){
        leaveOpen.value=true
        return
    }
    await leave()
}

function cancelLeave(){
    leaveOpen.value=false
    leaveTarget.value=''
}

onBeforeRouteLeave((to)=>{
    if(leaveAllowed.value||order.unsentLines.length===0){
        return true
    }
    leaveTarget.value=to.fullPath
    leaveOpen.value=true
    return false
})

onMounted(async()=>{
    await run(async()=>{
        await Promise.all([menu.load(),refs.load(),order.open(orderId.value)])
    })
    if(order.current&&order.current.status!=='closed'&&order.current.type!=='delivery'&&useThemeStore().name==='loyverse'){
        await navigateTo('/sale?id='+order.current.id)
        return
    }
    if(order.current&&order.current.status==='closed'){
        if(auth.can('pay')||auth.can('order.void')){
            await navigateTo('/checks')
            return
        }
        await navigateTo('/hall')
        return
    }
    if(hall.halls.length===0){
        await hall.loadHalls().catch(()=>null)
    }
})
</script>

<template>
    <section v-if="order.current" class="rk-screen">
        <OrderReceipt v-model="selectedLineId" :order="order.current" :locked="order.isLocked" :place="place" :waiter="waiter" :paid="order.enteredSum" @menu="toMenu"/>
        <div class="relative min-h-0">
            <ReasonDialog :open="reasonOpen" :title="reasonTitle" :reasons="reasons" @close="reasonOpen=false" @choose="onReason"/>
            <template v-if="!reasonOpen">
                <div v-if="panel==='seat'" class="rc-menu" role="group" aria-label="Места">
                    <button type="button" class="rk-key rk-key--back" aria-label="Назад" @click="panel='menu'">←</button>
                    <button v-for="seat in seatList" :key="seat" type="button" class="rk-key" :class="order.currentSeat===seat?'rk-key--frame':''" :aria-pressed="order.currentSeat===seat" @click="order.setSeat(seat)">Место {{seat}}</button>
                    <button type="button" class="rk-key rk-key--func" :disabled="order.isLocked" @click="addSeat">Добавить место</button>
                    <button v-if="selectedLine" type="button" class="rk-key rk-key--func rk-key--sm" :disabled="order.isLocked||selectedLine.seat===order.currentSeat" @click="lineToSeat">Позицию на место {{order.currentSeat}}</button>
                </div>
                <div v-else-if="panel==='course'" class="rc-menu" role="group" aria-label="Подачи">
                    <button type="button" class="rk-key rk-key--back" aria-label="Назад" @click="panel='menu'">←</button>
                    <button v-for="course in courseList" :key="course" type="button" class="rk-key flex-col" :class="order.currentCourse===course?'rk-key--frame':''" :aria-pressed="order.currentCourse===course" :aria-label="'Подача '+course" @click="order.setCourse(course)"><span>Подача {{course}}</span><span v-if="order.isCourseCalled(course)" class="text-sm">подана</span></button>
                    <button type="button" class="rk-key rk-key--func" :disabled="order.isLocked" @click="order.nextCourse()">Новая подача</button>
                    <button type="button" class="rk-key rk-key--go rk-key--sm font-normal" :disabled="!canServe" @click="serve">Подать {{order.currentCourse}}</button>
                </div>
                <OrderMenu v-else v-model:category="categoryId" :locked="order.isLocked" :frame-id="frameDishId" @add="addDish"/>
            </template>
            <p v-if="error" role="alert" class="rk-alert rk-alert--error absolute inset-x-0 bottom-0 z-10" @click="hideAlert">{{error}}</p>
            <p v-else-if="notice" role="status" class="rk-alert absolute inset-x-0 bottom-0 z-10" @click="hideAlert">{{notice}}</p>
        </div>
        <OrderActions :can-send="order.unsentLines.length>0" :has-selection="selectedLine!==null" :locked="order.isLocked" :can-precheck="auth.can('precheck.print')&&order.current.lines.length>0" :can-pay="auth.can('pay')" :can-split="auth.can('order.split')" :can-move="auth.can('order.move')" :delivery="isDelivery" :many-seats="order.seats.length>1" :total="order.total" :prepaid="order.prepaidSum>0" :seat="seatLabel" :waiter="waiter" :course="courseLabel" :place="place" :number="order.current.number" :preset="presetQty" :hint="hint" :qty-frame="presetQty!==null" @send="send" @qty="openQty" @seat="toggleSeats" @remove="startRemove" @precheck="startPrecheck(false)" @precheck-seats="startPrecheck(true)" @cancel-precheck="startCancelPrecheck" @pay="goPay" @cancel-order="startCancelOrder" @prepay="goPrepay" @back="back" @discount="discountOpen=true" @markup="markupOpen=true" @documents="openDocuments" @courses="showCourses" @move="moveOpen=true" @split="openSplit"/>
        <QtyDialog :open="qtyOpen" :qty="qtyValue" :name="qtyName" :weight="qtyWeight" @close="qtyOpen=false" @save="saveQty"/>
        <ManagerDialog :open="managerOpen" :right="managerRight" @close="managerOpen=false" @approved="onApproved"/>
        <DiscountDialog :open="discountOpen" :applied="order.current.discount" :line="selectedLine" :busy="busy" @close="discountOpen=false" @choose="chooseDiscount" @remove="removeDiscount"/>
        <MarkupDialog :open="markupOpen" :applied="order.current.markup" :line="selectedLine" :busy="busy" @close="markupOpen=false" @choose="chooseMarkup" @remove="removeMarkup"/>
        <DocumentsDialog :open="docsOpen" :documents="order.documents" @close="docsOpen=false"/>
        <VariantDialog :dish="variantDish" @close="variantDish=null" @choose="chooseVariant"/>
        <SplitBoard :open="boardOpen" :lines="splitLines" :place="place" :busy="busy" @close="boardOpen=false" @save="doSplitGroups"/>
        <SplitDialog :open="splitOpen" :lines="splitLines" :seats="order.seats" :busy="busy" :initial-mode="splitMode" @close="splitOpen=false" @split="doSplit" @split-seats="doSplitSeats"/>
        <MoveDialog :open="moveOpen" :table-id="order.current.tableId" :guests="order.current.guests" :number="order.current.number" :busy="busy" @close="moveOpen=false" @move="doMove" @guests="doGuests"/>
        <BaseDialog :open="sendFirstOpen" title="Предупреждение" warning @close="sendFirstOpen=false">
            <p>Есть неотправленные блюда. Перед пречеком их нужно подтвердить.</p>
            <template #actions>
                <AppButton variant="primary" autofocus @click="sendAndPrecheck">Подтвердить и пречек</AppButton>
                <AppButton @click="sendFirstOpen=false">Отмена</AppButton>
            </template>
        </BaseDialog>
        <BaseDialog :open="leaveOpen" title="Есть неподтверждённые блюда" warning @close="cancelLeave">
            <p>Подтвердить заказ перед выходом?</p>
            <template #actions>
                <AppButton variant="primary" autofocus @click="confirmAndLeave">Подтвердить</AppButton>
                <AppButton @click="dropAndLeave">Не сохранять</AppButton>
                <AppButton @click="cancelLeave">Отмена</AppButton>
            </template>
        </BaseDialog>
    </section>
    <section v-else class="rk-screen place-items-center" role="status"><p class="col-span-3 text-lg">{{error||'Загрузка заказа…'}}</p></section>
</template>
