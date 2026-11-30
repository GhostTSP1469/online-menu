<script setup lang="ts">
import type {CashMoveKind,ShiftReport} from '~/types'

type CloseKind='cash'|'general'
type ArchiveKind='Z'|'general'

const auth=useAuthStore()
const shift=useShiftStore()
const route=useRoute()
const sheet=ref<HTMLElement|null>(null)
const error=ref('')
const busy=ref(false)
const cashDialog=ref(false)
const closeKind=ref<CloseKind|null>(null)
const cashKind=ref<CashMoveKind>('in')
const amount=ref('')
const comment=ref('')
const shown=ref<ShiftReport|null>(null)
const archive=ref<ArchiveKind>('Z')
const formatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})

const canManage=computed(()=>auth.can('shift.manage'))
const canReports=computed(()=>auth.can('reports'))
const canCloseCash=computed(()=>auth.can('shift.closeCash'))
const canCloseGeneral=computed(()=>auth.can('shift.closeGeneral'))
const cashTitle=computed(()=>{
    if(cashKind.value==='in'){
        return 'Внесение в кассу'
    }
    return 'Изъятие из кассы'
})
const closeTitle=computed(()=>{
    if(closeKind.value==='cash'){
        return 'Закрыть кассовую смену?'
    }
    return 'Закрыть общую смену?'
})
const archiveList=computed(()=>{
    if(archive.value==='Z'){
        return shift.zReports
    }
    return shift.generalReports
})
const moveTotals=computed(()=>{
    let cashIn=0
    let cashOut=0
    if(shift.current){
        for(const move of shift.current.cashMoves){
            if(move.kind==='in'){
                cashIn+=move.amount
            }else{
                cashOut+=move.amount
            }
        }
    }
    return {cashIn,cashOut}
})

function dateOf(value:string){
    return formatter.format(new Date(value))
}

