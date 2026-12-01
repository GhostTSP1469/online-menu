<script setup lang="ts">
import type {ShiftReport} from '~/types'

const props=defineProps<{report:ShiftReport}>()
const formatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const dayFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'})
const rule='-'.repeat(120)
const title=computed(()=>{
    if(props.report.kind==='general'){
        return 'Отчёт общей смены № '+props.report.shift.number
    }
    if(props.report.kind==='Z'&&props.report.cashShift){
        return 'Z-отчёт, '+props.report.station+', кассовая смена № '+props.report.cashShift.number
    }
    if(props.report.kind==='Z'){
        return 'Z-отчёт, смена № '+props.report.shift.number
    }
    return 'X-отчёт, смена № '+props.report.shift.number
})
const created=computed(()=>formatter.format(new Date(props.report.createdAt)).replace(',',''))
const day=computed(()=>dayFormatter.format(new Date(props.report.shift.openedAt)))

function money(value:number){
    return value.toFixed(2)
}
</script>

<template>
    <article class="rs-report" :aria-label="title">
        <span class="rs-report__center whitespace-normal">{{title}}</span>
        <span class="rs-report__center">кассовый день {{day}}</span>
        <span class="rs-report__center">{{created}}</span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Закрыто заказов</span><span>{{report.orders}}</span></span>
        <span class="rs-report__row"><span>Открыто заказов</span><span>{{report.openOrders}}</span></span>
        <span class="rs-report__row"><span>Без скидок</span><span>{{money(report.subtotal)}}</span></span>
        <span class="rs-report__row"><span>Средний чек</span><span>{{money(report.avgCheck)}}</span></span>
        <span class="rs-report__row"><span>Пересадок</span><span>{{report.movedOrders}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Вид оплаты</span><span>сумма</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span v-for="item in report.byPayType" :key="item.payTypeId" class="rs-report__row"><span>{{item.name}}</span><span>{{money(item.amount)}}</span></span>
        <span v-if="report.byPayType.length===0" class="rs-report__row"><span>Оплат нет</span><span>0.00</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row font-bold"><span>      Всего</span><span>{{money(report.revenue)}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span>Скидки / Наценки</span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Скидки   {{report.discounts.count}}</span><span>{{report.discounts.amount>0?'-':''}}{{money(report.discounts.amount)}}</span></span>
        <span class="rs-report__row"><span>Наценки  {{report.markups.count}}</span><span>{{money(report.markups.amount)}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Официант</span><span>заказов     сумма</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span v-for="item in report.byWaiter" :key="item.waiterId" class="rs-report__row"><span>{{item.name}}</span><span>{{item.orders}}   {{money(item.amount)}}</span></span>
        <span v-if="report.byWaiter.length===0">Нет закрытых заказов</span>
        <span class="rs-report__rule">{{rule}}</span>
        <span>Касса</span>
        <span class="rs-report__row"><span>На начало</span><span>{{money(report.shift.startCash)}}</span></span>
        <span class="rs-report__row"><span>Внесения</span><span>{{money(report.cashIn)}}</span></span>
        <span v-if="report.prepaid&&report.prepaid.count>0" class="rs-report__row"><span>Предоплаты</span><span>{{money(report.prepaid.amount)}}</span></span>
        <span class="rs-report__row"><span>Изъятия</span><span>{{report.cashOut>0?'-':''}}{{money(report.cashOut)}}</span></span>
        <span class="rs-report__row font-bold"><span>Наличные в кассе</span><span>{{money(report.cashInDrawer)}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Удаления</span><span>{{report.deletions.count}}   {{money(report.deletions.amount)}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
        <span v-for="(item,index) in report.deletions.lines" :key="index" class="rs-report__row"><span>№{{item.orderNumber}} {{item.name}} x{{item.qty}} {{item.reason}}</span><span>{{money(item.amount)}}</span></span>
        <span v-if="report.deletions.lines.length>0" class="rs-report__rule">{{rule}}</span>
        <span class="rs-report__row"><span>Возвраты</span><span>{{report.refunds?report.refunds.count:0}}   {{money(report.refunds?report.refunds.amount:0)}}</span></span>
        <span class="rs-report__row"><span>Аннулированные чеки</span><span>{{report.voids?report.voids.count:0}}   {{money(report.voids?report.voids.amount:0)}}</span></span>
        <span class="rs-report__rule">{{rule}}</span>
    </article>
</template>
