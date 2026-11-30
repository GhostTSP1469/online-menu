<script setup lang="ts">
import {periodOf} from '~/stores/manager'

type PeriodKind='today'|'week'|'month'

const auth=useAuthStore()
const manager=useManagerStore()
const refs=useRefStore()
const sync=useSyncStore()
const kind=ref<PeriodKind>('today')
const error=ref('')
const busy=ref(false)
const category=ref('')
const amount=ref('')
const comment=ref('')
const date=ref(todayText())
const periods:{key:PeriodKind,name:string}[]=[{key:'today',name:'Сегодня'},{key:'week',name:'Неделя'},{key:'month',name:'Месяц'}]
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'})

const canReports=computed(()=>auth.can('reports'))
const canExpenses=computed(()=>auth.can('expenses'))
const report=computed(()=>manager.report)
const dayFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',weekday:'short'})
const days=computed(()=>{
    if(!report.value||!report.value.byDay){
        return []
    }
    return report.value.byDay
})

function dayName(date:string){
    return dayFormatter.format(new Date(date+'T12:00:00'))
}

const kpis=computed(()=>{
    if(!report.value){
        return []
    }
    return [
        {key:'revenue',name:'Выручка',value:report.value.revenue,money:true},
        {key:'orders',name:'Заказов',value:report.value.orders,money:false},
        {key:'avg',name:'Средний чек',value:report.value.avgCheck,money:true},
        {key:'voids',name:'Аннулировано чеков: '+(report.value.voids||0),value:report.value.voidsAmount||0,money:true},
        {key:'expenses',name:'Расходы',value:report.value.expenses,money:true},
        {key:'profit',name:'Прибыль',value:report.value.profit,money:true}
    ]
})
const hours=computed(()=>{
    if(!report.value){
        return []
    }
    let max=0
    for(const item of report.value.byHour){
        if(item.amount>max){
            max=item.amount
        }
    }
    return report.value.byHour.map((item)=>{
        let percent=0
        if(max>0){
            percent=Math.round(item.amount/max*100)
        }
        return {hour:item.hour,amount:item.amount,orders:item.orders,percent}
    })
})
const payTotal=computed(()=>{
    if(!report.value){
        return 0
    }
    return report.value.byPayType.reduce((sum,item)=>sum+item.amount,0)
})
const periodName=computed(()=>{
    const found=periods.find((item)=>item.key===kind.value)
    if(found){
        return found.name.toLowerCase()
    }
    return ''
})
const canAdd=computed(()=>category.value!==''&&Number(amount.value)>0&&date.value!=='')

function todayText(){
    const now=new Date()
    const month=String(now.getMonth()+1).padStart(2,'0')
    const day=String(now.getDate()).padStart(2,'0')
    return now.getFullYear()+'-'+month+'-'+day
}

function share(value:number){
    if(payTotal.value===0){
        return 0
    }
    return Math.round(value/payTotal.value*100)
}

