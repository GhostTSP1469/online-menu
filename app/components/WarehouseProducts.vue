<script setup lang="ts">
import type {Unit} from '~/types'

const auth=useAuthStore()
const warehouse=useWarehouseStore()
const error=ref('')
const busy=ref(false)
const editId=ref<number|null>(null)
const name=ref('')
const unit=ref<Unit>('кг')
const category=ref('')
const minStock=ref('0')
const cost=ref('0')
const units:Unit[]=['кг','л','шт']
const canEdit=computed(()=>auth.can('warehouse.edit'))

function edit(id:number){
    const product=warehouse.productOf(id)
    if(!product){
        return
    }
    editId.value=id
    name.value=product.name
    unit.value=product.unit
    category.value=product.category
    minStock.value=String(product.minStock)
    cost.value=String(product.cost)
}

function reset(){
    editId.value=null
    name.value=''
    unit.value='кг'
    category.value=''
    minStock.value='0'
    cost.value='0'
}

async function save(){
    error.value=''
    busy.value=true
    const data={name:name.value.trim(),unit:unit.value,category:category.value.trim(),minStock:Number(minStock.value),cost:Number(cost.value)}
    try{
        if(editId.value===null){
            await warehouse.addProduct(data)
        }else{
            await warehouse.editProduct(editId.value,data)
        }
        reset()
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}
</script>

<template>
    <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2 min-h-0">
        <section class="rc-panel flex flex-col min-h-0" aria-label="Товары">
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Товар</th><th>Группа</th><th>Ед.</th><th class="text-right">Минимум</th><th class="text-right">Цена</th><th class="text-right">Остаток</th></tr></thead>
                    <tbody>
                        <tr v-for="item in warehouse.products" :key="item.id" class="cursor-pointer" :class="editId===item.id?'win-row--sel':''" tabindex="0" @click="edit(item.id)" @keydown.enter="edit(item.id)">
                            <td>{{item.name}}</td>
                            <td class="text-text-muted">{{item.category}}</td>
                            <td>{{item.unit}}</td>
                            <td class="text-right tabular-nums">{{item.minStock}}</td>
                            <td class="text-right"><AppMoney :value="item.cost"/></td>
                            <td class="text-right tabular-nums" :class="warehouse.balanceOf(item.id)<0?'win-bad font-bold':''">{{warehouse.balanceOf(item.id)}}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <form v-if="canEdit" class="rc-panel flex flex-col gap-2 p-3 self-start" @submit.prevent="save">
            <h2 class="rc-eyebrow">{{editId===null?'Новый товар':'Изменить товар'}}</h2>
            <label class="flex flex-col gap-1"><span class="rc-eyebrow">Название</span><input v-model="name" type="text" maxlength="60" class="rc-input" aria-label="Название товара"></label>
            <div class="grid grid-cols-2 gap-2">
                <label class="flex flex-col gap-1"><span class="rc-eyebrow">Ед.</span><select v-model="unit" class="rc-input"><option v-for="item in units" :key="item" :value="item">{{item}}</option></select></label>
                <label class="flex flex-col gap-1"><span class="rc-eyebrow">Группа</span><input v-model="category" type="text" maxlength="40" class="rc-input"></label>
                <label class="flex flex-col gap-1"><span class="rc-eyebrow">Минимум</span><input v-model="minStock" type="number" min="0" step="0.001" class="rc-input"></label>
                <label class="flex flex-col gap-1"><span class="rc-eyebrow">Цена закупки</span><input v-model="cost" type="number" min="0" step="0.01" class="rc-input"></label>
            </div>
            <p v-if="error" role="alert" class="win-bad font-semibold">{{error}}</p>
            <div class="flex gap-2">
                <AppButton v-if="editId!==null" variant="ghost" @click="reset">Отмена</AppButton>
                <AppButton type="submit" class="rc-btn--go flex-1" :disabled="busy">{{editId===null?'Добавить товар':'Сохранить'}}</AppButton>
            </div>
        </form>
    </div>
</template>
