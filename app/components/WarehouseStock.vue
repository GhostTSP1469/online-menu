<script setup lang="ts">
const warehouse=useWarehouseStore()
const error=ref('')
const target=ref<number|null>(warehouse.stockWarehouseId)

async function choose(id:number|null){
    target.value=id
    error.value=''
    try{
        await warehouse.loadStock(id)
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
}
</script>

<template>
    <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2 min-h-0">
        <section class="rc-panel flex flex-col min-h-0" aria-label="Остатки">
            <div class="flex flex-wrap items-center gap-2 p-2">
                <div class="rc-seg" role="group" aria-label="Подразделение">
                    <button v-for="item in warehouse.warehouses" :key="item.id" type="button" class="rc-btn min-h-12 px-4" :class="target===item.id?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="target===item.id" @click="choose(item.id)">{{item.name}}</button>
                    <button type="button" class="rc-btn min-h-12 px-4" :class="target===null?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="target===null" @click="choose(null)">Все склады</button>
                </div>
                <div class="rc-lcd px-3 py-1 ml-auto"><span class="text-sm">Стоимость остатка</span> <AppMoney :value="warehouse.stockValue" class="text-xl font-bold"/></div>
            </div>
            <p v-if="error" role="alert" class="px-3 win-bad font-semibold">{{error}}</p>
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Товар</th><th>Группа</th><th class="text-right">Остаток</th><th>Ед.</th><th class="text-right">Цена</th><th class="text-right">Сумма</th></tr></thead>
                    <tbody>
                        <tr v-if="warehouse.stock.length===0"><td colspan="6" class="text-text-muted">Остатков нет</td></tr>
                        <tr v-for="item in warehouse.stock" :key="item.productId+'-'+item.warehouseId" :class="item.qty<0?'win-bad font-bold':''">
                            <td>{{item.name}}</td>
                            <td class="text-text-muted">{{item.category}}</td>
                            <td class="text-right tabular-nums">{{item.qty}}</td>
                            <td>{{item.unit}}</td>
                            <td class="text-right"><AppMoney :value="item.cost"/></td>
                            <td class="text-right"><AppMoney :value="item.amount"/></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <div class="flex flex-col gap-2 min-h-0">
            <section v-if="warehouse.negativeStock.length" class="rc-panel flex flex-col p-3 gap-1" aria-label="Минусовые остатки">
                <h2 class="rc-eyebrow">Ушли в минус</h2>
                <div v-for="item in warehouse.negativeStock" :key="item.productId" class="flex justify-between win-bad font-semibold"><span>{{item.name}}</span><span class="tabular-nums">{{item.qty}} {{item.unit}}</span></div>
            </section>
            <section class="rc-panel flex flex-col min-h-0 flex-1" aria-label="Заканчиваются">
                <h2 class="rc-eyebrow px-3 py-2">Заканчиваются</h2>
                <div class="overflow-auto min-h-0">
                    <table class="rc-grid-table">
                        <thead><tr><th>Товар</th><th class="text-right">Есть</th><th class="text-right">Минимум</th><th class="text-right">Докупить</th></tr></thead>
                        <tbody>
                            <tr v-if="warehouse.lowStock.length===0"><td colspan="4" class="text-text-muted">Всего хватает</td></tr>
                            <tr v-for="item in warehouse.lowStock" :key="item.productId">
                                <td>{{item.name}}</td>
                                <td class="text-right tabular-nums">{{item.qty}} {{item.unit}}</td>
                                <td class="text-right tabular-nums">{{item.minStock}}</td>
                                <td class="text-right tabular-nums font-bold">{{item.shortage}}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    </div>
</template>