function reportName(report:ShiftReport){
    if(report.kind==='general'){
        return 'Общая № '+report.shift.number
    }
    if(report.cashShift){
        return 'Касса № '+report.cashShift.number
    }
    return 'Смена № '+report.shift.number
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

function startCash(kind:CashMoveKind){
    cashKind.value=kind
    amount.value=''
    comment.value=''
    cashDialog.value=true
}

async function saveCash(){
    const value=Number(amount.value)
    if(!(value>0)||busy.value){
        return
    }
    cashDialog.value=false
    const text=comment.value.trim()
    if(cashKind.value==='in'){
        await run(()=>shift.cashIn(value,text))
    }else{
        await run(()=>shift.cashOut(value,text))
    }
    if(shown.value&&shown.value.kind==='X'){
        await showX()
    }
}

async function showX(){
    await run(async()=>{
        shown.value=await shift.loadX()
    })
}

async function closeShift(){
    const kind=closeKind.value
    closeKind.value=null
    await run(async()=>{
        if(kind==='cash'){
            shown.value=await shift.closeCash()
            archive.value='Z'
        }else{
            shown.value=await shift.closeGeneral()
            archive.value='general'
        }
    })
}

function scroll(part:number){
    const element=sheet.value
    if(!element){
        return
    }
    element.scrollBy({top:element.clientHeight*part})
}

function print(){
    window.print()
}

onMounted(async()=>{
    await run(async()=>{
        await shift.load()
        if(canReports.value){
            await shift.loadZ()
            await shift.loadGeneral()
        }
    })
    if(route.query.report==='x'&&canReports.value){
        await showX()
    }
})
</script>

<template>
    <section class="rs flex-1 grid grid-cols-[minmax(0,37fr)_minmax(0,51fr)_minmax(0,12fr)] gap-2 min-h-0 pl-1">
        <div class="flex flex-col gap-2 min-h-0 overflow-auto py-1">
            <p v-if="error" role="alert" class="rs-msg rs-msg--err">{{error}}</p>
            <div v-if="shift.current" class="rs-info text-[12px]!">
                <div class="flex justify-between"><span>Общая смена № {{shift.current.number}}</span><span>открыта {{dateOf(shift.current.openedAt)}}</span></div>
                <div class="flex justify-between"><span>Внесено: <AppMoney :value="moveTotals.cashIn"/></span><span>Изъято: <AppMoney :value="moveTotals.cashOut"/></span></div>
                <div v-if="shift.cash" class="flex justify-between"><span>{{shift.cash.station}} · кассовая № {{shift.cash.number}}</span><span>открыта {{dateOf(shift.cash.openedAt)}}</span></div>
                <div v-else role="status">Касса 1 · кассовая смена закрыта</div>
            </div>
            <p v-else class="rs-info text-[12px]!" role="status">Смена закрыта · откроется с первым заказом</p>
            <div v-if="shift.current" class="rs-group">
                <span class="rs-group__label">Смена</span>
                <div class="rs-tiles">
                    <button v-if="canManage" type="button" class="rs-tile rs-tile--shift min-h-20!" :disabled="busy" @click="startCash('in')">Внесение</button>
                    <button v-if="canManage" type="button" class="rs-tile rs-tile--shift min-h-20!" :disabled="busy" @click="startCash('out')">Изъятие</button>
                    <button v-if="canReports" type="button" class="rs-tile rs-tile--shift min-h-20!" :disabled="busy" @click="showX">X-отчёт</button>
                    <button v-if="canCloseCash&&shift.cash" type="button" class="rs-tile rs-tile--shift min-h-20!" :disabled="busy" @click="closeKind='cash'">Закрытие кассовой смены</button>
                    <button v-if="canCloseGeneral" type="button" class="rs-tile rs-tile--shift min-h-20!" :disabled="busy" @click="closeKind='general'">Закрыть общую смену</button>
                </div>
            </div>
            <div v-if="canReports" class="rs-group">
                <span class="rs-group__label">Просмотр отчетов</span>
                <div class="rs-pair" role="tablist" aria-label="Архив">
                    <button type="button" role="tab" class="rs-key rs-key--small min-h-10!" :class="archive==='Z'?'rs-key--sel':''" :aria-selected="archive==='Z'" @click="archive='Z'">Z-отчёты</button>
                    <button type="button" role="tab" class="rs-key rs-key--small min-h-10!" :class="archive==='general'?'rs-key--sel':''" :aria-selected="archive==='general'" @click="archive='general'">Общие смены</button>
                </div>
                <p v-if="archiveList.length===0" class="rs-label">Закрытых смен нет</p>
                <div class="rs-list">
                    <button v-for="(report,index) in archiveList" :key="index" type="button" class="rs-list__item" :aria-pressed="shown===report" @click="shown=report">
                        <span>{{reportName(report)}} · {{dateOf(report.createdAt)}}</span>
                        <AppMoney :value="report.revenue"/>
                    </button>
                </div>
            </div>
            <div v-if="shift.current" class="rs-group">
                <span class="rs-group__label">Движение наличных</span>
                <p v-if="shift.current.cashMoves.length===0" class="rs-label">Пока не было</p>
                <div v-for="move in shift.current.cashMoves" :key="move.id" class="flex justify-between gap-2 border-b rs-move py-1 text-[12px]">
                    <span>{{dateOf(move.at)}} · {{move.kind==='in'?'Внесение':'Изъятие'}}<span v-if="move.comment" class="rs-move__note"> · {{move.comment}}</span></span>
                    <span class="font-bold">{{move.kind==='in'?'+':'−'}}<AppMoney :value="move.amount"/></span>
                </div>
            </div>
        </div>
        <div ref="sheet" class="min-h-0 overflow-auto py-1">
            <ShiftReportView v-if="shown" :report="shown"/>
            <p v-else class="rs-report pt-6 whitespace-normal!">Нажмите «X-отчёт» или выберите отчёт из архива</p>
        </div>
        <aside class="flex flex-col gap-1 py-1" aria-label="Просмотр отчёта">
            <button type="button" class="rs-key rs-key--fn min-h-[84px]! text-[26px]!" :disabled="!shown" @click="print">Печать</button>
            <button type="button" class="rs-key rs-key--grey min-h-[84px]! text-[26px]!" :disabled="!shown" @click="scroll(-1)">PgUp</button>
            <button type="button" class="rs-key rs-key--fn min-h-[84px]!" aria-label="Строка вверх" :disabled="!shown" @click="scroll(-0.2)">
                <svg viewBox="0 0 40 40" class="rs-glyph w-12! h-12!" aria-hidden="true"><path d="M8 26l12-12 12 12"/></svg>
            </button>
            <button type="button" class="rs-key rs-key--fn min-h-[84px]!" aria-label="Строка вниз" :disabled="!shown" @click="scroll(0.2)">
                <svg viewBox="0 0 40 40" class="rs-glyph w-12! h-12!" aria-hidden="true"><path d="M8 14l12 12 12-12"/></svg>
            </button>
            <button type="button" class="rs-key rs-key--grey min-h-[84px]! text-[26px]!" :disabled="!shown" @click="scroll(1)">PgDn</button>
            <button type="button" class="rs-key rs-key--no min-h-[84px]!" aria-label="В меню" @click="navigateTo('/')">
                <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>
            </button>
        </aside>
        <BaseDialog :open="cashDialog" :title="cashTitle" @close="cashDialog=false">
            <output class="rc-display justify-center" aria-live="polite">{{amount||'0'}}</output>
            <label class="flex flex-col gap-1">
                <span class="rc-eyebrow">Комментарий</span>
                <input v-model="comment" type="text" class="rc-input" maxlength="80">
            </label>
            <NumPad v-model="amount" :max-length="8" ok-label="Провести" @ok="saveCash"/>
        </BaseDialog>
        <BaseDialog :open="closeKind!==null" :title="closeTitle" @close="closeKind=null">
            <p v-if="closeKind==='cash'">Будет напечатан Z-отчёт по Касса 1. Заказы на пречеке нужно рассчитать заранее.</p>
            <p v-else>Общая смена закроется для всего ресторана. Открытые заказы нужно закрыть заранее.</p>
            <template #actions>
                <AppButton variant="ghost" @click="closeKind=null">Отмена</AppButton>
                <AppButton variant="danger" :disabled="busy" @click="closeShift">{{closeKind==='cash'?'Закрыть кассовую':'Закрыть общую'}}</AppButton>
            </template>
        </BaseDialog>
    </section>
</template>