function dateOf(value:string){
    return dateFormatter.format(new Date(value))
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

function toggleOffline(event:Event){
    const target=event.target as HTMLInputElement
    sync.setOffline(target.checked)
}

async function choose(next:PeriodKind){
    kind.value=next
    await run(()=>manager.load(periodOf(next)))
}

async function addExpense(){
    if(!canAdd.value||busy.value){
        return
    }
    const data={category:category.value,amount:Number(amount.value),comment:comment.value.trim(),date:new Date(date.value+'T12:00:00').toISOString()}
    await run(async()=>{
        await manager.addExpense(data)
        amount.value=''
        comment.value=''
    })
}

async function removeExpense(id:number){
    await run(()=>manager.removeExpense(id))
}

onMounted(async()=>{
    await run(async()=>{
        await refs.load()
        const first=refs.expenseCategories[0]
        if(first){
            category.value=first
        }
        await manager.load(periodOf(kind.value))
    })
})
</script>

<template>
    <section class="win flex-1 flex flex-col p-2 min-h-0">
        <div class="win-frame flex-1">
            <div class="win-caption">
                <img src="/favicon.svg" alt="">
                <h1 class="win-caption__text">Менеджерская станция · Отчёт за период</h1>
                <span v-if="manager.loading" role="status">Загрузка…</span>
                <span class="win-cap-btn" aria-hidden="true">_</span>
                <span class="win-cap-btn" aria-hidden="true">□</span>
                <button type="button" class="win-cap-btn win-cap-btn--close" aria-label="В меню" title="В меню" @click="navigateTo('/')">✕</button>
            </div>
            <div class="win-toolbar">
                <div class="rc-seg" role="tablist" aria-label="Период">
                    <button v-for="item in periods" :key="item.key" type="button" role="tab" class="rc-btn" :aria-pressed="kind===item.key" :aria-selected="kind===item.key" @click="choose(item.key)">{{item.name}}</button>
                </div>
                <label class="flex items-center gap-1 px-2 cursor-pointer">
                    <input type="checkbox" class="w-4 h-4" :checked="sync.simulatedOffline" @change="toggleOffline">
                    <span>Симулировать офлайн</span>
                </label>
                <span class="ml-auto"></span>
                <AppButton v-if="auth.can('stoplist.edit')" @click="navigateTo('/stoplist')">Стоп-лист</AppButton>
                <AppButton v-if="auth.can('refs.edit')" @click="navigateTo('/refs')">Справочники</AppButton>
            </div>
            <p v-if="error" role="alert" class="win-hint win-hint--err font-bold">{{error}}</p>
            <div class="flex-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)] gap-1 p-1 min-h-0">
                <section v-if="canReports&&report" class="rc-panel flex flex-col min-h-0" aria-label="Топ блюд">
                    <h2 class="win-group">Топ блюд</h2>
                    <div class="overflow-auto min-h-0 flex-1">
                        <table class="rc-grid-table">
                            <thead><tr><th>№</th><th>Блюдо</th><th class="text-right">Кол.</th><th class="win-money">Сумма</th></tr></thead>
                            <tbody>
                                <tr v-if="report.topDishes.length===0"><td colspan="4" class="text-text-muted">Продаж нет</td></tr>
                                <tr v-for="(dish,index) in report.topDishes" :key="dish.dishId">
                                    <td class="text-text-muted">{{index+1}}</td>
                                    <td>{{dish.name}}</td>
                                    <td class="text-right">{{dish.qty}}</td>
                                    <td class="win-money"><AppMoney :value="dish.amount"/></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <h2 class="win-group">Доходы и расходы по дням</h2>
                    <div class="overflow-auto min-h-0 flex-1">
                        <table class="rc-grid-table" aria-label="Доходы и расходы по дням">
                            <thead><tr><th>Дата</th><th class="text-right">Заказов</th><th class="win-money">Доход</th><th class="win-money">Расход</th><th class="win-money">Прибыль</th></tr></thead>
                            <tbody>
                                <tr v-for="day in days" :key="day.date">
                                    <td>{{dayName(day.date)}}</td>
                                    <td class="text-right">{{day.orders}}</td>
                                    <td class="win-money"><AppMoney :value="day.revenue"/></td>
                                    <td class="win-money"><AppMoney :value="day.expenses"/></td>
                                    <td class="win-money" :class="day.profit<0?'win-neg':''"><AppMoney :value="day.profit"/></td>
                                </tr>
                            </tbody>
                            <tfoot>
                                <tr class="font-bold">
                                    <td>Итого</td>
                                    <td class="text-right">{{report.orders}}</td>
                                    <td class="win-money"><AppMoney :value="report.revenue"/></td>
                                    <td class="win-money"><AppMoney :value="report.expenses"/></td>
                                    <td class="win-money" :class="report.profit<0?'win-neg':''"><AppMoney :value="report.profit"/></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </section>
                <div v-if="canReports&&report" class="rc-panel flex flex-col min-h-0 overflow-auto">
                    <h2 class="win-group">Выручка по часам</h2>
                    <section class="p-2" aria-label="Выручка по часам">
                        <p v-if="hours.length===0" class="text-text-muted">Нет данных</p>
                        <div v-else class="flex items-end gap-1 h-36 px-1 pt-1 border win-chart">
                            <div v-for="item in hours" :key="item.hour" class="flex-1 h-full flex flex-col justify-end items-center gap-1 min-w-0" :title="item.hour+':00 — '+item.amount+' с, заказов '+item.orders">
                                <span class="rc-bar w-full" :style="{height:item.percent+'%'}"></span>
                                <span class="text-[10px] h-4">{{item.hour%3===0?item.hour:''}}</span>
                            </div>
                        </div>
                    </section>
                    <h2 class="win-group">По видам оплаты</h2>
                    <section class="flex flex-col gap-1 p-2" aria-label="По видам оплаты">
                        <p v-if="report.byPayType.length===0" class="text-text-muted">Оплат нет</p>
                        <div v-for="item in report.byPayType" :key="item.payTypeId" class="flex flex-col gap-1">
                            <div class="flex justify-between"><span>{{item.name}} · {{share(item.amount)}} %</span><AppMoney :value="item.amount" class="font-bold"/></div>
                            <div class="h-3 border win-meter"><span class="rc-bar block h-full" :style="{width:share(item.amount)+'%'}"></span></div>
                        </div>
                    </section>
                    <h2 class="win-group">Расходы по статьям</h2>
                    <dl class="win-props" aria-label="Расходы по статьям">
                        <template v-if="report.expensesByCategory.length===0"><dt>Расходов нет</dt><dd></dd></template>
                        <template v-for="item in report.expensesByCategory" :key="item.category"><dt>{{item.category}}</dt><dd><AppMoney :value="item.amount"/></dd></template>
                    </dl>
                </div>
                <div class="rc-panel flex flex-col min-h-0 overflow-auto col-start-3">
                    <template v-if="canReports&&report">
                        <h2 class="win-group">Главное</h2>
                        <dl class="win-props">
                            <template v-for="item in kpis" :key="item.key">
                                <dt>{{item.name}}</dt>
                                <dd :class="item.key==='profit'&&item.value<0?'win-neg':''">
                                    <AppMoney v-if="item.money" :value="item.value"/>
                                    <span v-else>{{item.value}}</span>
                                </dd>
                            </template>
                        </dl>
                    </template>
                    <section v-if="canExpenses" class="flex flex-col min-h-0" aria-label="Расходы">
                        <h2 class="win-group">Расходы за период</h2>
                        <form class="grid grid-cols-2 gap-1 p-2" @submit.prevent="addExpense">
                            <label class="flex flex-col gap-0.5">
                                <span class="win-label">Статья</span>
                                <select v-model="category" class="rc-input">
                                    <option v-for="item in refs.expenseCategories" :key="item" :value="item">{{item}}</option>
                                </select>
                            </label>
                            <label class="flex flex-col gap-0.5">
                                <span class="win-label">Сумма</span>
                                <input v-model="amount" type="number" min="0" step="0.01" inputmode="decimal" class="rc-input" aria-label="Сумма расхода">
                            </label>
                            <label class="flex flex-col gap-0.5">
                                <span class="win-label">Дата</span>
                                <input v-model="date" type="date" class="rc-input">
                            </label>
                            <label class="flex flex-col gap-0.5">
                                <span class="win-label">Комментарий</span>
                                <input v-model="comment" type="text" maxlength="80" class="rc-input">
                            </label>
                            <AppButton type="submit" class="rc-btn--go col-span-2" :disabled="!canAdd||busy">Добавить расход</AppButton>
                        </form>
                        <div class="overflow-auto min-h-0 flex-1">
                            <table class="rc-grid-table">
                                <thead><tr><th>Дата</th><th>Статья</th><th class="win-money">Сумма</th><th><span class="sr-only">Удалить</span></th></tr></thead>
                                <tbody>
                                    <tr v-if="manager.expenses.length===0"><td colspan="4" class="text-text-muted">Расходов нет</td></tr>
                                    <tr v-for="item in manager.expenses" :key="item.id">
                                        <td class="whitespace-nowrap">{{dateOf(item.date)}}</td>
                                        <td>{{item.category}}<span v-if="item.comment" class="block text-text-muted">{{item.comment}}</span></td>
                                        <td class="win-money"><AppMoney :value="item.amount"/></td>
                                        <td class="text-right"><AppButton variant="danger" :aria-label="'Удалить расход '+item.category+' '+item.amount" :disabled="busy" @click="removeExpense(item.id)">✕</AppButton></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>
            <p class="win-hint">Главное:: выручка, заказы и расходы ресторана · период: {{periodName}}</p>
        </div>
    </section>
</template>
