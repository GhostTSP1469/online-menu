<script setup lang="ts">
import type {Dish} from '~/types'
import {ApiError} from '~/types/api'

const auth=useAuthStore()
const menu=useMenuStore()
const error=ref('')
const notice=ref('')
const busy=ref(false)
const categoryId=ref<number|null>(null)
const editing=ref<Dish|null>(null)
const amount=ref('')

const categories=computed(()=>menu.categories.filter(item=>menu.dishesOf(item.id).length>0))
const dishes=computed(()=>{
    if(categoryId.value===null){
        return []
    }
    return menu.dishesOf(categoryId.value)
})
const stopped=computed(()=>menu.dishes.filter(item=>item.stop))
const limited=computed(()=>menu.dishes.filter(item=>!item.stop&&item.remaining!==null))

async function run(action:()=>Promise<unknown>){
    error.value=''
    notice.value=''
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            notice.value='Нет связи — действие в очереди'
        }else if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

function toggle(dish:Dish){
    if(dish.stop){
        return run(()=>menu.clearStop(dish.id))
    }
    return run(()=>menu.stopDish(dish.id))
}

function openRemaining(dish:Dish){
    editing.value=dish
    amount.value=''
    if(dish.remaining!==null){
        amount.value=String(dish.remaining)
    }
}

async function saveRemaining(){
    const dish=editing.value
    if(!dish||amount.value===''){
        return
    }
    const count=Number(amount.value)
    await run(()=>menu.setRemaining(dish.id,count))
    editing.value=null
}

async function unlimited(){
    const dish=editing.value
    if(!dish){
        return
    }
    await run(()=>menu.clearStop(dish.id))
    editing.value=null
}

function stateOf(dish:Dish){
    if(dish.stop){
        return 'Стоп'
    }
    if(dish.remaining!==null){
        return 'Осталось '+dish.remaining
    }
    return 'В продаже'
}

onMounted(async()=>{
    if(!auth.can('stoplist.edit')){
        await navigateTo('/')
        return
    }
    await run(async()=>{
        await menu.load()
        await menu.loadStopList()
        const first=categories.value[0]
        if(first){
            categoryId.value=first.id
        }
    })
})
</script>

<template>
    <section class="rs flex-1 grid grid-cols-[minmax(0,17fr)_minmax(0,64fr)_minmax(0,19fr)] gap-1 p-1 min-h-0">
        <nav class="flex flex-col gap-1 overflow-auto min-h-0" aria-label="Категории">
            <button v-for="item in categories" :key="item.id" type="button" class="rs-key rs-key--small min-h-[56px]! text-[15px]!" :class="categoryId===item.id?'rs-key--sel':''" :aria-pressed="categoryId===item.id" @click="categoryId=item.id">{{item.name}}</button>
        </nav>
        <div class="flex flex-col gap-1 min-h-0">
            <p v-if="error" role="alert" class="rs-msg rs-msg--err">{{error}}</p>
            <p v-if="notice" role="status" class="rs-msg">{{notice}}</p>
            <section class="overflow-auto min-h-0 flex-1 rs-sheet" aria-label="Блюда категории">
                <table class="rs-rows">
                    <thead><tr><th>Блюдо</th><th class="text-right!">Цена</th><th>Состояние</th><th class="text-right!">Действия</th></tr></thead>
                    <tbody>
                        <tr v-for="dish in dishes" :key="dish.id" :class="dish.stop?'rs-rows--stop':''">
                            <td>{{dish.name}}</td>
                            <td class="text-right"><AppMoney :value="dish.price"/></td>
                            <td :class="dish.stop?'rs-stop-text':''">{{stateOf(dish)}}</td>
                            <td class="text-right whitespace-nowrap">
                                <button type="button" class="rs-key rs-key--fn inline-flex!" :disabled="busy" :aria-label="'Остаток '+dish.name" @click="openRemaining(dish)">Остаток</button>
                                <button type="button" class="rs-key inline-flex! ml-1" :class="dish.stop?'rs-key--go':'rs-key--no'" :disabled="busy" :aria-label="(dish.stop?'Снять стоп ':'В стоп ')+dish.name" @click="toggle(dish)">{{dish.stop?'Снять стоп':'В стоп'}}</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </section>
        </div>
        <aside class="rs-side p-0!" aria-label="Текущий стоп-лист">
            <div class="rs-info">
                <div>Запрещено: {{stopped.length}}</div>
                <div>Ограничено: {{limited.length}}</div>
            </div>
            <span class="rs-group__label pt-1">Сейчас ограничено</span>
            <div class="flex-1 overflow-auto min-h-0 rs-sheet px-2 py-1">
                <p v-if="menu.stopList.length===0" class="rs-label">Всё в продаже</p>
                <div v-for="item in menu.stopList" :key="item.dishId" class="flex justify-between gap-2 py-0.5 border-b rs-stop-row font-bold">
                    <span>{{item.name}}</span>
                    <span :class="item.stop?'rs-stop-text':''">{{item.stop?'СТОП':item.remaining+' порц.'}}</span>
                </div>
            </div>
            <button type="button" class="rs-key rs-key--no min-h-[52px]!" aria-label="В меню" @click="navigateTo('/')">
                <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>
            </button>
        </aside>
        <BaseDialog :open="editing!==null" :title="editing?'Остаток: '+editing.name:''" @close="editing=null">
            <div class="flex flex-col gap-2 w-72">
                <output class="rc-display text-3xl px-3 py-2 text-right" aria-live="polite">{{amount||'0'}}</output>
                <NumPad v-model="amount" :max-length="4" ok-label="ОК" @ok="saveRemaining"/>
                <AppButton :disabled="busy" @click="unlimited">Без ограничения</AppButton>
            </div>
        </BaseDialog>
    </section>
</template>
