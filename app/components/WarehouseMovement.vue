<script setup lang="ts">
import {docKindNames} from '~/stores/warehouse'
import {periodOf} from '~/stores/manager'

type PeriodKind='today'|'week'|'month'

const warehouse=useWarehouseStore()
const error=ref('')
const productId=ref<number|null>(null)
const target=ref<number|null>(null)
const period=ref<PeriodKind>('month')
const periods:{key:PeriodKind,name:string}[]=[{key:'today',name:'Сегодня'},{key:'week',name:'Неделя'},{key:'month',name:'Месяц'}]
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'})
const report=computed(()=>warehouse.movement)

function dateOf(value:string){
    return dateFormatter.format(new Date(value))
}

async function build(){
    if(productId.value===null){
        return
    }
    const id=productId.value
    error.value=''
    try{
        await warehouse.loadMovement(id,periodOf(period.value),target.value)
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
}
</script>

<template>
    <section class="rc-panel flex flex-col gap-2 p-3 min-h-0" aria-label="Движение товара">
        <div class="flex flex-wrap items-end gap-2">
            <label class="flex flex-col gap-1 min-w-60"><span class="rc-eyebrow">Товар</span>
                <select v-model="productId" class="rc-input" aria-label="Товар для отчёта" @change="build"><option :value="null">—</option><option v-for="item in warehouse.products" :key="item.id" :value="item.id">{{item.name}}</option></select>
            </label>
            <label class="flex flex-col gap-1"><span class="rc-eyebrow">Подразделение</span>
                <select v-model="target" class="rc-input" @change="build"><option :value="null">Все склады</option><option v-for="item in warehouse.warehouses" :key="item.id" :value="item.id">{{item.name}}</option></select>
            </label>
            <div class="rc-seg" role="group" aria-label="Период">
                <button v-for="item in periods" :key="item.key" type="button" class="rc-btn min-h-12 px-3" :class="period===item.key?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="period===item.key" @click="period=item.key;build()">{{item.name}}</button>
            </div>
        </div>
        <p v-if="error" role="alert" class="win-bad font-semibold">{{error}}</p>
        <template v-if="report">
            <dl class="grid grid-cols-4 gap-2">
                <div class="rc-lcd px-3 py-2"><dt>На начало</dt><dd class="text-xl font-bold tabular-nums">{{report.opening}} {{report.unit}}</dd></div>
                <div class="rc-lcd px-3 py-2"><dt>Приход</dt><dd class="text-xl font-bold tabular-nums">{{report.incoming}}</dd></div>
                <div class="rc-lcd px-3 py-2"><dt>Расход</dt><dd class="text-xl font-bold tabular-nums">{{report.outgoing}}</dd></div>
                <div class="rc-lcd px-3 py-2"><dt>На конец</dt><dd class="text-xl font-bold tabular-nums" :class="report.closing<0?'win-bad':''">{{report.closing}} {{report.unit}}</dd></div>
            </dl>
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Дата</th><th>Документ</th><th>Подразделение</th><th class="text-right">Кол-во</th><th class="text-right">Остаток</th></tr></thead>
                    <tbody>
                        <tr v-if="report.moves.length===0"><td colspan="5" class="text-text-muted">Движений нет</td></tr>
                        <tr v-for="item in report.moves" :key="item.docId+'-'+item.warehouseId">
                            <td class="whitespace-nowrap">{{dateOf(item.date)}}</td>
                            <td>{{docKindNames[item.kind]}} № {{item.number}}</td>
                            <td>{{warehouse.warehouseName(item.warehouseId)}}</td>
                            <td class="text-right tabular-nums" :class="item.qty<0?'win-bad':''">{{item.qty>0?'+':''}}{{item.qty}}</td>
                            <td class="text-right tabular-nums">{{item.balance}}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </template>
        <p v-else class="text-text-muted">Выберите товар</p>
    </section>
</template>
